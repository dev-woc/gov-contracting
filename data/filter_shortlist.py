import json
from datetime import date, datetime, timezone

SRC = "/run/media/jordan/WOC/code/gov-contracting/data/opportunities_raw.jsonl"
OUT = "/run/media/jordan/WOC/code/gov-contracting/data/shortlist.json"

TODAY = date.today()

SB_SETASIDE_KEYWORDS = [
    "SBA", "SMALL BUSINESS", "8(A)", "WOSB", "EDWOSB", "HUBZONE",
    "SDVOSB", "VOSB", "SERVICE-DISABLED",
]

def parse_dt(s):
    if not s:
        return None
    try:
        return datetime.fromisoformat(s)
    except Exception:
        try:
            return datetime.fromisoformat(s.replace("Z", "+00:00"))
        except Exception:
            return None

rows = []
with open(SRC) as f:
    for line in f:
        line = line.strip()
        if not line:
            continue
        rows.append(json.loads(line))

total = len(rows)

candidates = []
for r in rows:
    if str(r.get("active", "")).lower() != "yes":
        continue
    dl_raw = r.get("responseDeadLine")
    dl = parse_dt(dl_raw)
    if dl is None:
        continue
    # compare dates; dl may be tz-aware
    dl_date = dl.date()
    if dl_date < TODAY:
        continue  # deadline passed

    sa_code = (r.get("typeOfSetAside") or "").upper()
    sa_desc = (r.get("typeOfSetAsideDescription") or "").upper()
    is_sb_setaside = sa_code not in ("", "NONE") or any(
        kw in sa_desc for kw in SB_SETASIDE_KEYWORDS
    )

    # No reliable dollar-value field in this payload (no awardCeiling/estimatedValue field present).
    # Treat baseType as a signal: Sources Sought / Combined Synopsis/Solicitation / Solicitation
    # under simplified acquisition is common but value isn't exposed -> rely on set-aside flag
    # as primary realistic-fit signal since it's the strongest proxy we have.
    base_type = r.get("baseType", "")

    fit = is_sb_setaside

    if not fit:
        continue

    candidates.append({
        "noticeId": r.get("noticeId"),
        "title": r.get("title"),
        "naicsCode": r.get("naicsCode"),
        "baseType": base_type,
        "typeOfSetAside": sa_code,
        "typeOfSetAsideDescription": r.get("typeOfSetAsideDescription"),
        "postedDate": r.get("postedDate"),
        "responseDeadLine": dl_raw,
        "responseDeadLine_date": dl_date.isoformat(),
        "fullParentPathName": r.get("fullParentPathName"),
        "placeOfPerformance": r.get("placeOfPerformance"),
        "uiLink": r.get("uiLink"),
        "solicitationNumber": r.get("solicitationNumber"),
    })

candidates.sort(key=lambda c: c["responseDeadLine_date"])

with open(OUT, "w") as f:
    json.dump({
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "total_pulled": total,
        "passed_filter": len(candidates),
        "filter_note": "active=Yes, deadline not passed, has a small-business set-aside code (no dollar-value field available in API payload to apply SAT/micro-purchase thresholds directly)",
        "shortlist": candidates,
    }, f, indent=2)

print("total_pulled:", total)
print("passed_filter:", len(candidates))
print("\nTop 5 by deadline urgency:")
for c in candidates[:5]:
    print("-", c["responseDeadLine_date"], "|", c["naicsCode"], "|", c["typeOfSetAside"], "|", c["title"][:80])
    print("   ", c["uiLink"])
