# corridor-compass

A demo that helps guests find their way along a long, uniform hotel corridor.

Guests scan a small marker with a QR code, placed at each corridor bay, and see:

- where they are now (floor, bay name, room number range on each side)
- how to reach a room by number, relative to the marker (for example, "turn right, pass 3 bays, room on the left")
- how to reach the nearest available exit, always shown together with the instruction to follow emergency lighting and staff

Staff can edit the floor plan, register and print markers, switch exit availability, record emergency-light inspections, and check the plan for defects.

## Status

Demo edition only. The demo uses a fictional sample corridor. Data is stored in Cloudflare D1 and is reset every day at 03:00 JST. The app does not use AI services or external APIs.

This software does not replace legally required emergency lighting or evacuation route maps.

## How to use

Start at the Demo Home page (`/`). It shows the sample corridor. Each bay has a sign link.

### Guest

1. Open a bay's sign page by scanning the QR code on the bay sign with a phone camera (no app is needed), or by using the sign link on the Demo Home in the demo.
2. The sign page shows your floor, your bay, the room number range on each side, and the nearest available exit. The exit section always displays the safety notice.
3. To find a room, type its number in "Room number" and select "Find room". The page shows the steps from the sign to the room. A room that does not exist shows "not found", and no other room is suggested.
4. To reach the elevator hall, open "Go to a room or the elevator" and read "Route to the elevator hall".

### Staff

1. **Floor** (`/staff/floor`): shows the number of nodes, edges, and rooms, and lists any defects. A floor with defects gives guests no route until the defects are fixed.
2. **Markers** (`/staff/markers`): add a marker by choosing a bay and a facing direction in degrees (0 = north, 90 = east). The corridor must run to the left or right of the facing direction. Retire a marker with "Retire".
3. **Print** (`/staff/markers/print`): the print view shows one card per active marker, with the bay name, room ranges, and the QR code. Print from your browser.
4. **Exits** (`/staff/exits`): make an exit unavailable or available. Guests are then routed to the other exit.
5. **Inspection** (`/staff/inspection`): record a check for a bay, including the lighting condition (normal or dimmed) and visibility (visible, partly visible, not visible). The summary lists each bay's status.
6. **End demo**: select "End demo" on the Demo Home. All data for your session is removed, and a new session starts on your next visit.

All data is reset every day at 03:00 JST.

## Planned stack

- Cloudflare Workers (TypeScript, strict) with Hono, and Workers Static Assets
- Cloudflare D1 for data
- Domain logic in `src/core/` as pure TypeScript functions, with no framework or storage dependency

See [instructions.md](instructions.md) for the full specification.

## Contact

The contact address is not stored in this repository. Each deployment sets it as `CONTACT_EMAIL`, and the /legal page shows it only when it is set. See [DOCS/deployment-config.md](DOCS/deployment-config.md).

## License

MIT. See [LICENSE](LICENSE).
