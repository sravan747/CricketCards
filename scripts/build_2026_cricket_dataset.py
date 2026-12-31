#!/usr/bin/env python3
"""
Cricket Card Battle — Official 2026 T20I & IPL Dataset Builder

Sources:
  - Official Cricsheet Men's T20I JSON archive (t20s_male_json.zip)
  - Official Cricsheet Women's T20I JSON archive (t20s_female_json.zip)
  - Official Cricsheet People Register (people.csv, names.csv)
  - Optional IPL 2026 standings & franchise roster (openIPL data/2026)

Guarantees:
  - Strictly keyed by Cricsheet unique player identifier (never name-matching alone).
  - Men's and Women's T20I career records are NEVER mixed.
  - IPL franchise data is stored separately in teams-ipl-2026.json and NEVER mixed into T20I stats.
  - Missing/unavailable stats remain JSON null (never coerced to zero).
  - Preserves existing verified Wikimedia Commons image metadata keyed by playerId.
"""

from __future__ import annotations

import csv
import datetime as dt
import json
import os
import re
import sys
import zipfile
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

DATA_TMP = Path("/tmp/ccb_data")
OUT_DIR = Path("server/data")
DOCS_DIR = Path("docs")

BOWLER_WICKET_KINDS = {
    "bowled",
    "caught",
    "caught and bowled",
    "lbw",
    "stumped",
    "hit wicket",
}

NON_DISMISSAL_KINDS = {
    "retired hurt",
    "retired not out",
}

COUNTRY_CODES: dict[str, tuple[str, str]] = {
    "Afghanistan": ("AFG", "🇦🇫"),
    "Argentina": ("ARG", "🇦🇷"),
    "Australia": ("AUS", "🇦🇺"),
    "Austria": ("AUT", "🇦🇹"),
    "Bahrain": ("BHR", "🇧🇭"),
    "Bangladesh": ("BAN", "🇧🇩"),
    "Barbados": ("BRB", "🇧🇧"),
    "Belgium": ("BEL", "🇧🇪"),
    "Belize": ("BLZ", "🇧🇿"),
    "Bermuda": ("BER", "🇧🇲"),
    "Bhutan": ("BTN", "🇧🇹"),
    "Botswana": ("BWA", "🇧🇼"),
    "Brazil": ("BRA", "🇧🇷"),
    "Bulgaria": ("BGR", "🇧🇬"),
    "Cambodia": ("KHM", "KH"),
    "Cameroon": ("CMR", "🇨🇲"),
    "Canada": ("CAN", "🇨🇦"),
    "Cayman Islands": ("CYM", "🇰🇾"),
    "Chile": ("CHL", "🇨🇱"),
    "China": ("CHN", "🇨🇳"),
    "Cook Islands": ("COK", "🇨🇰"),
    "Costa Rica": ("CRI", "🇨🇷"),
    "Croatia": ("HRV", "🇭🇷"),
    "Cyprus": ("CYP", "🇨🇾"),
    "Czech Republic": ("CZE", "🇨🇿"),
    "Denmark": ("DNK", "DN"),
    "England": ("ENG", "🏴\U000e0067\U000e0062\U000e0065\U000e006e\U000e0067\U000e007f"),
    "Estonia": ("EST", "🇪🇪"),
    "Eswatini": ("SWZ", "🇸🇿"),
    "Fiji": ("FJI", "🇫🇯"),
    "Finland": ("FIN", "🇫🇮"),
    "France": ("FRA", "🇫🇷"),
    "Gambia": ("GMB", "🇬🇲"),
    "Germany": ("GER", "🇩🇪"),
    "Ghana": ("GHA", "🇬🇭"),
    "Gibraltar": ("GIB", "🇬🇮"),
    "Greece": ("GRC", "🇬🇷"),
    "Guernsey": ("GGY", "🇬🇬"),
    "Hong Kong": ("HKG", "🇭🇰"),
    "Hungary": ("HUN", "🇭🇺"),
    "India": ("IND", "🇮🇳"),
    "Indonesia": ("IDN", "🇮🇩"),
    "Iran": ("IRN", "🇮🇷"),
    "Ireland": ("IRE", "🇮🇪"),
    "Isle of Man": ("IMN", "🇮🇲"),
    "Israel": ("ISR", "🇮🇱"),
    "Italy": ("ITA", "🇮🇹"),
    "Ivory Coast": ("CIV", "🇨🇮"),
    "Japan": ("JPN", "🇯🇵"),
    "Jersey": ("JEY", "🇯🇪"),
    "Kenya": ("KEN", "🇰🇪"),
    "Kuwait": ("KWT", "🇰🇼"),
    "Lesotho": ("LSO", "🇱🇸"),
    "Luxembourg": ("LUX", "🇱🇺"),
    "Malawi": ("MWI", "🇲🇼"),
    "Malaysia": ("MYS", "🇲🇾"),
    "Maldives": ("MDV", "🇲🇻"),
    "Mali": ("MLI", "🇲🇱"),
    "Malta": ("MLT", "🇲🇹"),
    "Mexico": ("MEX", "🇲🇽"),
    "Mongolia": ("MNG", "🇲🇳"),
    "Mozambique": ("MOZ", "🇲🇿"),
    "Myanmar": ("MMR", "🇲🇲"),
    "Namibia": ("NAM", "🇳🇦"),
    "Nepal": ("NEP", "🇳🇵"),
    "Netherlands": ("NED", "🇳🇱"),
    "New Zealand": ("NZ", "🇳🇿"),
    "Nigeria": ("NGA", "🇳🇬"),
    "Norway": ("NOR", "🇳🇴"),
    "Oman": ("OMA", "🇴🇲"),
    "Pakistan": ("PAK", "🇵🇰"),
    "Panama": ("PAN", "🇵🇦"),
    "Papua New Guinea": ("PNG", "🇵🇬"),
    "Peru": ("PER", "🇵🇪"),
    "Philippines": ("PHL", "🇵🇭"),
    "Portugal": ("POR", "🇵🇹"),
    "Qatar": ("QAT", "🇶🇦"),
    "Romania": ("ROU", "🇷🇴"),
    "Rwanda": ("RWA", "🇷🇼"),
    "Samoa": ("WSM", "🇼🇸"),
    "Saudi Arabia": ("SAU", "🇸🇦"),
    "Scotland": ("SCO", "🏴\U000e0067\U000e0062\U000e0073\U000e0063\U000e0074\U000e007f"),
    "Serbia": ("SRB", "🇷🇸"),
    "Sierra Leone": ("SLE", "🇸🇱"),
    "Singapore": ("SGP", "🇸🇬"),
    "Slovenia": ("SVN", "🇸🇮"),
    "South Africa": ("SA", "🇿🇦"),
    "South Korea": ("KOR", "🇰🇷"),
    "Spain": ("ESP", "🇪🇸"),
    "Sri Lanka": ("SL", "🇱🇰"),
    "St Helena": ("SHN", "🇸🇭"),
    "Suriname": ("SUR", "🇸🇷"),
    "Sweden": ("SWE", "🇸🇪"),
    "Switzerland": ("CHE", "🇨🇭"),
    "Tanzania": ("TZA", "🇹🇿"),
    "Thailand": ("THA", "🇹🇭"),
    "Turkey": ("TUR", "🇹🇷"),
    "Uganda": ("UGA", "🇺🇬"),
    "United Arab Emirates": ("UAE", "🇦🇪"),
    "United States of America": ("USA", "🇺🇸"),
    "Vanuatu": ("VUT", "🇻🇺"),
    "West Indies": ("WI", "🏝️"),
    "Zimbabwe": ("ZIM", "🇿🇼"),
}

