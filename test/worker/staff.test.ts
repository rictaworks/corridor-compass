import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import { app } from "../../src/worker/index";
import { createTestDatabase, type TestDatabase } from "./d1fake";
import { markerQrSvg } from "../../src/worker/qr";

let test: TestDatabase;
let db: DatabaseSync;
let env: { DB: TestDatabase["d1"] };

beforeEach(() => {
  test = createTestDatabase();
  db = test.sqlite;
  env = { DB: test.d1 };
});

afterEach(() => {
  db.close();
});

interface Started {
  cookie: string;
  sessionId: string;
  csrf: string;
}

async function startSession(): Promise<Started> {
  const response = await app.request("/api/session/csrf", {}, env);
  const pair = (response.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
  const body = (await response.json()) as { csrfToken: string };
  return { cookie: pair, sessionId: pair.split("=")[1] ?? "", csrf: body.csrfToken };
}

function nodeId(sessionId: string, sql: string): string {
  const row = db.prepare(`SELECT id FROM node WHERE owner_session_id = ? AND ${sql} LIMIT 1`).get(sessionId);
  if (!row) throw new Error(`no node: ${sql}`);
  return String(row.id);
}

function jsonRequest(s: Started, method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { cookie: s.cookie, "content-type": "application/json", "x-csrf-token": s.csrf },
    body: JSON.stringify(body),
  };
}

describe("staff floor editing (S-01, S-06, 14.2)", () => {
  it("refuses a write without the CSRF token", async () => {
    const s = await startSession();
    const response = await app.request(
      "/api/staff/floor",
      { method: "PUT", headers: { cookie: s.cookie, "content-type": "application/json" }, body: "{}" },
      env,
    );
    expect(response.status).toBe(403);
  });

  it("adds a room and returns the defect list for the saved plan", async () => {
    const s = await startSession();
    const bay = nodeId(s.sessionId, "kind = 'bay' AND bay_name = 'Bay 01'");
    const response = await app.request("/api/staff/floor", jsonRequest(s, "PUT", { rooms: [{ nodeId: bay, roomNumber: "299", side: "right", sortOrder: 99 }] }), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ saved: true, defects: [] });
    const row = db.prepare("SELECT room_number FROM room WHERE owner_session_id = ? AND room_number = '299'").get(s.sessionId);
    expect(row?.room_number).toBe("299");
  });

  it("reports a duplicate room number as a conflict and changes nothing", async () => {
    const s = await startSession();
    const bay = nodeId(s.sessionId, "kind = 'bay' AND bay_name = 'Bay 01'");
    const before = Number(db.prepare("SELECT COUNT(*) AS n FROM room").get()?.n);
    const response = await app.request("/api/staff/floor", jsonRequest(s, "PUT", { rooms: [{ nodeId: bay, roomNumber: "201", side: "left", sortOrder: 1 }, { nodeId: bay, roomNumber: "202", side: "right", sortOrder: 2 }] }), env);
    expect([409, 422]).toContain(response.status);
    expect(await response.json()).toEqual({ error: "DUPLICATE_ROOM_NUMBER" });
    expect(Number(db.prepare("SELECT COUNT(*) AS n FROM room").get()?.n)).toBe(before);
  });

  it("refers only to rows of this session: an unknown or foreign ID is NOT_FOUND", async () => {
    const s = await startSession();
    const other = await startSession();
    const foreign = nodeId(other.sessionId, "kind = 'bay' AND bay_name = 'Bay 01'");
    const response = await app.request("/api/staff/floor", jsonRequest(s, "PUT", { rooms: [{ nodeId: foreign, roomNumber: "300", side: "left", sortOrder: 1 }] }), env);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "NOT_FOUND" });
  });

  it("rejects an invalid room number or side", async () => {
    const s = await startSession();
    const bay = nodeId(s.sessionId, "kind = 'bay' AND bay_name = 'Bay 01'");
    const badNumber = await app.request("/api/staff/floor", jsonRequest(s, "PUT", { rooms: [{ nodeId: bay, roomNumber: "2 0!", side: "left", sortOrder: 1 }] }), env);
    expect(badNumber.status).toBe(422);
    const badSide = await app.request("/api/staff/floor", jsonRequest(s, "PUT", { rooms: [{ nodeId: bay, roomNumber: "300", side: "front", sortOrder: 1 }] }), env);
    expect(badSide.status).toBe(422);
  });

  it("shows the defect list on the floor page", async () => {
    const s = await startSession();
    const html = await (await app.request("/staff/floor", { headers: { cookie: s.cookie } }, env)).text();
    expect(html).toContain("No defects found.");
  });
});

