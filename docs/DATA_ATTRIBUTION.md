# Cricket Card Battle — Data Attribution (2026)

Updated: `2026-12-31T16:22:36.854528+00:00`

## 1. Official T20I Match Data & Player Identity
- **Source:** [Cricsheet](https://cricsheet.org/) Official Downloads & People Register
  - Men's T20I JSON archive: `https://cricsheet.org/downloads/t20s_male_json.zip` (3,697 matches through `2026-12-21`)
  - Women's T20I JSON archive: `https://cricsheet.org/downloads/t20s_female_json.zip` (2,257 matches through `2026-12-15`)
  - People Register (`people.csv`, `names.csv`): `https://cricsheet.org/register/`
- **License:** Open Data Commons Attribution License v1.0 (© Cricsheet)
- **Identity Linking:** Strictly keyed by Cricsheet `unique_id` (`registry.people`) and ESPNcricinfo ID (`key_cricinfo`). Name-only matching is never used.

## 2. Career Statistics Cross-Check & Reference
- **CricStats:** [patilamay/cricstats](https://github.com/patilamay/cricstats) (`releases/tag/data`) — used to cross-check ball-by-ball calculations (e.g., Babar Azam `142 M, 4,545 runs, 39.18 avg, 128.32 SR, 66 ct`).
- **Midwicket:** [CodersAcademy006/Midwicket](https://github.com/CodersAcademy006/Midwicket) — methodology reference.

## 3. Separate IPL 2026 Franchise Dataset
- **Source:** [openIPL](https://github.com/sachin-dul/openIPL) (`data/2026/`)
- **File:** `server/data/teams-ipl-2026.json` (10 franchises)
- **Separation Guarantee:** IPL franchise rosters and 2026 standings are kept completely separate from Men's and Women's T20I career statistics.

## 4. Verified Player Photographs
- **Source:** Wikimedia Commons via Wikidata (`P2697` ESPNcricinfo ID → `P18` image)
- **Verified Count:** `269` total (178 Men's T20I, 91 Women's T20I)
- **Per-Image Metadata:** Every image record in `server/data/player-image-metadata.json` and `server/data/player-images.json` preserves individual photographer credit, Wikimedia Commons source page URL, license short name, and license URL.
- **Fallback:** Players without a verified open-license Commons photo display an initials monogram.
