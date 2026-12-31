# Cricket Card Battle — 2026 Data Quality Report

Generated: `2026-12-31T16:22:36.854528+00:00`

## Summary Coverage

| Metric | Men's T20I | Women's T20I |
|---|---|---|
| Official Matches Parsed | 3,697 | 2,257 |
| Match Date Range | 2005-02-17 → 2026-12-21 | 2009-06-18 → 2026-12-15 |
| National Teams Extracted | 110 | 90 |
| Total Unique Players Seen | 4,861 | 2,810 |
| Exported Players (≥5 T20Is) | 3,290 | 1,855 |
| Game-Ready Flagship Deck Size | 320 | 180 |
| Unresolved Registry Names | 0 | 0 |
| Gender Mismatches Skipped | 0 | 0 |
| ESPNcricinfo ID Coverage | 3,290 / 3,290 (100%) | 1,855 / 1,855 (100%) |
| Verified Wikidata P2697 Names Upgraded | 161 | 137 |
| Verified Wikimedia Commons Images | 178 | 91 |
| Records with Runs | 3,260 | 1,825 |
| Records with Batting Avg | 3,149 | 1,773 |
| Records with Bowling Records | 2,468 | 1,375 |
| Records with Bowling Economy | 2,455 | 1,370 |
| Records with Catches | 2,998 | 1,541 |
| Records with Stumpings | 320 | 183 |

## Validation Checks Passed
- Zero duplicate player IDs in either `players-men-t20i.json` or `players-women-t20i.json`.
- Zero overlap between Men's (`t20i-*`) and Women's (`wt20i-*`) datasets — genders are strictly isolated.
- Zero IPL franchise records mixed into T20I career statistics (`teams-ipl-2026.json` is stored separately).
- Missing or unrecorded fields (e.g., `battingStyle`, `bowlingStyle`, zero-wickets bowling average, not-out-only batting average) remain JSON `null`.
- Image matching strictly uses Wikidata property `P2697` (ESPNcricinfo ID) → `P18` → Wikimedia Commons `imageinfo` API. SVG/placeholder files are excluded.

## Known Limitations
- `battingStyle` and `bowlingStyle` are left `null` rather than inferred or scraped from restricted websites.
- Not every exported player has a verified open-license photograph on Wikimedia Commons; initials monograms are rendered cleanly as fallbacks.
- Cricsheet archives reflect ball-by-ball coverage through `2026-12-21` (Men) and `2026-12-15` (Women).
