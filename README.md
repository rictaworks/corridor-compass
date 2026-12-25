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

## Planned stack

- Cloudflare Workers (TypeScript, strict) with Hono, and Workers Static Assets
- Cloudflare D1 for data
- Domain logic in `src/core/` as pure TypeScript functions, with no framework or storage dependency

See [instructions.md](instructions.md) for the full specification.

## Contact

info@rictaworks.jp

## License

MIT. See [LICENSE](LICENSE).
