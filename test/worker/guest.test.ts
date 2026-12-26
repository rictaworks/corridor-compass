import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import { app } from "../../src/worker/index";
import { createTestDatabase, type TestDatabase } from "./d1fake";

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

// Starts a session and returns its cookie header and session ID.
async function startSession(): Promise<{ cookie: string; sessionId: string }> {
  const response = await app.request("/api/session/csrf", {}, env);
  const setCookie = response.headers.get("set-cookie") ?? "";
  const pair = setCookie.split(";")[0] ?? "";
  return { cookie: pair, sessionId: pair.split("=")[1] ?? "" };
}

function markerFor(sessionId: string, bayName: string): string {
  const row = db
    .prepare(
      "SELECT m.id AS id FROM marker m JOIN node n ON n.id = m.node_id WHERE m.owner_session_id = ? AND n.bay_name = ? AND m.retired = 0",
    )
    .get(sessionId, bayName);
  if (!row) throw new Error(`no marker for ${bayName}`);
  return String(row.id);
}

describe("marker page (G-01, G-05, 10.1)", () => {
  it("offers the light theme of the same marker page with ?theme=light", async () => {
    const { cookie, sessionId } = await startSession();
    const id = markerFor(sessionId, "Bay 01");
    const light = await (await app.request(`/m/${id}?theme=light`, { headers: { cookie } }, env)).text();
    expect(light).toContain('data-theme="light"');
    expect(light).toContain('class="cc-bay"');
  });

  it("uses the ported marker layout on the dark theme", async () => {
    const { cookie, sessionId } = await startSession();
    const id = markerFor(sessionId, "Bay 01");
    const html = await (await app.request(`/m/${id}`, { headers: { cookie } }, env)).text();
    expect(html).toContain('data-theme="dark"');
    expect(html).toContain('class="cc-bay"');
    expect(html).toContain('class="cc-exit"');
    expect(html).toContain("Left of this sign");
  });

  it("shows the floor, bay, room ranges, and exit guidance with the safety notice", async () => {
    const { cookie, sessionId } = await startSession();
    const id = markerFor(sessionId, "Bay 01");
    const response = await app.request(`/m/${id}`, { headers: { cookie } }, env);
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("2F");
    expect(html).toContain("Bay 01");
    expect(html).not.toContain("Bay Bay");
    expect(html).toContain("201");
    expect(html).toContain("202");
    expect(html).toContain("Nearest exit");
    expect(html).toContain("Follow the emergency lighting and staff instructions.");
  });

  it("returns the same response for an unknown marker and another session's marker", async () => {
    const mine = await startSession();
    const other = await startSession();
    const foreign = markerFor(other.sessionId, "Bay 01");
    const unknown = await app.request("/m/not-a-real-id", { headers: { cookie: mine.cookie } }, env);
    const borrowed = await app.request(`/m/${foreign}`, { headers: { cookie: mine.cookie } }, env);
    expect(unknown.status).toBe(404);
    expect(borrowed.status).toBe(404);
    expect(await borrowed.text()).toBe(await unknown.text());
  });

  it("escapes a landmark name that contains markup", async () => {
    const { cookie, sessionId } = await startSession();
    const id = markerFor(sessionId, "Bay 01");
    db.prepare(
      "INSERT INTO landmark (id, owner_session_id, node_id, name) VALUES ('lm-x', ?, (SELECT node_id FROM marker WHERE id = ?), '<img src=x onerror=alert(1)>')",
    ).run(sessionId, id);
    const html = await (await app.request(`/m/${id}`, { headers: { cookie } }, env)).text();
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).not.toContain("<img src=x");
  });

  it("stops guidance on a floor that has defects and keeps the safety notice", async () => {
    const { cookie, sessionId } = await startSession();
    const id = markerFor(sessionId, "Bay 01");
    // Removing the only edge of the south exit leaves that exit isolated: a defect on this floor.
    db.prepare(
      "DELETE FROM edge WHERE owner_session_id = ? AND from_node_id IN (SELECT id FROM node WHERE owner_session_id = ? AND kind = 'exit' AND y_m < 0)",
    ).run(sessionId, sessionId);
    const response = await app.request(`/m/${id}`, { headers: { cookie } }, env);
    expect(response.status).toBe(409);
    const html = await response.text();
    expect(html).toContain("This floor&#39;s guidance is being prepared.");
    expect(html).toContain("Follow the emergency lighting and staff instructions.");
    expect(html).not.toContain("Nearest exit");
  });
});