describe("staff markers (S-02)", () => {
  it("creates a marker on a bay with a random ID and a facing across the corridor", async () => {
    const s = await startSession();
    const bay = nodeId(s.sessionId, "kind = 'bay' AND bay_name = 'Bay 02'");
    const response = await app.request("/api/staff/markers", jsonRequest(s, "POST", { nodeId: bay, facingDeg: 90 }), env);
    expect(response.status).toBe(201);
    const body = (await response.json()) as { id: string };
    expect(body.id.length).toBeGreaterThanOrEqual(20);
    const row = db.prepare("SELECT facing_deg, retired FROM marker WHERE id = ? AND owner_session_id = ?").get(body.id, s.sessionId);
    expect(Number(row?.facing_deg)).toBe(90);
    expect(Number(row?.retired)).toBe(0);
  });

  it("refuses a facing that runs along the corridor (MARKER_ORIENTATION_INVALID)", async () => {
    const s = await startSession();
    const bay = nodeId(s.sessionId, "kind = 'bay' AND bay_name = 'Bay 02'");
    const response = await app.request("/api/staff/markers", jsonRequest(s, "POST", { nodeId: bay, facingDeg: 0 }), env);
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "MARKER_ORIENTATION_INVALID" });
  });

  it("refuses a marker on a node that is not a bay", async () => {
    const s = await startSession();
    const exit = nodeId(s.sessionId, "kind = 'exit' AND y_m < 0");
    const response = await app.request("/api/staff/markers", jsonRequest(s, "POST", { nodeId: exit, facingDeg: 90 }), env);
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "NOT_A_BAY" });
  });

  it("retires a marker, which then answers as retired to guests", async () => {
    const s = await startSession();
    const id = String(db.prepare("SELECT m.id AS id FROM marker m JOIN node n ON n.id = m.node_id WHERE m.owner_session_id = ? AND n.bay_name = 'Bay 01'").get(s.sessionId)?.id);
    const response = await app.request(`/api/staff/markers/${id}`, { method: "DELETE", headers: { cookie: s.cookie, "x-csrf-token": s.csrf } }, env);
    expect(response.status).toBe(200);
    expect(Number(db.prepare("SELECT retired FROM marker WHERE id = ?").get(id)?.retired)).toBe(1);
    const guest = await app.request(`/m/${id}`, { headers: { cookie: s.cookie } }, env);
    expect(guest.status).toBe(404);
    expect(await guest.text()).toContain("This sign is no longer in use.");
  });

  it("encodes the sign page URL of each live marker, built from the request origin", async () => {
    const s = await startSession();
    const html = await (await app.request("http://sign.example.test/staff/markers/print", { headers: { cookie: s.cookie } }, env)).text();
    const ids = db.prepare("SELECT id FROM marker WHERE owner_session_id = ? AND retired = 0").all(s.sessionId).map((r) => String(r.id));
    expect(ids).toHaveLength(10);
    for (const id of ids) {
      expect(html).toContain(markerQrSvg(`http://sign.example.test/m/${id}`));
    }
  });

  it("prints a QR code for each live marker and none for retired ones", async () => {
    const s = await startSession();
    const html = await (await app.request("/staff/markers/print", { headers: { cookie: s.cookie } }, env)).text();
    expect(html.match(/<svg/g)?.length).toBe(10);
    expect(html).toContain("Bay 01");
  });
});

describe("staff exits (S-03)", () => {
  it("closes an exit and records the time of the change", async () => {
    const s = await startSession();
    const exit = nodeId(s.sessionId, "kind = 'exit' AND y_m < 0");
    const response = await app.request(`/api/staff/exits/${exit}`, jsonRequest(s, "PUT", { available: false }), env);
    expect(response.status).toBe(200);
    const row = db.prepare("SELECT available, changed_at FROM exit_status WHERE node_id = ?").get(exit);
    expect(Number(row?.available)).toBe(0);
    expect(Number(row?.changed_at)).toBeGreaterThan(0);
  });

  it("refuses an exit change for a node that is not an exit", async () => {
    const s = await startSession();
    const bay = nodeId(s.sessionId, "kind = 'bay' AND bay_name = 'Bay 01'");
    const response = await app.request(`/api/staff/exits/${bay}`, jsonRequest(s, "PUT", { available: false }), env);
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "NOT_AN_EXIT" });
  });

  it("accepts a form post from the exits page and redirects back", async () => {
    const s = await startSession();
    const exit = nodeId(s.sessionId, "kind = 'exit' AND y_m < 0");
    const response = await app.request(
      `/staff/exits/${exit}`,
      {
        method: "POST",
        headers: { cookie: s.cookie, "content-type": "application/x-www-form-urlencoded" },
        body: `available=0&_csrf=${encodeURIComponent(s.csrf)}&website=`,
      },
      env,
    );
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/staff/exits");
  });
});

