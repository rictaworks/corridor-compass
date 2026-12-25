-- D1 schema for corridor-compass (requirements.md section 12).
-- Every table except session carries owner_session_id. All reads and writes
-- are scoped to the caller's session at the application layer.
-- All data is removed daily at 03:00 JST by the Cron Trigger (issue #6).

CREATE TABLE session (
  id TEXT PRIMARY KEY,
  csrf_token TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL
);

CREATE TABLE floor (
  id TEXT PRIMARY KEY,
  owner_session_id TEXT NOT NULL REFERENCES session (id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);
CREATE INDEX floor_owner ON floor (owner_session_id);

CREATE TABLE node (
  id TEXT PRIMARY KEY,
  owner_session_id TEXT NOT NULL REFERENCES session (id) ON DELETE CASCADE,
  floor_id TEXT NOT NULL REFERENCES floor (id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('bay', 'junction', 'elevator_hall', 'exit')),
  bay_name TEXT,
  x_m REAL NOT NULL,
  y_m REAL NOT NULL,
  sort_order INTEGER NOT NULL,
  CHECK ((kind = 'bay') = (bay_name IS NOT NULL))
);
CREATE INDEX node_owner ON node (owner_session_id);
CREATE INDEX node_floor ON node (floor_id);

CREATE TABLE edge (
  id TEXT PRIMARY KEY,
  owner_session_id TEXT NOT NULL REFERENCES session (id) ON DELETE CASCADE,
  floor_id TEXT NOT NULL REFERENCES floor (id) ON DELETE CASCADE,
  from_node_id TEXT NOT NULL REFERENCES node (id) ON DELETE CASCADE,
  to_node_id TEXT NOT NULL REFERENCES node (id) ON DELETE CASCADE,
  length_m REAL NOT NULL CHECK (length_m > 0),
  bearing_deg REAL NOT NULL CHECK (bearing_deg >= 0 AND bearing_deg < 360),
  bays_crossed INTEGER NOT NULL CHECK (bays_crossed >= 0),
  CHECK (from_node_id <> to_node_id)
);
CREATE INDEX edge_owner ON edge (owner_session_id);
CREATE INDEX edge_floor ON edge (floor_id);

CREATE TABLE room (
  id TEXT PRIMARY KEY,
  owner_session_id TEXT NOT NULL REFERENCES session (id) ON DELETE CASCADE,
  node_id TEXT NOT NULL REFERENCES node (id) ON DELETE CASCADE,
  room_number TEXT NOT NULL,
  side TEXT NOT NULL CHECK (side IN ('left', 'right')),
  sort_order INTEGER NOT NULL,
  UNIQUE (owner_session_id, room_number)
);
CREATE INDEX room_owner ON room (owner_session_id);
CREATE INDEX room_node ON room (node_id);

CREATE TABLE landmark (
  id TEXT PRIMARY KEY,
  owner_session_id TEXT NOT NULL REFERENCES session (id) ON DELETE CASCADE,
  node_id TEXT NOT NULL REFERENCES node (id) ON DELETE CASCADE,
  name TEXT NOT NULL
);
CREATE INDEX landmark_owner ON landmark (owner_session_id);

CREATE TABLE marker (
  id TEXT PRIMARY KEY,
  owner_session_id TEXT NOT NULL REFERENCES session (id) ON DELETE CASCADE,
  node_id TEXT NOT NULL REFERENCES node (id) ON DELETE CASCADE,
  facing_deg REAL NOT NULL CHECK (facing_deg >= 0 AND facing_deg < 360),
  retired INTEGER NOT NULL DEFAULT 0 CHECK (retired IN (0, 1)),
  created_at INTEGER NOT NULL
);
CREATE INDEX marker_owner ON marker (owner_session_id);

CREATE TABLE exit_status (
  node_id TEXT PRIMARY KEY REFERENCES node (id) ON DELETE CASCADE,
  owner_session_id TEXT NOT NULL REFERENCES session (id) ON DELETE CASCADE,
  available INTEGER NOT NULL CHECK (available IN (0, 1)),
  changed_at INTEGER NOT NULL
);
CREATE INDEX exit_status_owner ON exit_status (owner_session_id);

CREATE TABLE inspection (
  id TEXT PRIMARY KEY,
  owner_session_id TEXT NOT NULL REFERENCES session (id) ON DELETE CASCADE,
  node_id TEXT NOT NULL REFERENCES node (id) ON DELETE CASCADE,
  lighting TEXT NOT NULL CHECK (lighting IN ('normal', 'dimmed')),
  visibility TEXT NOT NULL CHECK (visibility IN ('visible', 'partial', 'not_visible')),
  inspected_at INTEGER NOT NULL
);
CREATE INDEX inspection_owner ON inspection (owner_session_id);
CREATE INDEX inspection_node ON inspection (node_id);
