import json
from datetime import date, datetime

TARGET_NAICS = {"541511","541512","541519","541715","518210","541611","541990"}
TODAY = date.today()

rows = []
with open("/run/media/jordan/WOC/code/gov-contracting/data/opportunities_raw.jsonl") as f:
    for line in f:
        line = line.strip()
        if not line:
            continue
        rows.append(json.loads(line))

print("total rows:", len(rows))
print("sample keys:", sorted(rows[0].keys()))

naics_vals = {}
for r in rows:
    n = r.get("naicsCode")
    naics_vals[n] = naics_vals.get(n, 0) + 1
print("naicsCode distribution (top 20):")
for k, v in sorted(naics_vals.items(), key=lambda x: -x[1])[:20]:
    print(" ", k, v)

mismatch = sum(1 for r in rows if str(r.get("naicsCode")) not in TARGET_NAICS)
print("mismatched naicsCode count:", mismatch, "/", len(rows))

# dump a couple sample rows for field inspection
print("\n--- sample row ---")
print(json.dumps(rows[0], indent=2)[:3000])
