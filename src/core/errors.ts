// Error codes returned by Domain Core (instructions.md sections 6 and 7).
// Display text is never produced here; the UI maps codes to strings in src/i18n/.

export const ERROR_CODES = [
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
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];
