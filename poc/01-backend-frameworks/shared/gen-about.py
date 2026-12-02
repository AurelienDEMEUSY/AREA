# Generates the static /about.json catalogue (~20 KB), deterministic.
import json
services = ["gmail","outlook","google_calendar","google_drive","github","gitlab","discord","slack","spotify","youtube","twitch","reddit","twitter","weather","timer","rss","notion","trello","dropbox","telegram"]
out = {"client": {"host": "10.101.53.35"}, "server": {"current_time": 1767225600, "services": []}}
for s in services:
    out["server"]["services"].append({
        "name": s,
        "actions": [{"name": f"{s}_event_{i}", "description": f"Triggered when {s} emits event number {i} for the connected account (polling or webhook).", "params": [{"name": "filter", "type": "string", "required": False}, {"name": "account_id", "type": "string", "required": True}]} for i in range(3)],
        "reactions": [{"name": f"{s}_do_{i}", "description": f"Performs operation number {i} on {s} using the OAuth2 token of the user.", "params": [{"name": "target", "type": "string", "required": True}]} for i in range(2)],
    })
json.dump(out, open("about.json", "w"), separators=(",", ":"))
