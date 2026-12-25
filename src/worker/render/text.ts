import type { ErrorCode } from "../../core/errors";
import type { InstructionPart } from "../../core/instructions";
import { message, type Messages } from "../i18n";
import { formatJst } from "./html";

// Turns Domain Core instruction parts and error codes into display lines. Adapter only.

export function renderParts(parts: readonly InstructionPart[], dict: Messages): string[] {
  return parts.map((part) => {
    switch (part.kind) {
      case "FIRST_STEP":
        return message(dict, "part.FIRST_STEP", { direction: message(dict, `direction.${part.value}`) });
      case "STRAIGHT":
        return straightLine(part.value.bays, part.value.meters, dict);
      case "TURN":
        return message(dict, "part.TURN", { direction: message(dict, `direction.${part.value}`) });
      case "LANDMARK":
        return message(dict, "part.LANDMARK", { name: part.value });
      case "ROOM":
        return message(dict, "part.ROOM", { side: message(dict, `side.${part.value.side}`), bayName: part.value.bayName });
      case "SAME_BAY":
        return message(dict, "part.SAME_BAY", { side: message(dict, `side.${part.value.side}`) });
      case "FLOOR_CHANGE":
        return message(dict, "part.FLOOR_CHANGE", { floor: part.value });
      case "EXIT":
        return message(dict, "part.EXIT");
      case "LAST_CHANGED":
        // 0 means the exit has never been changed since the plan was made (see the template).
        return part.value === 0
          ? message(dict, "part.LAST_CHANGED.never")
          : message(dict, "part.LAST_CHANGED", { time: formatJst(part.value) });
      case "ELEVATOR_HALL":
        return message(dict, "part.ELEVATOR_HALL");
    }
  });
}

function straightLine(bays: number, meters: number, dict: Messages): string {
  const m = String(meters);
  if (bays === 0) return message(dict, "part.STRAIGHT.none", { meters: m });
  if (bays === 1) return message(dict, "part.STRAIGHT.one", { meters: m });
  return message(dict, "part.STRAIGHT.many", { bays: String(bays), meters: m });
}

export function renderError(code: ErrorCode | "FLOOR_UNAVAILABLE" | string, dict: Messages): string {
  return message(dict, `error.${code}`);
}
