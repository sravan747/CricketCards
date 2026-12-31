# Data Attribution

Cricket Card Battle uses a bundled men's international T20I career statistics dataset stored in `server/data/players.t20i.json` (**94 players**, latest match date `2026-12-21`).

## Upstream Source

- **CricStats repository**: https://github.com/patilamay/cricstats
- **Data release**: https://github.com/patilamay/cricstats/releases/tag/data (`cricstats-site-data.zip`)
- **Primary match records**: Cricsheet ball-by-ball data (https://cricsheet.org), distributed under the [Open Data Commons Attribution License v1.0](https://opendatacommons.org/licenses/by/1-0/).

## Processing Notes

- Records are extracted from CricStats' `comps["t20i-m"]` Cricsheet ball-by-ball aggregates so batting, bowling, and fielding statistics on every player card are internally consistent.
- Where a player has additional international matches outside Cricsheet's ball-by-ball coverage, the exact subset note is preserved in `metadata.careerMatchesNote`.
- Missing statistics (for example, bowling stats for specialist batters or stumpings for non-wicketkeepers) are strictly stored as `null` — never coerced to `0`.
- No live external cricket data fetches are made during gameplay.
- No fictional player records are mixed into the dataset.

## Player Photographs & Visual Assets

Player photographs are stored **separately** from cricket statistics in `server/data/player-images.json` as a one-time dataset enrichment step — no external image-metadata or Wikidata queries run during gameplay rounds.

- **Verified matches**: **71 of 94** men's T20I players have verified open-license photographs.
- **Identity verification**: Every matched record links to a unique Wikidata entity tagged as a cricketer (`P106 = Q12299841`) with a verified **ESPNcricinfo player ID** (`P2697`) and an image property (`P18`). Unmatched or ambiguous names are omitted rather than guessed.
- **Image source**: Original files hosted on [Wikimedia Commons](https://commons.wikimedia.org) (`https://upload.wikimedia.org/...`). No images are scraped or hotlinked from Cricbuzz, Google Images, or restricted cricket sites.
- **Metadata stored per player**: `playerId`, `imageUrl`, `sourcePageUrl`, `photographer`, `license`, `licenseUrl`, `attributionText`, `verified`, `wikidataId`, and `espncricinfoId`.
- **Acceptable licenses used**: CC BY-SA 4.0 (20), CC BY-SA 3.0 (12), CC BY 3.0 (10), CC BY-SA 2.0 (8), CC BY 2.0 (8), GODL-India (7), Public domain (4), CC0 (2). All non-commercial (`NC`) and no-derivatives (`ND`) licenses are excluded.
- **Fallback**: Players without a verified open-license photograph (23 players) — or if an image fails to load offline — seamlessly display a monochrome initials monogram. Gameplay is never blocked.
- **Card textures**: Card-back texture in `src/assets/images/` is original generated imagery with no text, faces, or trademarks.
- **Full credits API**: `GET /api/player-images` returns the complete photographer, license, source page, Wikidata ID, and ESPNcricinfo ID credits list. Individual credits are also displayed in **Player Stats → Player Detail → Photo Credit**.
