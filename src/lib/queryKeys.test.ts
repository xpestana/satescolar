import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * React Query keeps one cache entry per key. If two screens load the same key with different
 * columns, filters or transformations, the second screen shows the first one's data until it is
 * stale (DEFAULT_STALE_TIME in queryClient.ts): a form can open half empty or a settings page can
 * hide inactive items. This test reads every useQuery in src/ and fails when two of them share a
 * key shape but load different data. Fix it by adding a last literal element to one of the keys
 * (e.g. ["family", id, "names"]): invalidating ["family", id] still refreshes both.
 *
 * Keys are compared by shape: string/number literals as written, anything else as "?". Keys built
 * in a variable or a factory are not followed; keep those unique by name.
 */

const SRC = join(process.cwd(), "src");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

/** Index just past the bracket that closes the one at `open`, skipping strings and comments. */
function closing(text: string, open: number): number {
  const pairs: Record<string, string> = { "(": ")", "[": "]", "{": "}" };
  const stack: string[] = [];
  for (let i = open; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'" || c === "`") {
      for (i++; i < text.length && text[i] !== c; i++) if (text[i] === "\\") i++;
      continue;
    }
    if (c === "/" && text[i + 1] === "/") {
      i = text.indexOf("\n", i);
      if (i < 0) return text.length;
      continue;
    }
    if (c === "/" && text[i + 1] === "*") {
      i = text.indexOf("*/", i) + 1;
      continue;
    }
    if (pairs[c]) stack.push(pairs[c]);
    else if (c === stack[stack.length - 1]) {
      stack.pop();
      if (stack.length === 0) return i + 1;
    }
  }
  return text.length;
}

/** Top-level elements of an array literal's inner text. */
function elements(inner: string): string[] {
  const out: string[] = [];
  let start = 0;
  for (let i = 0; i < inner.length; i++) {
    const c = inner[i];
    if ("([{".includes(c)) {
      i = closing(inner, i) - 1;
    } else if (c === '"' || c === "'" || c === "`") {
      for (i++; i < inner.length && inner[i] !== c; i++) if (inner[i] === "\\") i++;
    } else if (c === ",") {
      out.push(inner.slice(start, i));
      start = i + 1;
    }
  }
  out.push(inner.slice(start));
  return out.map((e) => e.trim()).filter(Boolean);
}

function keyShape(keyText: string): string | null {
  if (!keyText.startsWith("[")) return null;
  const parts = elements(keyText.slice(1, -1).replace(/\]\s*as const$/, ""));
  if (!/^["'][^"']+["']$/.test(parts[0] ?? "")) return null;
  return parts.map((p) => (/^(["'])[^"'`]*\1$|^\d+$/.test(p) ? p.replace(/'/g, '"') : "?")).join(", ");
}

/** What the query loads: tables, columns, filters, ordering, single row and the returned value. */
function querySignature(fn: string): string {
  const code = fn.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ");
  const parts: string[] = [];
  for (const m of code.matchAll(/\.(from|rpc|select|eq|neq|in|is|order|limit|gte|lte|gt|lt|or|not|filter|range|ilike|like|contains|single|maybeSingle|match)\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)) {
    // Keep column names and literal values; variables become "?" (schoolId vs school.id).
    const strings: string[] = [];
    const args = m[2]
      .replace(/`[^`]*`|"[^"]*"|'[^']*'/g, (str) => {
        strings.push(str.replace(/\$\{[^}]*\}/g, "?").replace(/\s+/g, " ").replace(/'/g, '"'));
        return `§${strings.length - 1}§`;
      })
      .replace(/\s+as\s+[\w<>[\]|. ]+/g, "")
      .replace(/(^|[,(\s])(?!true\b|false\b|null\b|\d)[A-Za-z_$][\w$.!?]*(?:\([^)]*\))?(?=\s*(?:,|$|\)))/g, "$1?")
      .replace(/§(\d+)§/g, (_, i) => strings[Number(i)]);
    parts.push(`${m[1]}(${args.trim()})`);
  }
  for (const m of code.matchAll(/return ([^;]*?)(?:;|\}\s*,?\s*$)/g)) {
    const value = m[1]
      .replace(/\s*(\|\||\?\?)\s*(\[\]|null|undefined|\{\})/g, "")
      .replace(/[()]/g, "")
      // Type assertions do not change the data (and a type literal may hold ";").
      .replace(/\s+as\s+.*$/, "")
      .trim();
    if (value && value !== "data" && value !== "null" && value !== "[]") parts.push(`return ${value}`);
  }
  return parts.join(" ");
}

interface QueryDef {
  file: string;
  line: number;
  shape: string;
  signature: string;
}

function findQueries(): QueryDef[] {
  const defs: QueryDef[] = [];
  for (const path of sourceFiles(SRC)) {
    const text = readFileSync(path, "utf8");
    for (const m of text.matchAll(/\buse(?:Suspense|Infinite)?Query\s*(?:<[^(]*?>)?\s*\(/g)) {
      const callEnd = closing(text, m.index! + m[0].length - 1);
      const call = text.slice(m.index!, callEnd);
      const keyAt = call.search(/queryKey\s*:\s*\[/);
      const fnAt = call.search(/queryFn\s*:/);
      if (keyAt < 0 || fnAt < 0) continue;
      const open = call.indexOf("[", keyAt);
      const shape = keyShape(call.slice(open, closing(call, open)));
      if (!shape) continue;
      defs.push({
        file: relative(SRC, path).replace(/\\/g, "/"),
        line: text.slice(0, m.index).split("\n").length,
        shape,
        signature: querySignature(call.slice(fnAt)),
      });
    }
  }
  return defs;
}

describe("React Query keys", () => {
  const defs = findQueries();

  it("finds the app's queries", () => {
    expect(defs.length).toBeGreaterThan(300);
  });

  it("never share a key between queries that load different data", () => {
    // Two keys can hold the same cache entry when they have the same length and every element is
    // equal or a variable on either side (a variable formType can be "student").
    const elementsOf = (shape: string) => shape.split(", ");
    const overlap = (x: string, y: string) => {
      const a = elementsOf(x);
      const b = elementsOf(y);
      return a.length === b.length && a.every((e, i) => e === b[i] || e === "?" || b[i] === "?");
    };
    const groups = new Map<string, Set<QueryDef>>();
    for (const [i, x] of defs.entries()) {
      for (const y of defs.slice(i + 1)) {
        if (!overlap(x.shape, y.shape)) continue;
        // Where one key has a variable and the other a literal, a filter on that literal is the same
        // query (FormFieldsEditor's formType vs AddStudent's "student").
        const loose = x.shape !== y.shape;
        const norm = (sig: string) => {
          const plain = sig.replace(/, \{ ascending: true \}/g, "");
          return loose ? plain.replace(/(eq\("[^"]+", )"[^"]*"\)/g, "$1?)") : plain;
        };
        if (norm(x.signature) === norm(y.signature)) continue;
        const name = `[${elementsOf(x.shape)[0]}]`;
        const group = groups.get(name) ?? new Set<QueryDef>();
        group.add(x).add(y);
        groups.set(name, group);
      }
    }
    const conflicts = [...groups.entries()].map(([name, group]) =>
      [name, ...[...group].map((d) => `  ${d.file}:${d.line}  [${d.shape}]  ${d.signature}`)].join("\n"),
    );
    expect(conflicts, conflicts.join("\n\n")).toEqual([]);
  });
});
