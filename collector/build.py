"""Summarize a single daily chart into a small, public, attribution-ready digest."""
import argparse
from datetime import date, datetime, timezone, timedelta
import json
import math
from pathlib import Path
from tempfile import NamedTemporaryFile
import time
from urllib.request import build_opener, ProxyHandler

import source


HERE = Path(__file__).resolve().parent
DOC = HERE.parent / "docs" / "brief.json"
NEXT = HERE / ".next-check"
BEIJING = timezone(timedelta(hours=8))
LOCAL = "http://127.0.0.1:8765/api/dramas/douyin"


def instant(value):
    stamp = datetime.fromisoformat(value)
    if stamp.tzinfo is None:
        raise ValueError("Missing time zone")
    return stamp.astimezone(BEIJING)


def local_chart():
    """Read only the known local service, bypassing proxies and refusing redirects."""
    opener = build_opener(ProxyHandler({}), source._NoRedirect())
    with opener.open(LOCAL, timeout=15) as response:
        if response.geturl() != LOCAL or response.status != 200:
            raise ValueError("Local service unavailable")
        payload = json.loads(response.read(8 * 1024 * 1024))
    if payload["mode"] != "live":
        raise ValueError("Demo results cannot be published")
    chart, = [c for c in payload["charts"] if c["source"]["id"] == "daily_douyin"]
    src = chart["source"]
    if (src["platform"], src["kind"], src["board"]) != ("douyin", "public", "daily_hot"):
        raise ValueError("Wrong source")
    rows = []
    for item in chart["items"]:
        if item["source_id"] != src["id"] or item["edition"] != src["edition"]:
            raise ValueError("Mixed boards or dates")
        # Retain public facts only. Never use local notes, labels from a manually
        # edited spreadsheet, raw API data, or a locally supplied evidence URL.
        label = item["comic_format"]
        if label == "ai_comic" and item["comic_basis"] != "日榜体裁":
            label = "comic" if any(source.comic_format(g) for g in item["genres"]) else None
        rows.append(dict(id=item["external_id"], title=item["title"], rank=item["rank"],
                         heat=item["heat"], tags=[label], publisher=item["publisher"],
                         previous_rank=item["previous_rank"]))
    return {"date": src["edition"], "rows": rows}, instant(src["last_success_at"])


def summarize(chart, checked):
    edition = date.fromisoformat(chart["date"])
    if edition > checked.astimezone(BEIJING).date():
        raise ValueError("Future edition")
    evidence = {e["external_id"]: e for e in
                json.loads((HERE / "comic_evidence.json").read_text(encoding="utf-8-sig"))}
    selected = chart["rows"][:30]
    if len(selected) != 30 or len({r["id"] for r in selected}) != 30:
        raise ValueError("Expected 30 distinct ranked items")
    entries = []
    for rank, row in enumerate(selected, start=1):
        title, value, publisher = row["title"], row["heat"], row.get("publisher")
        previous = row.get("previous_rank")
        if (type(row["rank"]) is not int or rank != row["rank"]
                or not row["id"].startswith("djgc:")
                or not isinstance(title, str) or not 0 < len(title.strip()) <= 512
                or (value is not None and (type(value) is not int or not 0 <= value < 10**13))
                or (previous is not None and (type(previous) is not int or not 1 <= previous <= 30))
                or (publisher is not None and (not isinstance(publisher, str) or len(publisher) > 100))):
            raise ValueError("Invalid row")
        label = source.comic_format(next(iter(row.get("tags", [])), None))
        proof = note = None
        verified = evidence.get(row["id"])
        if (label and verified and verified["title"] == title
                and verified["publisher"] == publisher):
            label = "ai_comic"
            proof, note = verified["url"], verified["note"]
        elif label == "ai_comic":
            proof, note = source.SOURCE, "本期日榜的体裁字段明确标注了 AI 漫剧。"
        entries.append(dict(title=title, rank=rank, heat=value,
                            change=previous - rank if previous is not None else None,
                            format=label, publisher=publisher, proof=proof, note=note))
    bands = []
    for start in range(0, 30, 5):
        band = entries[start:start+5]
        heats = [r["heat"] for r in band]
        bands.append(dict(start=start+1, end=start+5,
                          avg=round(sum(heats)/5) if None not in heats else None,
                          comics=sum(bool(r["format"]) for r in band)))
    ai = [r for r in entries if r["format"] == "ai_comic"]
    rising = [r for r in entries if (r["change"] or 0) > 0]
    falling = [r for r in entries if (r["change"] or 0) < 0]
    picks = {r["rank"] for r in entries[:3] + ai[:2]}
    for group in (rising, falling):
        if group:
            picks.add(max(group, key=lambda r: abs(r["change"]))["rank"])
    return dict(date=edition.isoformat(), checked=checked.isoformat(timespec="seconds"),
                total=30, comics=sum(b["comics"] for b in bands), ai=len(ai),
                up=len(rising), down=len(falling),
                comparable=sum(r["change"] is not None for r in entries),
                bands=bands, items=[r for r in entries if r["rank"] in picks])


def replace(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile("w", encoding="utf-8", delete=False, dir=path.parent) as tmp:
        tmp.write(content)
    Path(tmp.name).replace(path)


def build(local=False):
    old = json.loads(DOC.read_text(encoding="utf-8")) if DOC.exists() else None
    previous = instant(old["checked"]) if old else None
    if local:
        chart, checked = local_chart()
    else:
        # Save only a timestamp between jobs. A failed attempt can extend the
        # cooldown without changing a single byte of the published digest.
        earliest = int(NEXT.read_text()) if NEXT.exists() else 0
        if previous:
            earliest = max(earliest, previous.timestamp() + source.INTERVAL)
        if time.time() < earliest:
            print("Cooldown active. Retaining the last successful edition.")
            return
        wait = source.INTERVAL
        try:
            chart, wait = source.fetch()
        except source.AdapterError as exc:
            wait = max(wait, exc.retry_after)
            raise
        finally:
            replace(NEXT, str(math.ceil(time.time() + wait)))
        checked = datetime.now(BEIJING)
    brief = summarize(chart, checked)
    if old and (brief["date"] < old["date"] or checked < previous):
        raise ValueError("Refusing older edition")
    replace(DOC, json.dumps(brief, indent=2, ensure_ascii=False, allow_nan=False) + "\n")
    print("Digest", brief["date"], "published examples", len(brief["items"]))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--local", action="store_true", help="Use the existing local daily chart")
    try:
        build(parser.parse_args().local)
    except source.AdapterError as exc:
        raise SystemExit(str(exc)) from None
    except (ValueError, OSError, TypeError, KeyError, AttributeError) as exc:
        raise SystemExit(f"Invalid or unavailable daily data ({type(exc).__name__}). Keeping previous digest.") from None
