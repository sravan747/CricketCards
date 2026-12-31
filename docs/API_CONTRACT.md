# Cricket Card Battle — Internal REST API Contract

All routes are served same-origin under `/api/*` by `server.ts`.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Server health and loaded dataset summary |
| `GET` | `/api/players?search=&country=` | Filter bundled men's international T20I player summaries |
| `GET` | `/api/players/:id` | Full player statistics record and attribution metadata |
| `POST` | `/api/matches` | Validate 2–4 names, shuffle with `crypto.randomInt`, deal 10 unique cards each |
| `GET` | `/api/matches/:matchId` | Current standings, round state, and completed round history (no hidden cards) |
| `GET` | `/api/matches/:matchId/turn` | Active chooser's private card and server-computed category availability (no opponent stats) |
| `POST` | `/api/matches/:matchId/rounds` | Submit `{ category }`, compare active cards server-side, update scores, reveal cards |
| `POST` | `/api/matches/:matchId/continue` | Advance match to next regulation round, sudden death, or completion |
| `GET` | `/api/matches/:matchId/result` | Final standings, champion(s), winning categories, and match history |

## Hidden Card Privacy

- `GET /api/matches/:matchId` and `GET /api/matches/:matchId/turn` never return any opponent's card ID, player name, country, or statistics before the round is played.
- Category availability is evaluated exclusively on the server against active participants' current cards.

## Error Format

```json
{
  "error": "VALIDATION_ERROR",
  "message": "Participant names must be unique.",
  "status": 400,
  "timestamp": "2026-12-31T05:55:00.000Z",
  "path": "/api/matches",
  "fieldErrors": {
    "participantNames": "Duplicate name 'Maya' is not allowed."
  }
}
```