describe("room route API (G-02, G-07, 10.2)", () => {
  it("returns instruction parts for a room on a later bay", async () => {
    const { cookie, sessionId } = await startSession();
    const id = markerFor(sessionId, "Bay 01");
    const response = await app.request(
      `/api/markers/${id}/route/room`,
      { method: "POST", headers: { cookie, "content-type": "application/json" }, body: JSON.stringify({ roomNumber: "203" }) },
      env,
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as { parts: Array<{ kind: string }>; totalM: number };
    expect(body.parts[0]).toEqual({ kind: "FIRST_STEP", value: "right" });
    expect(body.totalM).toBe(5);
  });

  it("answers a missing room with ROOM_NOT_FOUND and does not guess", async () => {
    const { cookie, sessionId } = await startSession();
    const id = markerFor(sessionId, "Bay 01");
    const response = await app.request(
      `/api/markers/${id}/route/room`,
      { method: "POST", headers: { cookie, "content-type": "application/json" }, body: JSON.stringify({ roomNumber: "20" }) },
      env,
    );
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "ROOM_NOT_FOUND" });
  });

  it("answers an empty room number with EMPTY_INPUT", async () => {
    const { cookie, sessionId } = await startSession();
    const id = markerFor(sessionId, "Bay 01");
    const response = await app.request(
      `/api/markers/${id}/route/room`,
      { method: "POST", headers: { cookie, "content-type": "application/json" }, body: JSON.stringify({}) },
      env,
    );
    expect(await response.json()).toEqual({ error: "EMPTY_INPUT" });
  });

  it("does not store the room number: every table is unchanged by the lookup", async () => {
    const { cookie, sessionId } = await startSession();
    const id = markerFor(sessionId, "Bay 01");
    const tables = ["floor", "node", "edge", "room", "landmark", "marker", "exit_status", "inspection"];
    const snapshot = () =>
      JSON.stringify(tables.map((table) => db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all()));
    const before = snapshot();
    const response = await app.request(
      `/api/markers/${id}/route/room`,
      { method: "POST", headers: { cookie, "content-type": "application/json" }, body: JSON.stringify({ roomNumber: "203" }) },
      env,
    );
    expect(response.status).toBe(200);
    expect(snapshot()).toBe(before);
  });

  it("shows the state screen for a missing room, with a way to try another room (issue #51)", async () => {
    const { cookie, sessionId } = await startSession();
    const id = markerFor(sessionId, "Bay 01");
    const response = await app.request(
      `/m/${id}/route`,
      {
        method: "POST",
        headers: { cookie, "content-type": "application/x-www-form-urlencoded" },
        body: "roomNumber=20",
      },
      env,
    );
    expect(response.status).toBe(422);
    const html = await response.text();
    expect(html).toContain('class="cc-state"');
    expect(html).toContain(`<a class="cc-action" href="/m/${id}/route">Another room</a>`);
  });

  it("accepts a form post for the route page and renders the result", async () => {
    const { cookie, sessionId } = await startSession();
    const id = markerFor(sessionId, "Bay 01");
    const response = await app.request(
      `/m/${id}/route`,
      {
        method: "POST",
        headers: { cookie, "content-type": "application/x-www-form-urlencoded" },
        body: "roomNumber=203",
      },
      env,
    );
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("Go right");
    expect(html).toContain("First, face this sign");
  });
});

