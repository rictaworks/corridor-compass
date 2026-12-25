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
        return message(dict, "part.STRAIGHT", { bays: String(part.value.bays), meters: String(part.value.meters) });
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
        return message(dict, "part.LAST_CHANGED", { time: formatJst(part.value) });
      case "ELEVATOR_HALL":
        return message(dict, "part.ELEVATOR_HALL");
    }
  });
}

export function renderError(code: ErrorCode | "FLOOR_UNAVAILABLE" | string, dict: Messages): string {
  return message(dict, `error.${code}`);
}
