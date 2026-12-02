#!/usr/bin/env python3
"""PoC 01 harness: builds, tests and benchmarks every candidate. Stdlib only.

Writes results/results.json and results/RESULTS.md. Called by run.sh.
"""
import json
import os
import statistics
import subprocess
import threading
import time
import urllib.error
import urllib.request
from datetime import datetime
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent
RES = ROOT / "results"
RAW = RES / "raw"
NET = "poc-01-net"
OHA = "ghcr.io/hatoo/oha:1.17.0"
DURATION = os.environ.get("DURATION", "10s")
WARMUP = os.environ.get("WARMUP", "3s")
RUNS = int(os.environ.get("RUNS", "3"))
CONNS = int(os.environ.get("CONNS", "50"))
SERVER_CPUS = os.environ.get("SERVER_CPUS", "2-3")
LOAD_CPUS = os.environ.get("LOAD_CPUS", "8-11")
VALID = (ROOT / "shared/workflow-valid.json").read_text().strip()
INVALID = (ROOT / "shared/workflow-invalid.json").read_text().strip()

# Static facts read from the code (not measured). loc = files written by hand for this PoC.
CANDIDATES = {
    "nest-express": dict(label="NestJS 12.6.3 (Express) + nestjs-zod 5.6.0", single_source=True, di=True,
                         loc=["src/main.ts", "src/app.module.ts", "src/app.controller.ts"]),
    "nest-fastify": dict(label="NestJS 12.6.3 (Fastify) + nestjs-zod 5.6.0", single_source=True, di=True,
                         loc=["src/main.ts", "src/app.module.ts", "src/app.controller.ts"]),
    "fastify": dict(label="Fastify 5.12.8 + TypeBox 1.4.7", single_source=True, di=False, loc=["src/main.ts"]),
    "hono": dict(label="Hono 4.13.23 (Node) + @hono/zod-openapi 1.6.3", single_source=True, di=False, loc=["src/main.ts"]),
    "express": dict(label="Express 5.3.0 + Zod 4.6.7 + zod-openapi 6.0.3", single_source="partiel", di=False,
                    loc=["src/main.ts"]),
    "adonis": dict(label="AdonisJS 7.7.2 (starter API) + VineJS 4", single_source=False, di=True,
                   loc=["app/controllers/workflows_controller.ts", "app/validators/workflow.ts", "start/routes.ts"]),
    "elysia": dict(label="Elysia 1.4.32 (Bun 1.4.5) + @elysiajs/openapi 1.4.17", single_source=True, di=False,
                   loc=["src/main.ts"]),
    "fastapi": dict(label="FastAPI 0.165.0 + Pydantic 2.14.4 (uvicorn 0.55.0, Python 3.14)", single_source=True,
                    di="partiel", loc=["main.py"]),
    "go-huma": dict(label="Huma 2.41.0 (Go 1.27.4, net/http)", single_source=True, di=False, loc=["main.go"]),
    "spring": dict(label="Spring Boot 4.2.0 + springdoc 3.2.1 (Java 25)", single_source=True, di=True,
                   loc=["src/main/java/poc/Application.java", "src/main/resources/application.properties"]),
    "aspnet": dict(label="ASP.NET Core 11.0 minimal API + Microsoft.AspNetCore.OpenApi 11.0.0", single_source=True,
                   di=True, loc=["Program.cs"]),
    "rust-axum": dict(label="Axum 0.8.9 + utoipa 6.0.0 + validator 0.21.0 (Rust 1.100.1)", single_source="partiel",
                      di=False, loc=["src/main.rs"]),
}


def sh(*args, check=True, timeout=900):
    return subprocess.run(args, capture_output=True, text=True, check=check, timeout=timeout)


def http(method, url, body=None, timeout=5):
    req = urllib.request.Request(url, data=body.encode() if body else None, method=method,
                                 headers={"content-type": "application/json"} if body else {})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()


def build(name):
    log = RAW / f"{name}.build.log"
    t0 = time.monotonic()
    p = subprocess.run(["docker", "build", "--progress=plain", "-t", f"poc-01-{name}", "-f",
                        f"candidates/{name}/Dockerfile", "."], cwd=ROOT, capture_output=True, text=True)
    log.write_text(p.stdout + p.stderr)
    tail = "\n".join((p.stdout + p.stderr).strip().splitlines()[-15:])
    return dict(ok=p.returncode == 0, seconds=round(time.monotonic() - t0, 1), error=None if p.returncode == 0 else tail)


def rss_kb(container):
    pid = sh("docker", "inspect", "-f", "{{.State.Pid}}", container).stdout.strip()
    out = {}
    for line in Path(f"/proc/{pid}/status").read_text().splitlines():
        k, _, v = line.partition(":")
        if k in ("VmRSS", "VmHWM"):
            out[k] = int(v.split()[0])
    return out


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