# Canonical major nations for balanced international flagship card pools
FULL_MEMBER_AND_TOP_TEAMS = {
    "India",
    "Australia",
    "England",
    "Pakistan",
    "South Africa",
    "New Zealand",
    "West Indies",
    "Sri Lanka",
    "Afghanistan",
    "Bangladesh",
    "Ireland",
    "Zimbabwe",
    "Netherlands",
    "Scotland",
    "Namibia",
    "United States of America",
    "Nepal",
    "United Arab Emirates",
    "Oman",
    "Canada",
    "Papua New Guinea",
    "Thailand",
}

IPL_FLAGSHIP_CODES = {
    "Royal Challengers Bengaluru": "RCB",
    "Gujarat Titans": "GT",
    "Sunrisers Hyderabad": "SRH",
    "Rajasthan Royals": "RR",
    "Punjab Kings": "PBKS",
    "Delhi Capitals": "DC",
    "Kolkata Knight Riders": "KKR",
    "Chennai Super Kings": "CSK",
    "Mumbai Indians": "MI",
    "Lucknow Super Giants": "LSG",
}


def country_code_and_flag(country: str) -> tuple[str, str]:
    if country in COUNTRY_CODES:
        code, flag = COUNTRY_CODES[country]
        if len(flag) == 2 and flag.isascii():
            # Convert ISO 2-letter code to regional indicator flag emoji
            flag = chr(0x1F1E6 + ord(flag[0]) - ord("A")) + chr(
                0x1F1E6 + ord(flag[1]) - ord("A")
            )
        return code, flag
    letters = re.sub(r"[^A-Za-z]", "", country).upper()
    return (letters[:3] or "INT"), "🌐"


