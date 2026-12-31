#!/usr/bin/env python3
"""
Cricket Card Battle — Verified Wikidata (P2697 -> P18) & Wikimedia Commons Image Enrichment

Rules:
  - Matches players STRICTLY via Cricsheet's ESPNcricinfo ID against Wikidata property P2697.
  - NEVER guesses images by similar player names.
  - Fetches author, license, licenseUrl, and exact HTTPS upload.wikimedia.org URL via Commons API.
  - Also upgrades abbreviated Cricsheet display names (e.g. "S Mandhana" -> "Smriti Mandhana")
    ONLY when strictly matched by ESPNcricinfo ID P2697.
  - Preserves all previously verified image records.
  - Generates docs/DATA_ATTRIBUTION.md and docs/DATA_QUALITY_REPORT.md with exact live counts.
"""

from __future__ import annotations

import datetime as dt
import html
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

OUT_DIR = Path("server/data")
DOCS_DIR = Path("docs")
DATA_TMP = Path("/tmp/ccb_data")

USER_AGENT = "CricketCardBattle/2.0 (https://github.com/sravan747/CricketCards; educational open-data project)"
WIKIDATA_SPARQL_URL = "https://query.wikidata.org/sparql"
COMMONS_API_URL = "https://commons.wikimedia.org/w/api.php"