describe("other guest routes (G-04, G-05, 10.2)", () => {
  it("gives the location as JSON", async () => {
    const { cookie, sessionId } = await startSession();
    const id = markerFor(sessionId, "Bay 01");
    const body = (await (await app.request(`/api/markers/${id}/location`, { headers: { cookie } }, env)).json()) as Record<string, unknown>;
    expect(body).toMatchObject({ floorLabel: "2F", bayName: "Bay 01", left: { first: "201", last: "201" } });
  });

  it("gives the elevator route ending at the elevator hall", async () => {
    const { cookie, sessionId } = await startSession();
    const id = markerFor(sessionId, "Bay 01");
    const body = (await (await app.request(`/api/markers/${id}/route/elevator`, { headers: { cookie } }, env)).json()) as { parts: Array<{ kind: string }> };
    expect(body.parts.at(-1)).toEqual({ kind: "ELEVATOR_HALL" });
  });

  it("gives the exit route with the last availability change time", async () => {
    const { cookie, sessionId } = await startSession();
    const id = markerFor(sessionId, "Bay 01");
    const body = (await (await app.request(`/api/markers/${id}/route/exit`, { headers: { cookie } }, env)).json()) as { parts: Array<{ kind: string }> };
    expect(body.parts.map((p) => p.kind)).toEqual(expect.arrayContaining(["EXIT", "LAST_CHANGED"]));
  });

  it("renders the route page with the room form and the elevator route", async () => {
    const { cookie, sessionId } = await startSession();
    const id = markerFor(sessionId, "Bay 01");
    const html = await (await app.request(`/m/${id}/route`, { headers: { cookie } }, env)).text();
    expect(html).toContain('name="roomNumber"');
    expect(html).toContain('inputmode="numeric"');
    expect(html).toContain("Elevator hall.");
  });
});

describe("guest state headings (issue #51)", () => {
  it("shows the Directions coming soon heading for a floor that is not ready", async () => {
    const { stateScreen } = await import("../../src/worker/render/guestScreens");
    const { messages } = await import("../../src/worker/i18n");
    const html = stateScreen("abc", "This floor's guidance is being prepared.", messages, true, undefined, "state.floorTitle");
    expect(html).toContain('<h2 class="cc-state-title">Directions coming soon</h2>');
  });

  it("shows the No exit route shown heading when no exit is open", async () => {
    const { stateScreen } = await import("../../src/worker/render/guestScreens");
    const { messages } = await import("../../src/worker/i18n");
    const html = stateScreen("abc", "No exit is available from here.", messages, true, undefined, "state.noExitTitle");
    expect(html).toContain('<h2 class="cc-state-title">No exit route shown</h2>');
  });
});

describe("no open exit on the route page (issue #53)", () => {
  it("shows the No exit route shown heading when every exit is closed", async () => {
    const { cookie, sessionId } = await startSession();
    const id = markerFor(sessionId, "Bay 01");
    const exits = db.prepare("SELECT id FROM node WHERE owner_session_id = ? AND kind = 'exit'").all(sessionId);
    const csrf = ((await (await app.request("/api/session/csrf", { headers: { cookie } }, env)).json()) as { csrfToken: string }).csrfToken;
    for (const row of exits) {
      const res = await app.request(
        `/api/staff/exits/${String(row.id)}`,
        { method: "PUT", headers: { cookie, "content-type": "application/json", "x-csrf-token": csrf }, body: JSON.stringify({ available: false }) },
        env,
      );
      expect(res.status).toBe(200);
    }
    const html = await (
      await app.request(
        `/m/${id}/route`,
        { method: "POST", headers: { cookie, "content-type": "application/x-www-form-urlencoded" }, body: "roomNumber=203" },
        env,
      )
    ).text();
    expect(html).toContain('<h2 class="cc-state-title">No exit route shown</h2>');
  });
});