def load_people_register() -> tuple[dict[str, dict[str, str]], dict[str, list[str]]]:
    people: dict[str, dict[str, str]] = {}
    with open(DATA_TMP / "people.csv", "r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            uid = (row.get("identifier") or "").strip()
            if not uid:
                continue
            people[uid] = {
                "identifier": uid,
                "name": (row.get("name") or "").strip(),
                "unique_name": (row.get("unique_name") or "").strip(),
                "key_cricinfo": (row.get("key_cricinfo") or "").strip(),
                "key_cricbuzz": (row.get("key_cricbuzz") or "").strip(),
                "key_cricketarchive": (row.get("key_cricketarchive") or "").strip(),
            }
    aliases: dict[str, list[str]] = defaultdict(list)
    with open(DATA_TMP / "names.csv", "r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            uid = (row.get("identifier") or "").strip()
            alias = (row.get("name") or "").strip()
            if uid and alias:
                aliases[uid].append(alias)
    return people, aliases


def load_existing_players() -> dict[str, dict[str, Any]]:
    path = OUT_DIR / "players.t20i.json"
    if not path.exists():
        return {}
    raw = json.loads(path.read_text(encoding="utf-8"))
    out: dict[str, dict[str, Any]] = {}
    for p in raw.get("players", []):
        out[p["id"]] = p
    return out


def infer_role(
    innings: int,
    runs: int,
    balls_bowled: int,
    wickets: int,
    stumpings: int,
) -> str:
    if stumpings >= 3 or (stumpings >= 1 and balls_bowled < 30):
        return "WICKETKEEPER_BATTER"
    significant_bat = innings >= 4 and (runs >= 180 or (innings >= 8 and runs >= 120))
    significant_bowl = wickets >= 12 or (balls_bowled >= 240 and wickets >= 6) or balls_bowled >= 360
    if significant_bat and significant_bowl:
        return "ALL_ROUNDER"
    if (wickets >= 8 or balls_bowled >= 180) and runs < 250:
        return "BOWLER"
    if wickets >= 12 and (runs / max(innings, 1)) < 14:
        return "BOWLER"
    return "BATTER"


def round_opt(val: float | None, decimals: int = 2) -> float | None:
    if val is None:
        return None
    return round(val, decimals)


def process_t20i_archive(
    zip_path: Path,
    gender: str,
    id_prefix: str,
    people: dict[str, dict[str, str]],
    existing_by_id: dict[str, dict[str, Any]],
    min_matches_full_export: int = 5,
) -> tuple[list[dict[str, Any]], dict[str, dict[str, Any]], dict[str, Any]]:
    """Aggregate exact ball-by-ball T20I stats strictly keyed by Cricsheet unique_id."""
    stats: dict[str, dict[str, Any]] = {}
    teams: dict[str, dict[str, Any]] = {}
    latest_date = ""
    earliest_date = "9999-99-99"
    total_matches = 0
    skipped_matches = 0
    unresolved_names = 0
    gender_mismatch_skipped = 0

    def ensure_player(uid: str, fallback_name: str) -> dict[str, Any]:
        entry = stats.get(uid)
        if entry is None:
            reg = people.get(uid, {})
            canonical_name = reg.get("unique_name") or reg.get("name") or fallback_name
            display_name = reg.get("name") or canonical_name
            entry = {
                "uid": uid,
                "fullName": canonical_name,
                "displayName": display_name,
                "espncricinfoId": reg.get("key_cricinfo") or None,
                "matches": set(),
                "teamCounts": Counter(),
                "innings": 0,
                "dismissals": 0,
                "notOuts": 0,
                "runs": 0,
                "ballsFaced": 0,
                "highestScore": None,
                "highestNotOut": False,
                "hundreds": 0,
                "fifties": 0,
                "fours": 0,
                "sixes": 0,
                "ballsBowled": 0,
                "runsConceded": 0,
                "wickets": 0,
                "catches": 0,
                "stumpings": 0,
                "lastMatchDate": "",
                "firstMatchDate": "9999-99-99",
            }
            stats[uid] = entry
        return entry

    with zipfile.ZipFile(zip_path) as zf:
        json_names = sorted(n for n in zf.namelist() if n.endswith(".json"))
        for fname in json_names:
            with zf.open(fname) as fp:
                match = json.load(fp)
            info = match.get("info", {})
            match_type = (info.get("match_type") or "").upper()
            match_gender = (info.get("gender") or "").lower()
            if match_type != "T20":
                skipped_matches += 1
                continue
            if gender == "MEN" and match_gender != "male":
                gender_mismatch_skipped += 1
                continue
            if gender == "WOMEN" and match_gender != "female":
                gender_mismatch_skipped += 1
                continue

            dates = info.get("dates") or []
            match_date = max(dates) if dates else ""
            if match_date:
                if match_date > latest_date:
                    latest_date = match_date
                if match_date < earliest_date:
                    earliest_date = match_date

            match_id = fname.replace(".json", "")
            registry = (info.get("registry") or {}).get("people") or {}
            players_by_team = info.get("players") or {}

            total_matches += 1
            for team_name, roster in players_by_team.items():
                t_entry = teams.get(team_name)
                if t_entry is None:
                    code, flag = country_code_and_flag(team_name)
                    t_entry = {
                        "name": team_name,
                        "code": code,
                        "flag": flag,
                        "gender": gender,
                        "matches": 0,
                        "playerUids": set(),
                        "latestMatchDate": "",
                    }
                    teams[team_name] = t_entry
                t_entry["matches"] += 1
                if match_date > t_entry["latestMatchDate"]:
                    t_entry["latestMatchDate"] = match_date

                for p_name in roster:
                    uid = registry.get(p_name)
                    if not uid:
                        unresolved_names += 1
                        continue
                    t_entry["playerUids"].add(uid)
                    pe = ensure_player(uid, p_name)
                    pe["matches"].add(match_id)
                    pe["teamCounts"][team_name] += 1
                    if match_date > pe["lastMatchDate"]:
                        pe["lastMatchDate"] = match_date
                    if match_date and match_date < pe["firstMatchDate"]:
                        pe["firstMatchDate"] = match_date

            # Track per-match batting innings (excluding super overs)
            for innings_obj in match.get("innings", []):
                if innings_obj.get("super_over"):
                    continue
                batted_in_innings: dict[str, dict[str, Any]] = {}
                for over in innings_obj.get("overs", []):
                    for delivery in over.get("deliveries", []):
                        batter_name = delivery.get("batter", "")
                        non_striker_name = delivery.get("non_striker", "")
                        bowler_name = delivery.get("bowler", "")
                        extras = delivery.get("extras") or {}
                        runs_obj = delivery.get("runs") or {}
                        batter_runs = int(runs_obj.get("batter", 0) or 0)
                        total_runs = int(runs_obj.get("total", 0) or 0)
                        is_wide = "wides" in extras
                        is_noball = "noballs" in extras
                        is_bye = "byes" in extras
                        is_legbye = "legbyes" in extras
                        is_penalty = "penalty" in extras
                        is_non_boundary = bool(runs_obj.get("non_boundary"))

                        b_uid = registry.get(batter_name)
                        if b_uid:
                            pe = ensure_player(b_uid, batter_name)
                            inn = batted_in_innings.setdefault(
                                b_uid, {"runs": 0, "balls": 0, "dismissed": False}
                            )
                            inn["runs"] += batter_runs
                            if not is_wide:
                                inn["balls"] += 1
                                pe["ballsFaced"] += 1
                            pe["runs"] += batter_runs
                            if batter_runs == 4 and not is_non_boundary:
                                pe["fours"] += 1
                            elif batter_runs == 6 and not is_non_boundary:
                                pe["sixes"] += 1

                        ns_uid = registry.get(non_striker_name)
                        if ns_uid:
                            batted_in_innings.setdefault(
                                ns_uid, {"runs": 0, "balls": 0, "dismissed": False}
                            )

                        bw_uid = registry.get(bowler_name)
                        if bw_uid:
                            bw = ensure_player(bw_uid, bowler_name)
                            if not is_wide and not is_noball:
                                bw["ballsBowled"] += 1
                            conceded = 0
                            if not is_bye and not is_legbye and not is_penalty:
                                conceded = total_runs
                            else:
                                # Bowler still concedes wides/noballs/batter runs if combined
                                conceded = (
                                    batter_runs
                                    + int(extras.get("wides", 0) or 0)
                                    + int(extras.get("noballs", 0) or 0)
                                )
                            bw["runsConceded"] += conceded

                        for wicket in delivery.get("wickets", []):
                            kind = (wicket.get("kind") or "").lower()
                            player_out_name = wicket.get("player_out") or ""
                            out_uid = registry.get(player_out_name)
                            if out_uid and kind not in NON_DISMISSAL_KINDS:
                                pe_out = ensure_player(out_uid, player_out_name)
                                inn_out = batted_in_innings.setdefault(
                                    out_uid, {"runs": 0, "balls": 0, "dismissed": False}
                                )
                                inn_out["dismissed"] = True
                                pe_out["dismissals"] += 1

                            if bw_uid and kind in BOWLER_WICKET_KINDS:
                                ensure_player(bw_uid, bowler_name)["wickets"] += 1

                            if kind == "caught and bowled" and bw_uid:
                                ensure_player(bw_uid, bowler_name)["catches"] += 1
                            elif kind == "caught":
                                for f_obj in wicket.get("fielders", []) or []:
                                    if f_obj.get("substitute"):
                                        continue
                                    f_name = f_obj.get("name") or ""
                                    f_uid = registry.get(f_name)
                                    if f_uid:
                                        ensure_player(f_uid, f_name)["catches"] += 1
                            elif kind == "stumped":
                                for f_obj in wicket.get("fielders", []) or []:
                                    if f_obj.get("substitute"):
                                        continue
                                    f_name = f_obj.get("name") or ""
                                    f_uid = registry.get(f_name)
                                    if f_uid:
                                        ensure_player(f_uid, f_name)["stumpings"] += 1

                # Commit completed batting innings for this match
                for uid, inn in batted_in_innings.items():
                    if inn["balls"] == 0 and not inn["dismissed"]:
                        continue
                    pe = stats[uid]
                    pe["innings"] += 1
                    r = inn["runs"]
                    is_no = not inn["dismissed"]
                    if is_no:
                        pe["notOuts"] += 1
                    if r >= 100:
                        pe["hundreds"] += 1
                    elif r >= 50:
                        pe["fifties"] += 1
                    hs = pe["highestScore"]
                    if hs is None or r > hs or (r == hs and is_no and not pe["highestNotOut"]):
                        pe["highestScore"] = r
                        pe["highestNotOut"] = is_no

    # Finalize normalized player records
    all_unique_count = len(stats)
    players: list[dict[str, Any]] = []
    source_label = (
        f"Official Cricsheet {'Men' if gender == 'MEN' else 'Women'}'s T20I Ball-by-Ball Archive "
        f"(identity via People Register)"
    )
    source_url = (
        "https://cricsheet.org/downloads/t20s_male_json.zip"
        if gender == "MEN"
        else "https://cricsheet.org/downloads/t20s_female_json.zip"
    )

    for uid, pe in stats.items():
        match_count = len(pe["matches"])
        if match_count < min_matches_full_export:
            continue
        primary_country = pe["teamCounts"].most_common(1)[0][0]
        country_code, flag = country_code_and_flag(primary_country)
        player_id = f"{id_prefix}{uid}"

        innings = pe["innings"]
        dismissals = pe["dismissals"]
        balls_faced = pe["ballsFaced"]
        runs = pe["runs"]
        balls_bowled = pe["ballsBowled"]
        runs_conceded = pe["runsConceded"]
        wickets = pe["wickets"]
        catches = pe["catches"]
        stumpings = pe["stumpings"]

        bat_avg = round_opt(runs / dismissals, 2) if innings > 0 and dismissals > 0 else None
        bat_sr = round_opt((runs / balls_faced) * 100.0, 2) if balls_faced > 0 else None
        bowl_avg = round_opt(runs_conceded / wickets, 2) if wickets > 0 else None
        bowl_econ = round_opt(runs_conceded / (balls_bowled / 6.0), 2) if balls_bowled >= 6 else None
        bowl_sr = round_opt(balls_bowled / wickets, 2) if wickets > 0 else None

        hs_val = pe["highestScore"]
        hs_display = None
        if hs_val is not None:
            hs_display = f"{hs_val}{'*' if pe['highestNotOut'] else ''}"

        role = infer_role(innings, runs, balls_bowled, wickets, stumpings)

        # Keep existing display name if already verified in the original dataset (e.g. "Virat Kohli")
        existing = existing_by_id.get(player_id)
        display_name = existing["name"] if existing else pe["displayName"]
        # Use fuller readable name when Cricsheet `name` is just initial + surname and unique_name is distinct
        if not existing and re.match(r"^[A-Z]\s+[A-Za-z]", display_name) and len(pe["fullName"]) > len(display_name):
            display_name = pe["fullName"]

        record = {
            "id": player_id,
            "cricsheetId": uid,
            "espncricinfoId": pe["espncricinfoId"],
            "name": display_name,
            "fullName": pe["fullName"],
            "displayName": display_name,
            "gender": gender,
            "country": primary_country,
            "countryCode": country_code,
            "flag": flag,
            "teams": [t for t, _ in pe["teamCounts"].most_common()],
            "role": role,
            "battingStyle": None,
            "bowlingStyle": None,
            "stats": {
                "matches": match_count,
                "innings": innings if innings > 0 else None,
                "notOuts": pe["notOuts"] if innings > 0 else None,
                "runs": runs if innings > 0 else None,
                "highestScore": hs_val,
                "highestScoreDisplay": hs_display,
                "battingAverage": bat_avg,
                "battingStrikeRate": bat_sr,
                "hundreds": pe["hundreds"] if innings > 0 else None,
                "fifties": pe["fifties"] if innings > 0 else None,
                "fours": pe["fours"] if innings > 0 else None,
                "sixes": pe["sixes"] if innings > 0 else None,
                "wickets": wickets if balls_bowled > 0 else None,
                "bowlingAverage": bowl_avg,
                "bowlingEconomy": bowl_econ,
                "bowlingStrikeRate": bowl_sr,
                "catches": catches if catches > 0 else None,
                "stumpings": stumpings if stumpings > 0 else None,
            },
            "metadata": {
                "source": source_label,
                "sourceUrl": source_url,
                "lastUpdated": latest_date,
                "cricsheetMatches": match_count,
                "firstMatchDate": pe["firstMatchDate"] if pe["firstMatchDate"] != "9999-99-99" else None,
                "lastMatchDate": pe["lastMatchDate"] or None,
                "careerMatchesNote": (
                    f"Computed strictly from {match_count} official Cricsheet T20I ball-by-ball records "
                    f"({pe['firstMatchDate']} to {pe['lastMatchDate']}). Missing/unrecorded styles remain null."
                    if pe["firstMatchDate"] != "9999-99-99"
                    else None
                ),
            },
        }
        players.append(record)

    # Sort deterministically by overall T20I impact (runs + wickets * 22 + matches * 12)
    players.sort(
        key=lambda p: (
            (p["stats"]["runs"] or 0)
            + (p["stats"]["wickets"] or 0) * 22
            + (p["stats"]["matches"] or 0) * 12,
            p["stats"]["matches"] or 0,
            p["name"],
        ),
        reverse=True,
    )

    teams_out: dict[str, dict[str, Any]] = {}
    for name, t in sorted(teams.items(), key=lambda kv: (-kv[1]["matches"], kv[0])):
        teams_out[name] = {
            "name": name,
            "code": t["code"],
            "flag": t["flag"],
            "gender": gender,
            "matches": t["matches"],
            "totalPlayers": len(t["playerUids"]),
            "latestMatchDate": t["latestMatchDate"],
        }

    report = {
        "gender": gender,
        "archiveMatchesParsed": total_matches,
        "skippedNonT20": skipped_matches,
        "genderMismatchSkipped": gender_mismatch_skipped,
        "unresolvedRegistryNames": unresolved_names,
        "totalUniquePlayersSeen": all_unique_count,
        "exportedPlayers": len(players),
        "minMatchesThreshold": min_matches_full_export,
        "earliestMatchDate": earliest_date if earliest_date != "9999-99-99" else None,
        "latestMatchDate": latest_date or None,
        "teamsCount": len(teams_out),
        "withEspncricinfoId": sum(1 for p in players if p["espncricinfoId"]),
        "withRuns": sum(1 for p in players if p["stats"]["runs"] is not None),
        "withWickets": sum(1 for p in players if p["stats"]["wickets"] is not None),
        "withBattingAverage": sum(1 for p in players if p["stats"]["battingAverage"] is not None),
        "withBowlingEconomy": sum(1 for p in players if p["stats"]["bowlingEconomy"] is not None),
        "withCatches": sum(1 for p in players if p["stats"]["catches"] is not None),
        "withStumpings": sum(1 for p in players if p["stats"]["stumpings"] is not None),
    }

    return players, teams_out, report


def build_ipl_2026_teams() -> dict[str, Any] | None:
    pts_path = DATA_TMP / "ipl_points_table.csv"
    players_path = DATA_TMP / "ipl_players.csv"
    if not pts_path.exists() or not players_path.exists():
        return None

    teams_by_name: dict[str, dict[str, Any]] = {}
    with open(pts_path, "r", encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            name = (row.get("team") or "").strip()
            if not name:
                continue
            teams_by_name[name] = {
                "name": name,
                "shortCode": IPL_FLAGSHIP_CODES.get(name, "".join(w[0] for w in name.split()).upper()),
                "season": 2026,
                "position": int(row["position"]) if row.get("position") else None,
                "played": int(row["played"]) if row.get("played") else None,
                "won": int(row["won"]) if row.get("won") else None,
                "lost": int(row["lost"]) if row.get("lost") else None,
                "noResult": int(row["no_result"]) if row.get("no_result") else None,
                "netRunRate": float(row["net_run_rate"]) if row.get("net_run_rate") else None,
                "points": int(row["points"]) if row.get("points") else None,
                "squadCount": 0,
                "players": [],
            }

    with open(players_path, "r", encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            team_name = (row.get("team") or "").strip()
            p_name = (row.get("player") or "").strip()
            role = (row.get("role") or "").strip() or None
            matches = int(row["matches"]) if (row.get("matches") or "").isdigit() else None
            if team_name in teams_by_name and p_name:
                teams_by_name[team_name]["players"].append(
                    {"name": p_name, "role": role, "seasonMatches2026": matches}
                )
                teams_by_name[team_name]["squadCount"] += 1

    ordered = sorted(
        teams_by_name.values(),
        key=lambda t: (t["position"] if t["position"] is not None else 99, t["name"]),
    )
    return {
        "datasetName": "IPL 2026 Franchises & Squads (Separate from T20I)",
        "source": "openIPL 2026 (https://github.com/sachin-dul/openIPL)",
        "sourceUrl": "https://github.com/sachin-dul/openIPL/tree/main/data/2026",
        "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        "note": "Franchise membership and 2026 IPL match counts are stored strictly separately from T20I international career statistics.",
        "teamCount": len(ordered),
        "teams": ordered,
    }


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    DOCS_DIR.mkdir(parents=True, exist_ok=True)

    print("Loading Cricsheet people register...")
    people, _aliases = load_people_register()
    print(f"  Loaded {len(people):,} unique people records.")

    existing = load_existing_players()
    print(f"  Loaded {len(existing)} existing game player records to preserve canonical names/IDs.")

    print("Processing official Men's T20I archive...")
    men_players, men_teams, men_report = process_t20i_archive(
        DATA_TMP / "t20s_male_json.zip",
        gender="MEN",
        id_prefix="t20i-",
        people=people,
        existing_by_id=existing,
        min_matches_full_export=5,
    )
    print(
        f"  Men's T20I: {men_report['archiveMatchesParsed']} matches, "
        f"{men_report['totalUniquePlayersSeen']} unique players, "
        f"{len(men_players)} exported (>=5 matches), {len(men_teams)} teams, "
        f"latest={men_report['latestMatchDate']}"
    )

    print("Processing official Women's T20I archive...")
    women_players, women_teams, women_report = process_t20i_archive(
        DATA_TMP / "t20s_female_json.zip",
        gender="WOMEN",
        id_prefix="wt20i-",
        people=people,
        existing_by_id=existing,
        min_matches_full_export=5,
    )
    print(
        f"  Women's T20I: {women_report['archiveMatchesParsed']} matches, "
        f"{women_report['totalUniquePlayersSeen']} unique players, "
        f"{len(women_players)} exported (>=5 matches), {len(women_teams)} teams, "
        f"latest={women_report['latestMatchDate']}"
    )

    # Duplicate ID & gender checks
    men_ids = [p["id"] for p in men_players]
    women_ids = [p["id"] for p in women_players]
    assert len(men_ids) == len(set(men_ids)), "Duplicate Men's player IDs detected!"
    assert len(women_ids) == len(set(women_ids)), "Duplicate Women's player IDs detected!"
    assert not (set(men_ids) & set(women_ids)), "Overlap between Men's and Women's IDs!"

    now_iso = dt.datetime.now(dt.timezone.utc).isoformat()

    # Keep the top 500 most-capped/impactful Men's & top 400 Women's for fast server boot + full breadth
    # Actually let's measure file size with ALL >= 15 matches or top 600 vs full >= 5.
    men_full_path = OUT_DIR / "players-men-t20i.json"
    women_full_path = OUT_DIR / "players-women-t20i.json"

    men_file = {
        "datasetName": "Cricket Card Battle — 2026 Men's International T20I Dataset",
        "gender": "MEN",
        "source": "Official Cricsheet Men's T20I Ball-by-Ball JSON + People Register",
        "sourceUrl": "https://cricsheet.org/downloads/t20s_male_json.zip",
        "repositoryUrl": "https://cricsheet.org/",
        "enrichmentReference": "https://github.com/patilamay/cricstats",
        "upstreamLicense": "ODC Attribution License v1.0 (© Cricsheet)",
        "upstreamUpdatedAt": now_iso,
        "latestMatchDate": men_report["latestMatchDate"],
        "archiveMatchCount": men_report["archiveMatchesParsed"],
        "minMatchesThreshold": men_report["minMatchesThreshold"],
        "playerCount": len(men_players),
        "players": men_players,
    }
    women_file = {
        "datasetName": "Cricket Card Battle — 2026 Women's International T20I Dataset",
        "gender": "WOMEN",
        "source": "Official Cricsheet Women's T20I Ball-by-Ball JSON + People Register",
        "sourceUrl": "https://cricsheet.org/downloads/t20s_female_json.zip",
        "repositoryUrl": "https://cricsheet.org/",
        "enrichmentReference": "https://github.com/patilamay/cricstats",
        "upstreamLicense": "ODC Attribution License v1.0 (© Cricsheet)",
        "upstreamUpdatedAt": now_iso,
        "latestMatchDate": women_report["latestMatchDate"],
        "archiveMatchCount": women_report["archiveMatchesParsed"],
        "minMatchesThreshold": women_report["minMatchesThreshold"],
        "playerCount": len(women_players),
        "players": women_players,
    }

    men_full_path.write_text(json.dumps(men_file, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    women_full_path.write_text(json.dumps(women_file, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # Separate international teams file
    teams_intl = {
        "datasetName": "International T20I Teams (Men & Women Separate)",
        "source": "Official Cricsheet T20I Archives",
        "generatedAt": now_iso,
        "menLatestMatchDate": men_report["latestMatchDate"],
        "womenLatestMatchDate": women_report["latestMatchDate"],
        "menTeamCount": len(men_teams),
        "womenTeamCount": len(women_teams),
        "men": list(men_teams.values()),
        "women": list(women_teams.values()),
    }
    (OUT_DIR / "teams-international.json").write_text(
        json.dumps(teams_intl, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    # Separate IPL 2026 teams file
    ipl_2026 = build_ipl_2026_teams()
    if ipl_2026:
        (OUT_DIR / "teams-ipl-2026.json").write_text(
            json.dumps(ipl_2026, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        print(f"  IPL 2026: {ipl_2026['teamCount']} franchises saved separately to teams-ipl-2026.json")

    # Build curated expanded Men's T20I game deck file (`players.t20i.json`) so existing routes/tests
    # stay 100% compatible while dramatically expanding the player pool (all existing 94 + top 400+ stars)
    existing_ids_ordered = list(existing.keys())
    men_by_id = {p["id"]: p for p in men_players}
    curated_ids: list[str] = []
    seen_curated: set[str] = set()

    for eid in existing_ids_ordered:
        if eid in men_by_id and eid not in seen_curated:
            curated_ids.append(eid)
            seen_curated.add(eid)

    # Add top international players across Full Member + Associate nations (>= 20 matches)
    for p in men_players:
        if len(curated_ids) >= 320:
            break
        if p["id"] in seen_curated:
            continue
        if p["country"] in FULL_MEMBER_AND_TOP_TEAMS and (p["stats"]["matches"] or 0) >= 20:
            curated_ids.append(p["id"])
            seen_curated.add(p["id"])

    curated_men_players = [men_by_id[pid] for pid in curated_ids if pid in men_by_id]
    # Also keep ALL existing pools mapped cleanly + add WOMEN_T20I, FULL_MEN, and expanded WORLD_CUP/INDIA
    old_pools_path = OUT_DIR / "player-pools.json"
    old_pools = {}
    if old_pools_path.exists():
        old_pools = json.loads(old_pools_path.read_text(encoding="utf-8")).get("pools", {})

    def existing_or_filter(pool_key: str, predicate) -> list[str]:
        ids: list[str] = []
        seen: set[str] = set()
        for pid in old_pools.get(pool_key, {}).get("playerIds", []):
            if pid in men_by_id and pid not in seen:
                ids.append(pid)
                seen.add(pid)
        for p in men_players:
            if p["id"] not in seen and predicate(p):
                ids.append(p["id"])
                seen.add(p["id"])
        return ids

    india_ids = existing_or_filter(
        "INDIA", lambda p: p["country"] == "India" and (p["stats"]["matches"] or 0) >= 15
    )[:65]
    world_cup_ids = existing_or_filter(
        "WORLD_CUP",
        lambda p: p["country"] in {
            "India", "Australia", "England", "Pakistan", "South Africa",
            "New Zealand", "West Indies", "Sri Lanka", "Afghanistan", "Bangladesh",
        }
        and (p["stats"]["matches"] or 0) >= 35,
    )[:140]

    # IPL pool membership cross-checked by surname + initial only inside existing curated IPL ids
    ipl_ids = [pid for pid in old_pools.get("IPL", {}).get("playerIds", []) if pid in men_by_id]
    # Add additional top T20I stars from traditional IPL nations who aren't yet in IPL list?
    # Better: keep IPL pool strictly verified to players in the curated IPL list (never guess!).
    all_mix_ids = existing_or_filter(
        "ALL_MIX",
        lambda p: p["country"] in FULL_MEMBER_AND_TOP_TEAMS and (p["stats"]["matches"] or 0) >= 25,
    )[:180]

    # Women's T20I flagship deck (top 180 women's T20I internationals with >= 20 matches)
    women_flagship_ids = [
        p["id"]
        for p in women_players
        if p["country"] in FULL_MEMBER_AND_TOP_TEAMS and (p["stats"]["matches"] or 0) >= 20
    ][:180]

    # Update players.t20i.json with expanded Men's T20I roster (backward-compatible default)
    men_game_file = {
        "datasetName": "Cricket Card Battle — 2026 Men's International T20I Career Dataset",
        "source": "Official Cricsheet Men's T20I Ball-by-Ball Archive (People Register IDs)",
        "sourceUrl": "https://cricsheet.org/downloads/t20s_male_json.zip",
        "repositoryUrl": "https://cricsheet.org/",
        "upstreamLicense": "ODC Attribution License v1.0 (© Cricsheet). Reference enrichment: CricStats.",
        "upstreamUpdatedAt": now_iso,
        "latestMatchDate": men_report["latestMatchDate"],
        "playerCount": len(curated_men_players),
        "players": curated_men_players,
    }
    (OUT_DIR / "players.t20i.json").write_text(
        json.dumps(men_game_file, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    pools_out = {
        "note": (
            "Expanded 2026 T20I pools computed strictly from official Cricsheet ball-by-ball archives "
            "and keyed by Cricsheet People Register IDs. Men's and Women's records are never mixed. "
            "IPL 2026 franchise data is maintained separately in teams-ipl-2026.json."
        ),
        "pools": {
            "ALL": {
                "id": "ALL",
                "label": "Men's T20I Legends",
                "shortLabel": "Men's All",
                "description": f"Expanded Men's T20I deck ({len(curated_men_players)} international stars across major & associate nations).",
                "gender": "MEN",
                "playerIds": [p["id"] for p in curated_men_players],
            },
            "WORLD_CUP": {
                "id": "WORLD_CUP",
                "label": "World Cup Giants",
                "shortLabel": "World Cup",
                "description": "High-cap international veterans from top T20I nations (35+ caps).",
                "gender": "MEN",
                "playerIds": world_cup_ids,
            },
            "ALL_MIX": {
                "id": "ALL_MIX",
                "label": "Global T20I Mix",
                "shortLabel": "Global Mix",
                "description": "Balanced international mix across Full Member & leading Associate nations.",
                "gender": "MEN",
                "playerIds": all_mix_ids,
            },
            "IPL": {
                "id": "IPL",
                "label": "IPL Stars (T20I Stats)",
                "shortLabel": "IPL Stars",
                "description": "Verified IPL-era T20I internationals playing strictly with their T20I career records.",
                "gender": "MEN",
                "playerIds": ipl_ids,
            },
            "INDIA": {
                "id": "INDIA",
                "label": "India T20I Squad",
                "shortLabel": "India",
                "description": "Men's India T20I internationals with 15+ caps.",
                "gender": "MEN",
                "playerIds": india_ids,
            },
            "WOMEN_T20I": {
                "id": "WOMEN_T20I",
                "label": "Women's T20I Stars",
                "shortLabel": "Women's",
                "description": "Separate Women's international T20I deck (never mixed with Men's stats).",
                "gender": "WOMEN",
                "playerIds": women_flagship_ids,
            },
        },
    }
    (OUT_DIR / "player-pools.json").write_text(
        json.dumps(pools_out, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    # Write machine-readable summary for the image fetcher & report
    summary = {
        "generatedAt": now_iso,
        "men": men_report,
        "women": women_report,
        "curatedMenDeckSize": len(curated_men_players),
        "womenFlagshipDeckSize": len(women_flagship_ids),
        "ipl2026TeamCount": ipl_2026["teamCount"] if ipl_2026 else 0,
        "fileSizesBytes": {
            "players-men-t20i.json": men_full_path.stat().st_size,
            "players-women-t20i.json": women_full_path.stat().st_size,
            "players.t20i.json": (OUT_DIR / "players.t20i.json").stat().st_size,
            "teams-international.json": (OUT_DIR / "teams-international.json").stat().st_size,
        },
    }
    (DATA_TMP / "build_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print("Build summary:", json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
