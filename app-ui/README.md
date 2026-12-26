# app-ui: Corridor Compass mock

Static HTML mock of every screen in `instructions.md` section 10.1, built on the MORVIX GLACIER design system. Open any file in a browser; there is no build step. Data on every screen is fictional (sample 2F corridor, Bays 01 to 10, rooms 201 to 220).

The same design is on a Claude design canvas (private to the owner): https://claude.ai/artifact/JshJzkA5rMh1KkepsrdicE

## Screens

| File | Screen | URL in the app |
|---|---|---|
| `index.html` | Demo Home: sample floor plan, tap a sign | `/` |
| `marker.html` | Marker: you are here, find your room, nearest exit (dark) | `/m/{markerId}` |
| `marker-light.html` | Marker in the light theme | `/m/{markerId}` |
| `route.html` | Route to a room: first step, steps, landmarks, exit | `/m/{markerId}/route` |
| `states.html` | Room not found, no exit route, floor not ready | `/m/{markerId}`, `/m/{markerId}/route` |
| `about.html` | About: purpose, not a replacement for exit signs, daily reset | `/about` |
| `staff-floor.html` | Floor data editor and plan check results | `/staff/floor` |
| `staff-markers.html` | Signs: add, list, retire, print preview | `/staff/markers` |
| `staff-exits.html` | Exits: open or closed, last change time | `/staff/exits` |
| `staff-inspection.html` | Exit sign check: record and latest results | `/staff/inspection` |
| `tokens.html` | Colour and type tokens | none |

## Tokens

- `tokens.css`: MORVIX GLACIER palette plus what this app adds (light theme roles, status colours). Mock pages use the palette variables.
- `tokens.json`: MORVIX GLACIER tokens as exported from the design system (dark theme only, as in the source template).
- Guest pages default to dark for dim corridors. Staff pages default to light.
- Status always comes with a word, never colour alone: OK or Open, Check needed, Action needed or Closed, Not inspected.
- Text contrast is 4.5:1 or more on its background in both themes (ratios are in `tokens.css` and `tokens.html`).

## Notes for implementation

- Icons in the mock are inline SVG placeholders. The app uses Font Awesome bundled locally.
- UI wording in the mock is draft. Final strings go in `src/i18n/en.json`.
- The mock does not touch `src/`.
