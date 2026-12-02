#!/usr/bin/env python3
"""PoC 02 harness: same Hono app + minimal NestJS app on Node 22/24/26, Bun, Deno; compat checks. Stdlib only."""
import json
import os
import statistics
import subprocess
import threading
import time
import urllib.request
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent
RES = ROOT / "results"
NET = "poc-02-net"
PG = "poc-02-pg"
OHA = "ghcr.io/hatoo/oha:1.17.0"
DURATION = os.environ.get("DURATION", "10s")
WARMUP = os.environ.get("WARMUP", "3s")
RUNS = int(os.environ.get("RUNS", "3"))
CONNS = int(os.environ.get("CONNS", "50"))
SERVER_CPUS = os.environ.get("SERVER_CPUS", "2-3")
LOAD_CPUS = os.environ.get("LOAD_CPUS", "8-11")
DB_URL = f"postgres://postgres:poc@{PG}:5432/postgres"

# image, command prefix (entrypoint + args), support end (official schedules, see README)
RUNTIMES = {
    "node22": ("node:22.23.5-slim", ["node"], "2027-04-30 (maintenance LTS)"),
    "node24": ("node:24.23.0-slim", ["node"], "2028-04-30 (maintenance LTS depuis 2026-10-20)"),
    "node26": ("node:26.14.0-slim", ["node"], "2029-04-30 (Active LTS depuis 2026-10-28)"),
    "bun": ("oven/bun:1.4.5-slim", ["bun"], "pas de LTS : seule la dernière version est maintenue"),
    "deno": ("denoland/deno:2.9.8", ["deno", "run", "-A"], "pas de LTS : seule la dernière mineure 2.x est maintenue"),
}
APPS = {"hono": "src/hono.js", "nest": "dist/nest.js"}


def sh(*args, check=True, timeout=900):
    return subprocess.run(args, capture_output=True, text=True, check=check, timeout=timeout)


def get(url, timeout=1):
    with urllib.request.urlopen(url, timeout=timeout) as r:
        return r.status


def run_args(rt, name, port=None):
    image, cmd, _ = RUNTIMES[rt]
    a = ["docker", "run", "-d", "--name", name, "--network", NET, "--cpuset-cpus", SERVER_CPUS,
         "--entrypoint", cmd[0]]
    if port:
        a += ["-p", f"127.0.0.1:{port}:8080"]
    return a + [f"poc-02-{rt}"] + cmd[1:]


def started_at(c):
    """Container process start time (daemon clock = host clock), as epoch seconds."""
    s = sh("docker", "inspect", "-f", "{{.State.StartedAt}}", c).stdout.strip().rstrip("Z")
    head, _, frac = s.partition(".")
    return datetime.fromisoformat(f"{head}.{(frac + '000000')[:6]}+00:00").timestamp()


def first_200(url, deadline, out, stop):
    while not stop.is_set() and time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1) as r:
                if r.status == 200:
                    out["t"] = time.time()
                    return
        except Exception:
            pass
        time.sleep(0.01)


def start(rt, app, port):
    """Process start (State.StartedAt) -> first HTTP 200, polled every 10 ms (excludes Docker daemon latency)."""
    c = f"poc-02-{rt}-{app}"
    sh("docker", "rm", "-f", c, check=False)
    out, stop = {}, threading.Event()
    th = threading.Thread(target=first_200, args=(f"http://127.0.0.1:{port}/about.json", time.time() + 60, out, stop))
    th.start()
    try:
        sh(*run_args(rt, c, port), APPS[app])
        while th.is_alive():
            th.join(0.5)
            if th.is_alive() and sh("docker", "inspect", "-f", "{{.State.Running}}", c).stdout.strip() != "true":
                break
    finally:
        stop.set()
    if "t" not in out:
        logs = sh("docker", "logs", c, check=False)
        raise RuntimeError(" | ".join((logs.stdout + logs.stderr).strip().splitlines()[-6:]) or "no HTTP 200 within 60 s")
    return round(out["t"] - started_at(c), 3)


def rss_kb(c):
    pid = sh("docker", "inspect", "-f", "{{.State.Pid}}", c).stdout.strip()
    return {k: int(v.split()[0]) for k, _, v in (l.partition(":") for l in Path(f"/proc/{pid}/status").read_text().splitlines())
            if k in ("VmRSS", "VmHWM")}


def oha(c, duration):
    d = json.loads(sh("docker", "run", "--rm", "--network", NET, "--cpuset-cpus", LOAD_CPUS, OHA, "--no-tui",
                      "--output-format", "json", "-z", duration, "-c", str(CONNS), f"http://{c}:8080/about.json",
                      timeout=300).stdout)
    codes = d.get("statusCodeDistribution", {})
    return dict(rps=d["summary"]["requestsPerSec"], p50_ms=d["latencyPercentiles"]["p50"] * 1000,
                p99_ms=d["latencyPercentiles"]["p99"] * 1000, ok_ratio=codes.get("200", 0) / (sum(codes.values()) or 1))


def bench_app(rt, app, port):
    c = f"poc-02-{rt}-{app}"
    r = {}
    try:
        colds = []
        for i in range(3):
            colds.append(start(rt, app, port))
            if i < 2:
                sh("docker", "rm", "-f", c)
        r.update(boots=True, cold_start_s=statistics.median(colds), cold_start_runs=colds)
        time.sleep(2)
        r["idle_rss_mb"] = round(rss_kb(c)["VmRSS"] / 1024, 1)
        oha(c, WARMUP)
        runs = [oha(c, DURATION) for _ in range(RUNS)]
        r.update({k: round(statistics.median(x[k] for x in runs), 3) for k in runs[0]}, runs=runs)
        r["peak_rss_mb"] = round(rss_kb(c)["VmHWM"] / 1024, 1)
    except Exception as e:  # recorded as failure, never invented
        r.update(boots=False, error=f"{type(e).__name__}: {e}"[:600])
    finally:
        sh("docker", "rm", "-f", c, check=False)
    return r