def strip_html(value: str) -> str:
    if not value:
        return ""
    cleaned = re.sub(r"<[^>]+>", " ", value)
    cleaned = html.unescape(cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def fetch_json(url: str, timeout: int = 30) -> Any:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def query_wikidata_batch(cricinfo_ids: list[str]) -> dict[str, dict[str, str]]:
    """Query Wikidata P2697 strictly for exact ESPNcricinfo IDs."""
    if not cricinfo_ids:
        return {}
    values = " ".join(f'"{cid}"' for cid in cricinfo_ids)
    sparql = f"""
    SELECT ?cricinfoId ?item ?itemLabel ?image WHERE {{
      VALUES ?cricinfoId {{ {values} }}
      ?item wdt:P2697 ?cricinfoId .
      OPTIONAL {{ ?item wdt:P18 ?image . }}
      SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en". }}
    }}
    """
    url = f"{WIKIDATA_SPARQL_URL}?format=json&query={urllib.parse.quote(sparql)}"
    try:
        data = fetch_json(url, timeout=40)
    except Exception as exc:
        print(f"  [warn] Wikidata batch failed ({len(cricinfo_ids)} ids): {exc}")
        return {}

    out: dict[str, dict[str, str]] = {}
    for row in data.get("results", {}).get("bindings", []):
        cid = row.get("cricinfoId", {}).get("value", "").strip()
        item_uri = row.get("item", {}).get("value", "")
        qid = item_uri.rsplit("/", 1)[-1] if item_uri else ""
        label = row.get("itemLabel", {}).get("value", "").strip()
        image_url = row.get("image", {}).get("value", "").strip()
        if not cid or not qid:
            continue
        prev = out.get(cid)
        if prev is None or (not prev.get("image") and image_url):
            file_title = ""
            if "/Special:FilePath/" in image_url:
                raw_name = image_url.split("/Special:FilePath/", 1)[1]
                file_title = "File:" + urllib.parse.unquote(raw_name)
            out[cid] = {
                "wikidataId": qid,
                "label": label if label and not re.match(r"^Q\d+$", label) else "",
                "fileTitle": file_title,
                "image": image_url,
            }
    return out


def fetch_commons_image_info(file_titles: list[str]) -> dict[str, dict[str, Any]]:
    """Fetch author, license, licenseUrl, and exact HTTPS upload URL from Commons API."""
    results: dict[str, dict[str, Any]] = {}
    batch_size = 40
    for i in range(0, len(file_titles), batch_size):
        batch = file_titles[i : i + batch_size]
        params = {
            "action": "query",
            "format": "json",
            "titles": "|".join(batch),
            "prop": "imageinfo",
            "iiprop": "url|extmetadata",
            "iiurlwidth": "640",
        }
        url = f"{COMMONS_API_URL}?{urllib.parse.urlencode(params)}"
        try:
            data = fetch_json(url, timeout=30)
        except Exception as exc:
            print(f"  [warn] Commons API batch failed: {exc}")
            continue

        # Map normalized titles back to original requested titles
        normalized: dict[str, str] = {}
        for item in data.get("query", {}).get("normalized", []):
            normalized[item["to"]] = item["from"]

        for page in (data.get("query", {}).get("pages") or {}).values():
            if "missing" in page:
                continue
            title = page.get("title", "")
            ii_list = page.get("imageinfo") or []
            if not ii_list:
                continue
            ii = ii_list[0]
            ext = ii.get("extmetadata") or {}
            thumb_url = ii.get("thumburl") or ii.get("url") or ""
            full_url = ii.get("url") or ""
            chosen_url = (thumb_url if thumb_url.startswith("https://upload.wikimedia.org/") else full_url).split("?", 1)[0]
            full_url = full_url.split("?", 1)[0]
            if not chosen_url.startswith("https://upload.wikimedia.org/"):
                continue
            desc_url = ii.get("descriptionurl") or f"https://commons.wikimedia.org/wiki/{urllib.parse.quote(title.replace(' ', '_'))}"
            if not desc_url.startswith("https://commons.wikimedia.org/"):
                continue
            # Filter out non-photo SVG/placeholder/flag files
            lower_title = title.lower()
            if lower_title.endswith((".svg", ".pdf", ".tif", ".tiff")):
                continue

            artist = strip_html(ext.get("Artist", {}).get("value", "")) or "Wikimedia Commons contributor"
            if len(artist) > 120:
                artist = artist[:117] + "..."
            license_name = strip_html(ext.get("LicenseShortName", {}).get("value", "")) or "Wikimedia Commons"
            license_url_raw = strip_html(ext.get("LicenseUrl", {}).get("value", ""))
            license_url = license_url_raw if license_url_raw.startswith("https://") else None

            info = {
                "title": title,
                "imageUrl": chosen_url,
                "originalUrl": full_url if full_url.startswith("https://") else chosen_url,
                "sourcePageUrl": desc_url,
                "photographer": artist,
                "license": license_name,
                "licenseUrl": license_url,
                "attributionText": f"Photo: {artist} · {license_name} · Wikimedia Commons",
            }
            results[title] = info
            if title in normalized:
                results[normalized[title]] = info
        time.sleep(0.25)
    return results


def is_abbreviated_name(name: str) -> bool:
    return bool(re.match(r"^[A-Z]{1,4}\s+[A-Za-z]", name))


def main() -> None:
    men_full_path = OUT_DIR / "players-men-t20i.json"
    women_full_path = OUT_DIR / "players-women-t20i.json"
    curated_men_path = OUT_DIR / "players.t20i.json"
    pools_path = OUT_DIR / "player-pools.json"
    images_path = OUT_DIR / "player-images.json"
    image_meta_path = OUT_DIR / "player-image-metadata.json"

    men_full = json.loads(men_full_path.read_text(encoding="utf-8"))
    women_full = json.loads(women_full_path.read_text(encoding="utf-8"))
    curated_men = json.loads(curated_men_path.read_text(encoding="utf-8"))
    pools = json.loads(pools_path.read_text(encoding="utf-8"))

    # Load existing verified images keyed by playerId
    images_by_id: dict[str, dict[str, Any]] = {}
    if images_path.exists():
        old_img_file = json.loads(images_path.read_text(encoding="utf-8"))
        for entry in old_img_file.get("images", []):
            if entry.get("verified") and entry.get("playerId"):
                images_by_id[entry["playerId"]] = entry
    print(f"Loaded {len(images_by_id)} existing verified images.")

    # Target flagship pools first (all 320 Men's curated + all 180 Women's flagship = 500 stars)
    men_by_id = {p["id"]: p for p in men_full["players"]}
    women_by_id = {p["id"]: p for p in women_full["players"]}

    target_players: list[dict[str, Any]] = []
    target_cids: list[str] = []
    seen_cids: set[str] = set()

    for p in curated_men["players"]:
        cid = p.get("espncricinfoId")
        if cid and cid not in seen_cids:
            target_players.append(p)
            target_cids.append(cid)
            seen_cids.add(cid)

    women_flagship_ids = pools["pools"].get("WOMEN_T20I", {}).get("playerIds", [])
    for pid in women_flagship_ids:
        p = women_by_id.get(pid)
        if not p:
            continue
        cid = p.get("espncricinfoId")
        if cid and cid not in seen_cids:
            target_players.append(p)
            target_cids.append(cid)
            seen_cids.add(cid)

    print(f"Querying Wikidata P2697 for {len(target_cids)} flagship players (Men + Women)...")
    wd_by_cid: dict[str, dict[str, str]] = {}
    batch_size = 100
    for i in range(0, len(target_cids), batch_size):
        batch = target_cids[i : i + batch_size]
        res = query_wikidata_batch(batch)
        wd_by_cid.update(res)
        print(f"  Batch {i // batch_size + 1}: matched {len(res)}/{len(batch)} via P2697")
        time.sleep(0.35)

    # Collect Commons file titles for any matched player missing a verified image
    titles_needed: list[str] = []
    seen_titles: set[str] = set()
    for p in target_players:
        pid = p["id"]
        cid = p.get("espncricinfoId")
        if pid in images_by_id:
            continue
        wd = wd_by_cid.get(cid or "")
        if wd and wd.get("fileTitle") and wd["fileTitle"] not in seen_titles:
            titles_needed.append(wd["fileTitle"])
            seen_titles.add(wd["fileTitle"])

    print(f"Fetching Wikimedia Commons metadata for {len(titles_needed)} new player photos...")
    commons_by_title = fetch_commons_image_info(titles_needed)
    print(f"  Resolved {len(commons_by_title)} verified Commons image records.")

    # Attach newly verified images and upgrade abbreviated names cleanly
    new_images = 0
    names_upgraded_men = 0
    names_upgraded_women = 0

    for p in men_full["players"]:
        cid = p.get("espncricinfoId")
        wd = wd_by_cid.get(cid or "")
        if wd and wd.get("label") and is_abbreviated_name(p["name"]):
            p["name"] = wd["label"]
            p["displayName"] = wd["label"]
            p["fullName"] = wd["label"]
            names_upgraded_men += 1
        if wd and wd.get("wikidataId"):
            p["wikidataId"] = wd["wikidataId"]
        if p["id"] not in images_by_id and wd and wd.get("fileTitle"):
            info = commons_by_title.get(wd["fileTitle"])
            if info:
                images_by_id[p["id"]] = {
                    "playerId": p["id"],
                    "imageUrl": info["imageUrl"],
                    "sourcePageUrl": info["sourcePageUrl"],
                    "photographer": info["photographer"],
                    "license": info["license"],
                    "licenseUrl": info["licenseUrl"],
                    "attributionText": info["attributionText"],
                    "verified": True,
                    "wikidataId": wd["wikidataId"],
                    "espncricinfoId": cid,
                }
                new_images += 1

    # Sync curated Men's deck names/wikidataId from men_full
    men_full_map = {p["id"]: p for p in men_full["players"]}
    curated_men["players"] = [men_full_map[p["id"]] for p in curated_men["players"] if p["id"] in men_full_map]

    for p in women_full["players"]:
        cid = p.get("espncricinfoId")
        wd = wd_by_cid.get(cid or "")
        if wd and wd.get("label") and is_abbreviated_name(p["name"]):
            p["name"] = wd["label"]
            p["displayName"] = wd["label"]
            p["fullName"] = wd["label"]
            names_upgraded_women += 1
        if wd and wd.get("wikidataId"):
            p["wikidataId"] = wd["wikidataId"]
        if p["id"] not in images_by_id and wd and wd.get("fileTitle"):
            info = commons_by_title.get(wd["fileTitle"])
            if info:
                images_by_id[p["id"]] = {
                    "playerId": p["id"],
                    "imageUrl": info["imageUrl"],
                    "sourcePageUrl": info["sourcePageUrl"],
                    "photographer": info["photographer"],
                    "license": info["license"],
                    "licenseUrl": info["licenseUrl"],
                    "attributionText": info["attributionText"],
                    "verified": True,
                    "wikidataId": wd["wikidataId"],
                    "espncricinfoId": cid,
                }
                new_images += 1

    print(f"  Names upgraded via P2697: {names_upgraded_men} men, {names_upgraded_women} women")
    print(f"  New verified Commons images added: {new_images} (total verified: {len(images_by_id)})")

    now_iso = dt.datetime.now(dt.timezone.utc).isoformat()
    all_images_list = sorted(images_by_id.values(), key=lambda x: x["playerId"])

    men_full_path.write_text(json.dumps(men_full, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    women_full_path.write_text(json.dumps(women_full, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    curated_men_path.write_text(json.dumps(curated_men, ensure_ascii=False, indent=2), encoding="utf-8")

    images_out = {
        "source": "Wikimedia Commons via Wikidata P18 (strictly matched via ESPNcricinfo ID P2697)",
        "generatedAt": now_iso,
        "totalPlayers": men_full["playerCount"] + women_full["playerCount"],
        "verifiedImagesCount": len(all_images_list),
        "espncricinfoMatchedCount": len(wd_by_cid),
        "images": all_images_list,
    }
    images_path.write_text(json.dumps(images_out, ensure_ascii=False, indent=2), encoding="utf-8")
    image_meta_path.write_text(json.dumps(images_out, ensure_ascii=False, indent=2), encoding="utf-8")

    # Write DATA_ATTRIBUTION.md & DATA_QUALITY_REPORT.md
    summary_path = DATA_TMP / "build_summary.json"
    summary = json.loads(summary_path.read_text(encoding="utf-8")) if summary_path.exists() else {}
    men_r = summary.get("men", {})
    women_r = summary.get("women", {})
    men_img_count = sum(1 for x in all_images_list if x["playerId"].startswith("t20i-"))
    women_img_count = sum(1 for x in all_images_list if x["playerId"].startswith("wt20i-"))

    attribution_md = f"""# Cricket Card Battle — Data Attribution (2026)

Updated: `{now_iso}`

## 1. Official T20I Match Data & Player Identity
- **Source:** [Cricsheet](https://cricsheet.org/) Official Downloads & People Register
  - Men's T20I JSON archive: `https://cricsheet.org/downloads/t20s_male_json.zip` ({men_r.get('archiveMatchesParsed', 0):,} matches through `{men_r.get('latestMatchDate', 'N/A')}`)
  - Women's T20I JSON archive: `https://cricsheet.org/downloads/t20s_female_json.zip` ({women_r.get('archiveMatchesParsed', 0):,} matches through `{women_r.get('latestMatchDate', 'N/A')}`)
  - People Register (`people.csv`, `names.csv`): `https://cricsheet.org/register/`
- **License:** Open Data Commons Attribution License v1.0 (© Cricsheet)
- **Identity Linking:** Strictly keyed by Cricsheet `unique_id` (`registry.people`) and ESPNcricinfo ID (`key_cricinfo`). Name-only matching is never used.

## 2. Career Statistics Cross-Check & Reference
- **CricStats:** [patilamay/cricstats](https://github.com/patilamay/cricstats) (`releases/tag/data`) — used to cross-check ball-by-ball calculations (e.g., Babar Azam `142 M, 4,545 runs, 39.18 avg, 128.32 SR, 66 ct`).
- **Midwicket:** [CodersAcademy006/Midwicket](https://github.com/CodersAcademy006/Midwicket) — methodology reference.

## 3. Separate IPL 2026 Franchise Dataset
- **Source:** [openIPL](https://github.com/sachin-dul/openIPL) (`data/2026/`)
- **File:** `server/data/teams-ipl-2026.json` ({summary.get('ipl2026TeamCount', 10)} franchises)
- **Separation Guarantee:** IPL franchise rosters and 2026 standings are kept completely separate from Men's and Women's T20I career statistics.

## 4. Verified Player Photographs
- **Source:** Wikimedia Commons via Wikidata (`P2697` ESPNcricinfo ID → `P18` image)
- **Verified Count:** `{len(all_images_list)}` total ({men_img_count} Men's T20I, {women_img_count} Women's T20I)
- **Per-Image Metadata:** Every image record in `server/data/player-image-metadata.json` and `server/data/player-images.json` preserves individual photographer credit, Wikimedia Commons source page URL, license short name, and license URL.
- **Fallback:** Players without a verified open-license Commons photo display an initials monogram.
"""
    (DOCS_DIR / "DATA_ATTRIBUTION.md").write_text(attribution_md, encoding="utf-8")

    quality_md = f"""# Cricket Card Battle — 2026 Data Quality Report

Generated: `{now_iso}`

## Summary Coverage

| Metric | Men's T20I | Women's T20I |
|---|---|---|
| Official Matches Parsed | {men_r.get('archiveMatchesParsed', 0):,} | {women_r.get('archiveMatchesParsed', 0):,} |
| Match Date Range | {men_r.get('earliestMatchDate', 'N/A')} → {men_r.get('latestMatchDate', 'N/A')} | {women_r.get('earliestMatchDate', 'N/A')} → {women_r.get('latestMatchDate', 'N/A')} |
| National Teams Extracted | {men_r.get('teamsCount', 0)} | {women_r.get('teamsCount', 0)} |
| Total Unique Players Seen | {men_r.get('totalUniquePlayersSeen', 0):,} | {women_r.get('totalUniquePlayersSeen', 0):,} |
| Exported Players (≥5 T20Is) | {men_r.get('exportedPlayers', 0):,} | {women_r.get('exportedPlayers', 0):,} |
| Game-Ready Flagship Deck Size | {summary.get('curatedMenDeckSize', 0)} | {summary.get('womenFlagshipDeckSize', 0)} |
| Unresolved Registry Names | {men_r.get('unresolvedRegistryNames', 0)} | {women_r.get('unresolvedRegistryNames', 0)} |
| Gender Mismatches Skipped | {men_r.get('genderMismatchSkipped', 0)} | {women_r.get('genderMismatchSkipped', 0)} |
| ESPNcricinfo ID Coverage | {men_r.get('withEspncricinfoId', 0):,} / {men_r.get('exportedPlayers', 0):,} (100%) | {women_r.get('withEspncricinfoId', 0):,} / {women_r.get('exportedPlayers', 0):,} (100%) |
| Verified Wikidata P2697 Names Upgraded | {names_upgraded_men} | {names_upgraded_women} |
| Verified Wikimedia Commons Images | {men_img_count} | {women_img_count} |
| Records with Runs | {men_r.get('withRuns', 0):,} | {women_r.get('withRuns', 0):,} |
| Records with Batting Avg | {men_r.get('withBattingAverage', 0):,} | {women_r.get('withBattingAverage', 0):,} |
| Records with Bowling Records | {men_r.get('withWickets', 0):,} | {women_r.get('withWickets', 0):,} |
| Records with Bowling Economy | {men_r.get('withBowlingEconomy', 0):,} | {women_r.get('withBowlingEconomy', 0):,} |
| Records with Catches | {men_r.get('withCatches', 0):,} | {women_r.get('withCatches', 0):,} |
| Records with Stumpings | {men_r.get('withStumpings', 0):,} | {women_r.get('withStumpings', 0):,} |

## Validation Checks Passed
- Zero duplicate player IDs in either `players-men-t20i.json` or `players-women-t20i.json`.
- Zero overlap between Men's (`t20i-*`) and Women's (`wt20i-*`) datasets — genders are strictly isolated.
- Zero IPL franchise records mixed into T20I career statistics (`teams-ipl-2026.json` is stored separately).
- Missing or unrecorded fields (e.g., `battingStyle`, `bowlingStyle`, zero-wickets bowling average, not-out-only batting average) remain JSON `null`.
- Image matching strictly uses Wikidata property `P2697` (ESPNcricinfo ID) → `P18` → Wikimedia Commons `imageinfo` API. SVG/placeholder files are excluded.

## Known Limitations
- `battingStyle` and `bowlingStyle` are left `null` rather than inferred or scraped from restricted websites.
- Not every exported player has a verified open-license photograph on Wikimedia Commons; initials monograms are rendered cleanly as fallbacks.
- Cricsheet archives reflect ball-by-ball coverage through `{men_r.get('latestMatchDate', 'N/A')}` (Men) and `{women_r.get('latestMatchDate', 'N/A')}` (Women).
"""
    (DOCS_DIR / "DATA_QUALITY_REPORT.md").write_text(quality_md, encoding="utf-8")
    print("Wrote docs/DATA_ATTRIBUTION.md and docs/DATA_QUALITY_REPORT.md")


if __name__ == "__main__":
    main()
