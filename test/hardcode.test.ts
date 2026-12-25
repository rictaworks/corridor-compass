import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// User-facing text must live in src/i18n/. This test parses each TypeScript file in src/
// and flags string literals that look like sentences (two or more words), outside src/i18n.
// Parsing (rather than matching raw text) means quotes in code are not mistaken for strings.

const SRC_ROOT = join(process.cwd(), "src");
const I18N_DIR = join(SRC_ROOT, "i18n");
const SENTENCE = /[A-Za-z]+\s+[A-Za-z]+/;
// Uppercase SQL statements are code, not user-facing text. The match is case-sensitive,
// so ordinary prose such as "Select a bay" is still flagged.
const SQL_STATEMENT = /^\s*(SELECT|INSERT|UPDATE|DELETE|CREATE|PRAGMA|BEGIN|COMMIT|ROLLBACK)\b/;

export function sentenceLiterals(fileName: string, text: string): Array<{ line: number; value: string }> {
  const source = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true);
  const found: Array<{ line: number; value: string }> = [];
  const visit = (node: ts.Node): void => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (SENTENCE.test(node.text) && !SQL_STATEMENT.test(node.text)) {
        const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
        found.push({ line, value: node.text });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

function listSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (path === I18N_DIR) continue;
      out.push(...listSourceFiles(path));
    } else if (/\.ts$/.test(name)) {
      out.push(path);
    }
  }
  return out;
}

describe("hardcoded user-facing strings", () => {
  it("detects a sentence literal (guard self-check)", () => {
    const sample = 'const message = "Room not found";\nconst code = "ROOM_NOT_FOUND";';
    expect(sentenceLiterals("sample.ts", sample).map((f) => f.value)).toEqual(["Room not found"]);
  });

  it("still flags prose that starts with a word like Select", () => {
    const sample = 'const label = "Select a bay";\nconst sql = "SELECT id FROM node";';
    expect(sentenceLiterals("sample.ts", sample).map((f) => f.value)).toEqual(["Select a bay"]);
  });

  it("keeps sentence-like string literals out of src/ (outside src/i18n)", () => {
    const offenders: string[] = [];
    for (const file of listSourceFiles(SRC_ROOT)) {
      const text = readFileSync(file, "utf8");
      for (const hit of sentenceLiterals(file, text)) {
        offenders.push(`${relative(process.cwd(), file)}:${hit.line}: ${hit.value}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