def compat(rt):
    image, cmd, _ = RUNTIMES[rt]
    p = sh("docker", "run", "--rm", "--name", f"poc-02-{rt}-compat", "--network", NET, "-e", f"DATABASE_URL={DB_URL}",
           "-e", f"RUNTIME_TAG={rt}", "--entrypoint", cmd[0], f"poc-02-{rt}", *cmd[1:], "src/compat.js",
           check=False, timeout=120)
    for line in reversed(p.stdout.strip().splitlines()):
        if line.startswith("{"):
            return json.loads(line)
    err = " | ".join((p.stdout + p.stderr).strip().splitlines()[-5:])
    return {k: dict(ok=False, error=err[:600]) for k in ("pg", "pg_boss", "drizzle")}


def markdown(doc):
    L = [f"# Résultats PoC 02 — {doc['date']}", "",
         f"Charge : oha 1.17.0, GET /about.json (~23 Ko), {CONNS} connexions, {WARMUP} de chauffe puis "
         f"{RUNS}×{DURATION} (médiane). Serveur sur CPU {SERVER_CPUS}, oha sur CPU {LOAD_CPUS}. {doc['host']}.", "",
         "| Runtime | Version | App | Démarre | req/s | p50 ms | p99 ms | RSS repos Mo | RSS pic Mo | Démarrage s |",
         "|---|---|---|---|---|---|---|---|---|---|"]
    for rt, r in doc["runtimes"].items():
        if "build_error" in r:
            L.append(f"| {rt} | ? | — | **build KO** : {r['build_error'][-200:]} | | | | | | |")
            continue
        for app in APPS:
            a = r["apps"][app]
            if a.get("boots"):
                L.append(f"| {rt} | {r['version']} | {app} | oui | {a['rps']:.0f} | {a['p50_ms']:.2f} | {a['p99_ms']:.2f} | "
                         f"{a['idle_rss_mb']} | {a['peak_rss_mb']} | {a['cold_start_s']:.2f} |")
            else:
                L.append(f"| {rt} | {r['version']} | {app} | **non** : {a['error'][:200]} | | | | | | |")
    L += ["", "| Runtime | pg | pg-boss | drizzle-orm | NestJS 12 | Fin de support |", "|---|---|---|---|---|---|"]
    for rt, r in (x for x in doc["runtimes"].items() if "compat" in x[1]):
        cell = lambda c: "OK" if c["ok"] else f"ÉCHEC : {c['error'][:160]}"
        nest = "OK" if r["apps"]["nest"].get("boots") else "ÉCHEC"
        L.append(f"| {rt} | {cell(r['compat']['pg'])} | {cell(r['compat']['pg_boss'])} | {cell(r['compat']['drizzle'])} | "
                 f"{nest} | {r['support_end']} |")
    return "\n".join(L) + "\n"


def main():
    RES.mkdir(exist_ok=True)
    t0 = time.monotonic()
    sh("docker", "network", "rm", NET, check=False)
    sh("docker", "network", "create", NET)
    sh("docker", "rm", "-f", PG, check=False)
    sh("docker", "run", "-d", "--name", PG, "--network", NET, "-p", "127.0.0.1:41050:5432",
       "-e", "POSTGRES_PASSWORD=poc", "postgres:18.7")
    doc = dict(date=time.strftime("%Y-%m-%d %H:%M"), host=f"{os.cpu_count()} CPU, "
               + sh("docker", "version", "-f", "Docker {{.Server.Version}}").stdout.strip(), runtimes={})
    for rt, (image, cmd, end) in RUNTIMES.items():
        print(f"[build] {rt} ({image})", flush=True)
        b = subprocess.run(["docker", "build", "-q", "--build-arg", f"RUNTIME_IMAGE={image}", "-t", f"poc-02-{rt}", "app"],
                           cwd=ROOT, capture_output=True, text=True)
        if b.returncode:
            doc["runtimes"][rt] = dict(version="?", support_end=end, build_error=b.stderr[-800:])
            continue
        doc["runtimes"][rt] = dict(version=sh("docker", "run", "--rm", "--entrypoint", cmd[0], f"poc-02-{rt}",
                                              "--version").stdout.strip().splitlines()[0], support_end=end)
    for _ in range(60):  # wait for PostgreSQL
        if sh("docker", "exec", PG, "pg_isready", "-U", "postgres", check=False).returncode == 0:
            break
        time.sleep(1)
    print(sh("docker", "exec", PG, "postgres", "--version").stdout.strip(), flush=True)
    port = 41060
    for rt, r in doc["runtimes"].items():
        if "build_error" in r:
            continue
        print(f"[{rt}] compat…", flush=True)
        r["compat"] = compat(rt)
        r["apps"] = {}
        for app in APPS:
            print(f"[{rt}] {app}…", flush=True)
            r["apps"][app] = bench_app(rt, app, port)
            port += 1
        print(f"    {json.dumps({k: v['ok'] for k, v in r['compat'].items()})} "
              f"hono={r['apps']['hono'].get('rps')} nest={r['apps']['nest'].get('rps')}", flush=True)
    doc["total_s"] = round(time.monotonic() - t0)
    (RES / "results.json").write_text(json.dumps(doc, indent=2, ensure_ascii=False))
    (RES / "RESULTS.md").write_text(markdown(doc))
    print(markdown(doc))
    print(f"Durée totale : {doc['total_s']} s")


if __name__ == "__main__":
    main()
