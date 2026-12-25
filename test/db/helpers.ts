import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

// Opens an in-memory SQLite database with the D1 migration applied.
// D1 is SQLite, so the same DDL is exercised here. Foreign keys are enforced.
export function openMigratedDatabase(): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON;");
  const sql = readFileSync(join(process.cwd(), "migrations", "0001_init.sql"), "utf8");
  db.exec(sql);
  return db;
}