def start(name, port):
    """Process start (State.StartedAt) -> first HTTP 200 on /about.json, polled every 10 ms.
    Excludes Docker daemon latency, which is large and noisy on a loaded machine."""
    c = f"poc-01-{name}"
    sh("docker", "rm", "-f", c, check=False)
    out, stop = {}, threading.Event()
    th = threading.Thread(target=first_200, args=(f"http://127.0.0.1:{port}/about.json", time.time() + 120, out, stop))
    th.start()
    try:
        sh("docker", "run", "-d", "--name", c, "--network", NET, "--cpuset-cpus", SERVER_CPUS,
           "-p", f"127.0.0.1:{port}:8080", f"poc-01-{name}")
        th.join()
    finally:
        stop.set()
    if "t" not in out:
        raise RuntimeError("no HTTP 200 within 120 s:\n" + sh("docker", "logs", c, check=False).stderr[-1500:])
    return round(out["t"] - started_at(c), 3)


def contract(port):
    base = f"http://127.0.0.1:{port}"
    s, b = http("GET", base + "/about.json")
    r = dict(about_status=s, about_bytes=len(b))
    s, b = http("POST", base + "/workflows", VALID)
    r["create_status"] = s
    r["create_has_id"] = s == 201 and "id" in json.loads(b)
    s, b = http("POST", base + "/workflows", INVALID)
    r["invalid_status"] = s
    r["invalid_lists_fields"] = s == 400 and b"name" in b and b"nodes" in b
    r["invalid_body_sample"] = b[:300].decode(errors="replace")
    s, b = http("GET", base + "/openapi.json")
    r["openapi_status"] = s
    if s == 200:
        spec = json.loads(b)
        post = spec.get("paths", {}).get("/workflows", {}).get("post", {})
        codes = sorted(post.get("responses", {}).keys())
        r.update(openapi_version=spec.get("openapi"), openapi_post_responses=codes,
                 openapi_documents_400="400" in codes, openapi_has_request_body="requestBody" in post)
    else:
        r.update(openapi_version=None, openapi_post_responses=[], openapi_documents_400=False,
                 openapi_has_request_body=False)
    r["contract_ok"] = (r["about_status"] == 200 and r["create_status"] == 201 and r["create_has_id"]
                        and r["invalid_status"] == 400 and r["invalid_lists_fields"])
    return r


def oha(name, path, duration, post):
    args = ["docker", "run", "--rm", "--network", NET, "--cpuset-cpus", LOAD_CPUS, OHA, "--no-tui",
            "--output-format", "json", "-z", duration, "-c", str(CONNS)]
    if post:
        args += ["-m", "POST", "-T", "application/json", "-d", VALID]
    d = json.loads(sh(*args, f"http://poc-01-{name}:8080{path}", timeout=300).stdout)
    codes = d.get("statusCodeDistribution", {})
    total = sum(codes.values()) or 1
    want = "201" if post else "200"
    return dict(rps=d["summary"]["requestsPerSec"], p50_ms=d["latencyPercentiles"]["p50"] * 1000,
                p99_ms=d["latencyPercentiles"]["p99"] * 1000, ok_ratio=codes.get(want, 0) / total)


def bench(name, path, post):
    oha(name, path, WARMUP, post)
    runs = [oha(name, path, DURATION, post) for _ in range(RUNS)]
    med = {k: round(statistics.median(r[k] for r in runs), 3) for k in runs[0]}
    med["runs"] = runs
    return med


def loc(name):
    n = 0
    for f in CANDIDATES[name]["loc"]:
        n += sum(1 for line in (ROOT / "candidates" / name / f).read_text().splitlines() if line.strip())
    return n


def meta(name):
    c = f"poc-01-{name}-meta"
    sh("docker", "rm", "-f", c, check=False)
    sh("docker", "create", "--name", c, f"poc-01-{name}")
    try:
        out = subprocess.run(["docker", "cp", f"{c}:/meta.json", "-"], capture_output=True, check=True).stdout
        import io, tarfile
        with tarfile.open(fileobj=io.BytesIO(out)) as t:
            return json.loads(t.extractfile("meta.json").read())
    finally:
        sh("docker", "rm", "-f", c, check=False)


def run_candidate(name, port):
    r = dict(name=name, **{k: v for k, v in CANDIDATES[name].items() if k != "loc"}, loc=loc(name))
    r["image_mb"] = round(int(sh("docker", "image", "inspect", "-f", "{{.Size}}", f"poc-01-{name}").stdout) / 1e6, 1)
    r.update(meta(name))
    colds = []
    for i in range(3):
        colds.append(start(name, port))
        if i < 2:
            sh("docker", "rm", "-f", f"poc-01-{name}")
    r["cold_start_s"] = statistics.median(colds)
    r["cold_start_runs"] = colds
    r.update(contract(port))
    time.sleep(2)
    r["idle_rss_mb"] = round(rss_kb(f"poc-01-{name}")["VmRSS"] / 1024, 1)
    r["get_about"] = bench(name, "/about.json", post=False)
    r["post_workflows"] = bench(name, "/workflows", post=True)
    r["peak_rss_mb"] = round(rss_kb(f"poc-01-{name}")["VmHWM"] / 1024, 1)
    return r


