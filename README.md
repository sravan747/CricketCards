# Cricket Card Battle

Local pass-and-play men's international T20I cricket statistics card game running as a native full-stack **React + TypeScript + Node.js (Express)** application.

## Highlights

- **Real T20I statistics**: 94 bundled men's international T20I players sourced from the public [CricStats](https://github.com/patilamay/cricstats) data release (Cricsheet ball-by-ball records, ODC Attribution License).
- **Server-authoritative gameplay**: All shuffling (`node:crypto`), card dealing, hidden-card privacy, category availability, statistical comparisons, scoring, tie handling, sudden death, and winner detection run inside the built-in Node.js server (`server.ts` & `server/gameEngine.ts`).
- **Local pass-and-play privacy**: 2–4 players share one device with a pass-the-device gate hiding the chooser's card until confirmed, and zero opponent stats exposed before reveal.
- **Zero external setup**: No database, no API keys, and no separate backend service required.

## Scripts

```bash
npm run dev      # Start full-stack Express + Vite server on port 3000
npm run lint     # TypeScript type checking
npm run build    # Production Vite build
npm start        # Serve production build and /api/* routes with Node.js
npx tsx --test tests/*.test.ts tests/*.test.tsx   # Run automated test suite
```

## Project Structure

```
server.ts                 Express + Vite full-stack entry point
server/
  data/players.t20i.json  Normalized real men's T20I dataset (CricStats / Cricsheet)
  dataset.ts              Server dataset loader and search/country filtering
  gameEngine.ts           Authoritative crypto-shuffled game engine
  types.ts                Server DTO types
src/
  components/             Reusable cards, layout, common states, and game views
  hooks/                  useMatchController and usePlayers
  pages/                  Home, Match Setup, Match, Final Result, Player Stats, How to Play
  services/apiClient.ts   Same-origin /api/* client
  styles/game.css         Design tokens, typography, and reduced-motion animations
  types/                  Shared frontend DTOs and category metadata
  utils/                  Validation and stat formatting helpers
docs/
  PROJECT_SPEC.md
  API_CONTRACT.md
  DATA_ATTRIBUTION.md
tests/                    Automated engine, API client, validation, and component tests
```
