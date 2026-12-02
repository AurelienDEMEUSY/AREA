"""Collects results/<fw>-*.run and results/<fw>-<mode>/ into results.json and RESULTS.md."""
import json, re, pathlib

R = pathlib.Path(__file__).resolve().parent.parent / "results"
FWS = ["expo", "flutter", "kotlin", "capacitor", "rncli"]


def kv(path):
    if not path.exists():
        return {}
    return dict(l.split("=", 1) for l in path.read_text().split() if "=" in l)


def read(path):
    return path.read_text().strip() if path.exists() else None


def build(fw, mode):
    d = R / f"{fw}-{mode}"
    run = kv(R / f"{fw}-{mode}.run")
    if not run and not d.exists():
        return None
    steps = []
    if (d / "steps.tsv").exists():
        for line in (d / "steps.tsv").read_text().splitlines():
            n, s, st = line.split("\t")
            steps.append({"step": n, "seconds": float(s), "status": st})
    badging = read(d / "badging.txt") or ""
    pkg = re.search(r"package: name='([^']+)'", badging)
    res = {
        "exit_code": int(run.get("exit_code", -1)),
        "total_seconds": int(run["total_s"]) if "total_s" in run else None,
        "peak_mem_mib": int(run["peak_mem_mib"]) if run.get("peak_mem_mib") else None,
        "oom_killed": run.get("oom_killed"),
        "steps": steps,
        "apk_bytes": int(read(d / "apk.bytes")) if read(d / "apk.bytes") else None,
        "apksigner_verify": read(d / "apksigner.status"),
        "signer": (re.search(r"certificate DN: (.*)", read(d / "apksigner.txt") or "") or [None, None])[1],
        "zipalign_16k": read(d / "zipalign16k.status"),
        "abis": read(d / "abis.txt"),
        "package": pkg[1] if pkg else None,
        "min_sdk": (re.search(r"minSdkVersion:'(\d+)'", badging) or [None, None])[1]
        or (re.search(r"^sdkVersion:'(\d+)'", badging, re.M) or [None, None])[1],
        "target_sdk": (re.search(r"targetSdkVersion:'(\d+)'", badging) or [None, None])[1],
    }
    log = read(d / "build.log") or ""
    # SDK packages Gradle had to download at build time (i.e. missing from the image).
    res["sdk_autoinstalled"] = re.findall(r"Installing (.+?) in /opt/android-sdk", log)
    failed = [s for s in steps if s["status"] != "ok"]
    if failed:
        res["failed_step"] = failed[0]["step"]
        res["error_tail"] = "\n".join(log.splitlines()[-25:])
    return res


out = {}
for fw in FWS:
    img = kv(R / f"{fw}-image.run")
    if not img:
        continue
    out[fw] = {
        "image_bytes": int(img.get("image_bytes", 0)),
        "image_build_seconds": int(img.get("image_build_s", 0)),
        "dockerfile_steps": int(img.get("dockerfile_steps", 0)),
        "cold": build(fw, "cold"),
        "warm": build(fw, "warm"),
    }
(R / "results.json").write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n")


def mb(b):
    return f"{b / 1e6:.1f} MB" if b else "-"


def g(b, k, f=str):
    return f(b[k]) if b and b.get(k) is not None else "-"


rows = ["| Candidat | Image | Étapes Dockerfile | Build froid | Rebuild chaud | Pic mémoire (froid) | APK | apksigner | 16 KB | Package | min/target SDK | ABIs |",
        "|---|---|---|---|---|---|---|---|---|---|---|---|"]
for fw, v in out.items():
    c, w = v["cold"], v["warm"]
    status = lambda b: ("OK " if b and b["exit_code"] == 0 else f"ÉCHEC ({b.get('failed_step', '?')}) " if b else "") + g(b, "total_seconds", lambda s: f"{s} s")
    rows.append(f"| {fw} | {mb(v['image_bytes'])} | {v['dockerfile_steps']} | {status(c)} | {status(w)} | {g(c, 'peak_mem_mib', lambda m: f'{m} MiB')} | "
                f"{mb(c and c.get('apk_bytes'))} | {g(c, 'apksigner_verify')} | {g(c, 'zipalign_16k')} | {g(c, 'package')} | "
                f"{g(c, 'min_sdk')}/{g(c, 'target_sdk')} | {g(c, 'abis')} |")
detail = []
for fw, v in out.items():
    for mode in ("cold", "warm"):
        b = v[mode]
        if b:
            detail.append(f"- **{fw} {mode}** : " + ", ".join(f"{s['step']} {s['seconds']} s ({s['status']})" for s in b["steps"]))
(R / "RESULTS.md").write_text("# Résultats mesurés\n\n" + "\n".join(rows) + "\n\n## Détail des étapes\n\n" + "\n".join(detail) + "\n")
print((R / "RESULTS.md").read_text())