def fmt(v):
    if v is True:
        return "oui"
    if v is False:
        return "non"
    return str(v)


def markdown(doc):
    L = [f"# Résultats PoC 01 — {doc['date']}", "",
         f"Charge : oha 1.17.0, {CONNS} connexions, {WARMUP} de chauffe puis {RUNS}×{DURATION} (médiane). "
         f"Serveur épinglé sur CPU {SERVER_CPUS}, oha sur CPU {LOAD_CPUS}. Machine : {doc['host']}.", "",
         "| Candidat | GET req/s | GET p50/p99 ms | POST req/s | POST p50/p99 ms | RSS repos Mo | RSS pic Mo | "
         "Démarrage s | Image Mo | Dépendances | Install Mo | LOC | 400 dans OpenAPI | Réponses d'erreur documentées | "
         "Source unique | DI/modules | Contrat |",
         "|" + "---|" * 17]
    for r in doc["candidates"]:
        if "error" in r:
            L.append(f"| {r['name']} | ÉCHEC : {r['error'].splitlines()[-1][:150]} |" + " |" * 15)
            continue
        g, p = r["get_about"], r["post_workflows"]
        errs = [c for c in r["openapi_post_responses"] if not c.startswith("2")]
        L.append(f"| {r['label']} | {g['rps']:.0f} | {g['p50_ms']:.2f} / {g['p99_ms']:.2f} | {p['rps']:.0f} | "
                 f"{p['p50_ms']:.2f} / {p['p99_ms']:.2f} | {r['idle_rss_mb']} | {r['peak_rss_mb']} | "
                 f"{r['cold_start_s']:.2f} | {r['image_mb']} | {r['deps']} | {r['install_kb'] / 1024:.1f} | {r['loc']} | "
                 f"{fmt(r['openapi_documents_400']) if r['openapi_status'] == 200 else 'pas de spec'} | "
                 f"{', '.join(errs) or '—'} | {fmt(r['single_source'])} | {fmt(r['di'])} | "
                 f"{'OK' if r['contract_ok'] else 'KO'} |")
    return "\n".join(L) + "\n"


def main():
    RAW.mkdir(parents=True, exist_ok=True)
    names = os.environ.get("CANDIDATES", " ".join(CANDIDATES)).split()
    t0 = time.monotonic()
    sh("docker", "network", "rm", NET, check=False)
    sh("docker", "network", "create", NET)
    print(f"[build] {len(names)} images (4 en parallèle)…", flush=True)
    with ThreadPoolExecutor(4) as ex:
        builds = dict(zip(names, ex.map(build, names)))
    doc = dict(date=time.strftime("%Y-%m-%d %H:%M"), host=f"{os.cpu_count()} CPU, "
               + sh("docker", "version", "-f", "Docker {{.Server.Version}}").stdout.strip(), candidates=[])
    for i, name in enumerate(names):
        port = 41001 + list(CANDIDATES).index(name)
        print(f"[{i + 1}/{len(names)}] {name} (port {port})", flush=True)
        if not builds[name]["ok"]:
            doc["candidates"].append(dict(name=name, label=CANDIDATES[name]["label"],
                                          error="build failed: " + builds[name]["error"]))
            continue
        try:
            r = run_candidate(name, port)
            r["build_s"] = builds[name]["seconds"]
            doc["candidates"].append(r)
            print(f"    GET {r['get_about']['rps']:.0f} req/s, POST {r['post_workflows']['rps']:.0f} req/s, "
                  f"cold {r['cold_start_s']} s, contract {'OK' if r['contract_ok'] else 'KO'}", flush=True)
        except Exception as e:  # recorded as a failure, never invented
            doc["candidates"].append(dict(name=name, label=CANDIDATES[name]["label"], error=f"{type(e).__name__}: {e}"))
            print(f"    ÉCHEC: {e}", flush=True)
        finally:
            sh("docker", "rm", "-f", f"poc-01-{name}", check=False)
    doc["total_s"] = round(time.monotonic() - t0)
    (RES / "results.json").write_text(json.dumps(doc, indent=2, ensure_ascii=False))
    (RES / "RESULTS.md").write_text(markdown(doc))
    print(markdown(doc))
    print(f"Durée totale : {doc['total_s']} s")


if __name__ == "__main__":
    main()
