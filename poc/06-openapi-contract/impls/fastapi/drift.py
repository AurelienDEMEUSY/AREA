# Test harness only (not counted in LOC): DRIFT=rename|omit|status409 makes the implementation disagree with the spec.
import os

DRIFT = os.environ.get("DRIFT", "none")


def drift(w: dict) -> dict:
    w = dict(w)
    if DRIFT == "rename":
        w["title"] = w.pop("name")
    elif DRIFT == "omit":
        w.pop("createdAt")
    return w
