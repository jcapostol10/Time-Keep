import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/**
 * The words on screen follow a few rules (docs/UI.md, "Words"): no
 * exclamation marks, no bare "Submit", "Save" or "Save changes" on a button
 * (a button says what it does), no "Please", and nothing reported as done
 * "successfully". This reads the source for what a person could be shown:
 * string literals and JSX text. It cannot judge tone, only catch these.
 */

const SRC = path.resolve(__dirname);

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return name === "node_modules" ? [] : sources(full);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : [];
  });
}

/** A line that is only comment text says nothing on screen. */
const isComment = (line: string) => /^\s*(\/\/|\*|\/\*|\{\/\*)/.test(line);

interface Rule {
  name: string;
  /** Matches a line that breaks the rule. */
  pattern: RegExp;
}

export const RULES: Rule[] = [
  {
    name: "an exclamation mark in words on screen",
    // A word, then "!" closing a string or JSX text: not `!=`, `!x` or a non-null `x!`.
    pattern: /[A-Za-z]{2,}!(?=["`<]|\s*$)(?<=(?:"|`|>)[^"`<>]*)/,
  },
  {
    name: 'a button that only says "Submit", "Save" or "Save changes"',
    // On a line of its own, between tags, or as a string (a ternary, a prop's default).
    pattern:
      /^\s*(Submit|Save|Save changes)\s*$|>\s*(Submit|Save|Save changes)\s*<\/Button>|["'`](Submit|Save|Save changes|Apply|Create)["'`]/,
  },
  { name: '"Please"', pattern: /["`>][^"`<]*\bPlease\b|^\s+Please\b/ },
  { name: '"successfully"', pattern: /["`>][^"`<]*\b[Ss]uccessfully\b/ },
];

function breaches(rule: Rule): string[] {
  return sources(SRC).flatMap((file) =>
    readFileSync(file, "utf8")
      .split("\n")
      .map((line, i) => ({ line, at: i + 1 }))
      .filter(({ line }) => !isComment(line) && rule.pattern.test(line))
      .map(({ at }) => `${path.relative(SRC, file).replaceAll("\\", "/")}:${at}`),
  );
}

describe("words on screen", () => {
  it("recognises a breach when it sees one", () => {
    const [exclaim, bare, please, successfully] = RULES;
    expect(exclaim!.pattern.test('toast.success("Welcome aboard!");')).toBe(true);
    expect(exclaim!.pattern.test("  <p>All done!</p>")).toBe(true);
    expect(exclaim!.pattern.test("  if (!value) return list[0]!;")).toBe(false);
    expect(exclaim!.pattern.test("  const first = rows[0]!")).toBe(false);
    expect(bare!.pattern.test("          Save changes")).toBe(true);
    expect(bare!.pattern.test("  <Button>Submit</Button>")).toBe(true);
    expect(bare!.pattern.test('  {mode.kind === "create" ? "Create" : "Save"}')).toBe(true);
    expect(bare!.pattern.test('  submit = "Save",')).toBe(true);
    expect(bare!.pattern.test("          Save profile")).toBe(false);
    expect(bare!.pattern.test("          Submit for approval")).toBe(false);
    expect(please!.pattern.test('return fail("Please fix the highlighted fields.");')).toBe(true);
    expect(please!.pattern.test("please_restart_the_process: {")).toBe(false);
    expect(successfully!.pattern.test('"Saved successfully"')).toBe(true);
  });

  for (const rule of RULES) {
    it(`has no ${rule.name}`, () => {
      expect(breaches(rule)).toEqual([]);
    });
  }
});
