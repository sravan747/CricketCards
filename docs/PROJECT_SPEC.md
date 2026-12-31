# Cricket Card Battle — Project Specification

## 1. Product Overview

**Cricket Card Battle** is a full-stack local pass-and-play men's international T20I cricket statistics card game for 2 to 4 players sharing one device. Each participant receives 10 unique shuffled cards drawn from a bundled dataset of 94 real men's international T20I players.

## 2. Architecture

The entire application runs natively inside a single full-stack Node.js runtime:

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4 (`src/`).
- **Backend**: Express + TypeScript server (`server.ts`, `server/gameEngine.ts`, `server/dataset.ts`).
- **Dataset**: Bundled real men's international T20I dataset (`server/data/players.t20i.json`) processed from the public CricStats `data` release (Cricsheet ball-by-ball records).
- **Same-Origin API**: Frontend communicates directly with relative `/api/*` endpoints served by the same Node.js process.

### Security & Integrity
- Deck shuffling and initial chooser selection use Node.js `crypto.randomInt`.
- Match IDs use `crypto.randomUUID`.
- All deck distribution, category availability checks, comparisons, scoring, tie handling, sudden death, and winner determination execute strictly on the server.
- Client requests cannot supply scores, winner IDs, or card IDs.
- Unrevealed opponent cards are never returned before a round is played.
- No runtime Gemini API key, Firebase setup, database, or paid external service is required.

## 3. Exact Game Rules

- **Participants**: 2 to 4 players per match. Names are trimmed, sanitized, 1–24 characters, and unique (case-insensitive).
- **Deck Distribution**: 10 unique shuffled cards per participant (zero duplicates across a match).
- **Regulation Rounds**: 8 rounds.
  - Round 1 starts with a randomly chosen category chooser.
  - The chooser confirms readiness on the pass-the-device screen before viewing their private card.
  - A category is enabled only when every active participant has a recorded (non-null) statistic for that category.
  - All active cards reveal simultaneously after the chooser selects a category.
  - Scoring: unique best value = 3 pts; tied best value = 1 pt each; others = 0 pts.
  - Next chooser: unique winner chooses next; after a tie, chooser rotates clockwise among active participants.
- **Sudden Death (Maximum 2 Rounds)**:
  - If two or more leaders tie after round 8, only those tied leaders enter sudden death using their 2 reserved cards.
  - A unique best statistic in sudden death wins the match immediately.
  - If a sudden-death round ties, tied contenders advance to round 2; if round 2 also ties, the remaining leaders are declared joint champions.

## 4. Statistic Comparison Categories

| Category ID | Label | Direction |
| --- | --- | --- |
| `RUNS` | Runs | `HIGHER_BETTER` |
| `BATTING_AVERAGE` | Batting Average | `HIGHER_BETTER` |
| `BATTING_STRIKE_RATE` | Batting Strike Rate | `HIGHER_BETTER` |
| `HIGHEST_SCORE` | Highest Score | `HIGHER_BETTER` |
| `HUNDREDS` | Hundreds | `HIGHER_BETTER` |
| `FIFTIES` | Fifties | `HIGHER_BETTER` |
| `FOURS` | Fours | `HIGHER_BETTER` |
| `SIXES` | Sixes | `HIGHER_BETTER` |
| `WICKETS` | Wickets | `HIGHER_BETTER` |
| `BOWLING_AVERAGE` | Bowling Average | `LOWER_BETTER` |
| `BOWLING_ECONOMY` | Bowling Economy | `LOWER_BETTER` |
| `BOWLING_STRIKE_RATE` | Bowling Strike Rate | `LOWER_BETTER` |
| `CATCHES` | Catches | `HIGHER_BETTER` |
| `STUMPINGS` | Stumpings | `HIGHER_BETTER` |

## 5. Missing Statistics Rule

Missing statistics (such as bowling stats for specialist batters or stumpings for non-wicketkeepers) are strictly preserved as `null` in `server/data/players.t20i.json` and displayed as `—` in the UI. They are never converted to `0`.
