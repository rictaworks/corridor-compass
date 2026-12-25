import { describe, expect, it } from "vitest";
import { messages } from "../../src/worker/i18n";
import { renderError, renderParts } from "../../src/worker/render/text";
import { escapeHtml, formatJst } from "../../src/worker/render/html";

describe("renderParts (5.1, 6.7 step 7)", () => {
  it("turns instruction parts into display lines from the message file", () => {
    const lines = renderParts(
      [
        { kind: "FIRST_STEP", value: "right" },
        { kind: "STRAIGHT", value: { bays: 2, meters: 10 } },
        { kind: "TURN", value: "left" },
        { kind: "LANDMARK", value: "Flower table" },
        { kind: "ROOM", value: { side: "left", bayName: "Bay 02" } },
        { kind: "SAME_BAY", value: { side: "right", bayName: "Bay 01" } },
        { kind: "FLOOR_CHANGE", value: "3F" },
        { kind: "EXIT", value: "n-exit-n" },
        { kind: "LAST_CHANGED", value: Date.parse("2026-12-25T01:00:00Z") },
        { kind: "ELEVATOR_HALL" },
      ],
      messages,
    );
    expect(lines).toEqual([
      "Stand facing the sign, then go right.",
      "Pass 2 bays, about 10 m.",
      "Turn left.",
      "Pass: Flower table",
      "The room is on the left side, Bay 02.",
      "The room is on the right side of this bay.",
      "Go to 3F.",
      "Go to the exit.",
      "Availability last changed at 2026-12-25 10:00 JST.",
      "Elevator hall.",
    ]);
  });

  it("gives an error message for every error code", () => {
    for (const code of [
      "EMPTY_INPUT",
      "INVALID_FORMAT",
      "MARKER_NOT_FOUND",
      "MARKER_RETIRED",
      "MARKER_ORPHANED",
      "MARKER_ORIENTATION_INVALID",
      "ROOM_NOT_FOUND",
      "ROOM_AMBIGUOUS",
      "NO_ROUTE",
      "NO_ELEVATOR_HALL",
      "EXIT_UNAVAILABLE",
      "PATH_REVERSAL",
      "FLOOR_UNAVAILABLE",
    ] as const) {
      expect(renderError(code, messages)).not.toBe(`error.${code}`);
      expect(renderError(code, messages).length).toBeGreaterThan(0);
    }
  });
});

describe("renderParts wording (issue 20)", () => {
  it("uses the singular for one bay and the plural otherwise", () => {
    expect(renderParts([{ kind: "STRAIGHT", value: { bays: 1, meters: 5 } }], messages)).toEqual(["Pass 1 bay, about 5 m."]);
    expect(renderParts([{ kind: "STRAIGHT", value: { bays: 3, meters: 15 } }], messages)).toEqual(["Pass 3 bays, about 15 m."]);
  });

  it("does not say 0 bays when the run passes none", () => {
    expect(renderParts([{ kind: "STRAIGHT", value: { bays: 0, meters: 5 } }], messages)).toEqual(["Continue, about 5 m."]);
  });

  it("does not show 1970 when an exit has never been changed", () => {
    expect(renderParts([{ kind: "LAST_CHANGED", value: 0 }], messages)).toEqual(["Availability has not been changed since the plan was made."]);
  });
});

describe("escapeHtml (11.3 output escaping)", () => {
  it("escapes the five HTML-significant characters", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  });
});

describe("formatJst", () => {
  it("shows epoch milliseconds in Tokyo time", () => {
    expect(formatJst(Date.parse("2026-12-25T00:00:00Z"))).toBe("2026-12-25 09:00 JST");
  });
});
