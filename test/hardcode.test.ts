import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// User-facing text must live in src/i18n/. This test flags sentence-like
// string literals (two or more words) anywhere else under src/.
// It is a heuristic: it catches inline prose, not every possible literal.

const SRC_ROOT = join(process.cwd(), "src");
const I18N_DIR = join(SRC_ROOT, "i18n");
const SENTENCE_LITERAL = /(["'`])([^"'`\n]*[A-Za-z]+\s+[A-Za-z]+[^"'`\n]*)\1/g;

function listSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (path === I18N_DIR) continue;
      out.push(...listSourceFiles(path));
    } else if (/\.(ts|js|tsx|jsx|html)$/.test(name)) {
      out.push(path);
    }
  }
  return out;
}

describe("hardcoded user-facing strings", () => {
  it("keeps sentence-like string literals out of src/ (outside src/i18n)", () => {
    const offenders: string[] = [];
    for (const file of listSourceFiles(SRC_ROOT)) {
      const lines = readFileSync(file, "utf8").split("\n");
      lines.forEach((line, index) => {
        if (line.trim().startsWith("//")) return;
        for (const match of line.matchAll(SENTENCE_LITERAL)) {
          offenders.push(`${relative(process.cwd(), file)}:${index + 1}: ${match[2]}`);
        }
      });
    }
    expect(offenders).toEqual([]);
  });
});
