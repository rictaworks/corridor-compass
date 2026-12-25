import type { DatabaseSync, SQLInputValue } from "node:sqlite";
import type { D1Database } from "@cloudflare/workers-types";
import { openMigratedDatabase } from "../db/helpers";

// A small stand-in for Cloudflare D1 for tests: the same prepare / bind / run / first / all
// calls the Worker uses, backed by in-memory SQLite with the real migration applied.

export interface TestDatabase {
  readonly sqlite: DatabaseSync;
  readonly d1: D1Database;
}

export function createTestDatabase(): TestDatabase {
  const sqlite = openMigratedDatabase();
  return { sqlite, d1: fakeD1(sqlite) };
}

function fakeD1(sqlite: DatabaseSync): D1Database {
  const prepare = (sql: string, values: SQLInputValue[]) => ({
    bind: (...args: SQLInputValue[]) => prepare(sql, args),
    run: async () => {
      sqlite.prepare(sql).run(...values);
      return { success: true, meta: {} };
    },
    first: async <T>() => (sqlite.prepare(sql).get(...values) ?? null) as T | null,
    all: async <T>() => ({ results: sqlite.prepare(sql).all(...values) as T[], success: true, meta: {} }),
  });
  return {
    prepare: (sql: string) => prepare(sql, []),
    batch: async (statements: Array<{ run: () => Promise<unknown> }>) => {
      // Run in order inside one SQLite transaction, as D1 batches do.
      sqlite.exec("BEGIN");
      try {
        const results = [];
        for (const statement of statements) results.push(await statement.run());
        sqlite.exec("COMMIT");
        return results;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  } as unknown as D1Database;
}
