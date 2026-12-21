#!/usr/bin/env python3
"""
SAM.gov Get Opportunities v2 scanner for Way Of Code LLC.
Pulls active opportunities across our target NAICS codes, filters to
listings we can realistically pick up (open now, deadline not passed),
and writes a scored shortlist.

API key is read from env (sourced from secrets/sam_gov_api_key.env) —
NEVER hardcode or print it.
"""
import os
import sys
import json
import time
import socket
import urllib.parse
import urllib.request
import urllib.error
from datetime import datetime, timedelta

# Force IPv4: this box's IPv6 route to api.sam.gov blackholes (SYN-SENT
# hangs forever). getaddrinfo override makes urllib resolve v4-only.
_orig_getaddrinfo = socket.getaddrinfo
def _ipv4_only_getaddrinfo(*args, **kwargs):
    return [r for r in _orig_getaddrinfo(*args, **kwargs) if r[0] == socket.AF_INET]
socket.getaddrinfo = _ipv4_only_getaddrinfo

API_KEY = os.environ.get("SAM_GOV_API_KEY")
if not API_KEY:
    print("SAM_GOV_API_KEY not set in environment", file=sys.stderr)
    sys.exit(1)

BASE = "https://api.sam.gov/opportunities/v2/search"

# NAICS codes matching Way Of Code LLC capabilities: custom software,
# AI/automation, systems design, data processing, R&D, consulting.
NAICS_CODES = [
    "541511",  # Custom Computer Programming Services
    "541512",  # Computer Systems Design Services
    "541519",  # Other Computer Related Services
    "541715",  # R&D in Physical, Engineering, Life Sciences (software R&D often here)
    "518210",  # Data Processing, Hosting, and Related Services
    "541611",  # Admin Mgmt & General Mgmt Consulting
    "541990",  # All Other Professional, Scientific, Technical Services
]

TODAY = datetime.utcnow().date()
POSTED_FROM = (TODAY - timedelta(days=364)).strftime("%m/%d/%Y")
POSTED_TO = TODAY.strftime("%m/%d/%Y")

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
OUT_RAW = os.path.join(SCRIPT_DIR, "opportunities_raw.jsonl")
OUT_SHORTLIST = os.path.join(SCRIPT_DIR, "shortlist.json")
OUT_SUMMARY = os.path.join(SCRIPT_DIR, "pull_summary.json")

def fetch_naics(naics, limit=1000, max_pages=1):
    results = []
    offset = 0
    total = 0
    while True:
        params = {
            "api_key": API_KEY,
            "ncode": naics,
            "postedFrom": POSTED_FROM,
            "postedTo": POSTED_TO,
            "active": "true",
            "limit": str(limit),
            "offset": str(offset),
        }
        url = BASE + "?" + urllib.parse.urlencode(params)
        req = urllib.request.Request(url)
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                data = json.loads(resp.read().decode())
        except urllib.error.HTTPError as e:
            body = e.read().decode()[:500]
            print(f"  HTTPError naics={naics} offset={offset}: {e.code} {body}", file=sys.stderr, flush=True)
            break
        except Exception as e:
            print(f"  ERROR naics={naics} offset={offset}: {e}", file=sys.stderr, flush=True)
            break
        batch = data.get("opportunitiesData", [])
        total = data.get("totalRecords", 0)
        results.extend(batch)
        print(f"    naics={naics} offset={offset} got={len(batch)} total={total}", flush=True)
        offset += limit
        if offset >= total or offset >= max_pages * limit or not batch:
            break
        time.sleep(0.3)  # be polite to the API
    return results, total

def main():
    all_opps = {}
    summary = []
    for naics in NAICS_CODES:
        opps, total = fetch_naics(naics)
        print(f"NAICS {naics}: {total} total, pulled {len(opps)}", flush=True)
        summary.append({"naics": naics, "total": total, "pulled": len(opps)})
        for o in opps:
            nid = o.get("noticeId")
            if nid:
                all_opps[nid] = o  # dedupe across NAICS overlaps

    print(f"\nUnique opportunities across all NAICS: {len(all_opps)}")

    with open(OUT_RAW, "w") as f:
        for o in all_opps.values():
            f.write(json.dumps(o) + "\n")

    with open(OUT_SUMMARY, "w") as f:
        json.dump({"pulled_at": datetime.utcnow().isoformat(), "by_naics": summary,
                    "unique_total": len(all_opps)}, f, indent=2)

    print(f"Wrote raw pull to {OUT_RAW}")

if __name__ == "__main__":
    main()