describe("staff inspections (S-04, S-05)", () => {
  it("records a check and shows the bay in the summary", async () => {
    const s = await startSession();
    const bay = nodeId(s.sessionId, "kind = 'bay' AND bay_name = 'Bay 03'");
    for (const lighting of ["normal", "dimmed"]) {
      const response = await app.request("/api/staff/inspections", jsonRequest(s, "POST", { nodeId: bay, lighting, visibility: "not_visible" }), env);
      expect(response.status).toBe(201);
    }
    const summary = (await (await app.request("/api/staff/inspections/summary", { headers: { cookie: s.cookie } }, env)).json()) as Array<{ bayName: string; category: string }>;
    expect(summary.find((b) => b.bayName === "Bay 03")?.category).toBe("ACTION_REQUIRED");
    expect(summary[0]?.category).toBe("ACTION_REQUIRED");
  });

  it("rejects an unknown lighting value", async () => {
    const s = await startSession();
    const bay = nodeId(s.sessionId, "kind = 'bay' AND bay_name = 'Bay 03'");
    const response = await app.request("/api/staff/inspections", jsonRequest(s, "POST", { nodeId: bay, lighting: "bright", visibility: "visible" }), env);
    expect(response.status).toBe(422);
  });
});

describe("staff chrome and exit cards (mock port, issue #41)", () => {
  it("shows the staff header and marks Exits as the current page", async () => {
    const s = await startSession();
    const response = await app.request("/staff/exits", { headers: { cookie: s.cookie } }, env);
    const html = await response.text();
    expect(html).toContain('class="cc-staff-header"');
    expect(html).toContain('<a href="/staff/exits" aria-current="page">');
    expect(html).not.toContain('<a href="/staff/floor" aria-current="page">');
  });

  it("renders one card per exit, each with a status word", async () => {
    const s = await startSession();
    const exits = db.prepare("SELECT COUNT(*) AS n FROM node WHERE owner_session_id = ? AND kind = 'exit'").get(s.sessionId);
    const response = await app.request("/staff/exits", { headers: { cookie: s.cookie } }, env);
    const html = await response.text();
    expect(html.split('class="cc-exit-card"').length - 1).toBe(Number(exits?.n));
    expect(html).toContain('<span class="cc-status cc-status--ok">Available</span>');
  });

  it("shows the Unavailable status word after an exit is closed", async () => {
    const s = await startSession();
    const exit = nodeId(s.sessionId, "kind = 'exit' AND y_m < 0");
    await app.request(`/api/staff/exits/${exit}`, jsonRequest(s, "PUT", { available: false }), env);
    const response = await app.request("/staff/exits", { headers: { cookie: s.cookie } }, env);
    expect(await response.text()).toContain('<span class="cc-status cc-status--danger">Unavailable</span>');
  });
});

describe("staff floor page (mock port, issue #43)", () => {
  it("marks Floor as the current page in the staff header", async () => {
    const s = await startSession();
    const html = await (await app.request("/staff/floor", { headers: { cookie: s.cookie } }, env)).text();
    expect(html).toContain('<a href="/staff/floor" aria-current="page">');
  });

  it("shows a status with a word, and the bays and rooms table", async () => {
    const s = await startSession();
    const html = await (await app.request("/staff/floor", { headers: { cookie: s.cookie } }, env)).text();
    expect(html).toContain('class="cc-floor-status cc-floor-status--ok"');
    expect(html).toContain('class="cc-plan"');
  });
});

describe("floorStatus (issue #43)", () => {
  it("shows the Action needed word and each defect when the floor has defects", async () => {
    const { floorStatus } = await import("../../src/worker/render/staff");
    const { messages } = await import("../../src/worker/i18n");
    const html = floorStatus([{ code: "ISOLATED_NODE", subjectId: "n1" }] as never, messages);
    expect(html).toContain('class="cc-floor-status cc-floor-status--attention"');
    expect(html).toContain("Action needed");
    expect(html).toContain("Node n1 is not joined to any edge.");
  });

  it("shows the no-defects line when the floor is clean", async () => {
    const { floorStatus } = await import("../../src/worker/render/staff");
    const { messages } = await import("../../src/worker/i18n");
    expect(floorStatus([], messages)).toContain("No defects found.");
  });
});

describe("staff markers page (mock port)", () => {
  it("marks Markers as the current page and shows live markers with a status word", async () => {
    const s = await startSession();
    const html = await (await app.request("/staff/markers", { headers: { cookie: s.cookie } }, env)).text();
    expect(html).toContain('<a href="/staff/markers" aria-current="page">');
    expect(html).toContain('<table class="cc-markers">');
    expect(html).toContain('<span class="cc-status cc-status--ok">Live</span>');
  });
});

describe("staff inspection page (mock port)", () => {
  it("marks Inspection as the current page and shows each category as a badge with a word", async () => {
    const s = await startSession();
    const html = await (await app.request("/staff/inspection", { headers: { cookie: s.cookie } }, env)).text();
    expect(html).toContain('<a href="/staff/inspection" aria-current="page">');
    expect(html).toContain('<table class="cc-inspection-summary">');
    expect(html).toContain('<span class="cc-status cc-status--muted">Not inspected</span>');
  });
});

describe("staff tokens page (mock port)", () => {
  it("lists each palette colour with its value, under the staff header", async () => {
    const s = await startSession();
    const response = await app.request("/staff/tokens", { headers: { cookie: s.cookie } }, env);
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('class="cc-staff-header"');
    expect(html).toContain('<table class="cc-tokens">');
    expect(html).toContain('<span class="cc-swatch" style="--swatch:#061c30"></span>');
  });
});
