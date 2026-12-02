// The reader's input: the text in each box, and turning it into a pattern's Input (or a
// problem to show under the form). Pure functions, so the player only wires them up.
import { checkLimits, type Field, type Input, type Pattern } from "@/visualizer/schema.ts";

export type Texts = Record<string, string>;
export type Problem = { field?: string; msg: string };

export const textsOf = (input: Input): Texts =>
  Object.fromEntries(Object.entries(input).map(([k, v]) => [k, Array.isArray(v) ? v.join(", ") : String(v)]));

/** What a box accepts, in words. */
export function limitsOf(f: Field): string {
  const lo = f.minLen ?? 0;
  const many = lo === f.maxLen ? `${lo}` : `${lo} to ${f.maxLen}`;
  if (f.kind === "text") return `${many} letters`;
  return f.kind === "ints" ? `${many} numbers, each ${f.min} to ${f.max}` : `${f.min} to ${f.max}`;
}

function parseField(f: Field, text: string): number | number[] | string | Problem {
  if (f.kind === "text") return text.trim();
  const parts = text.split(/[\s,]+/).filter(Boolean);
  for (const t of parts) {
    if (!/^[-+]?\d{1,9}$/.test(t)) return { field: f.name, msg: `${f.label}: "${t.slice(0, 12)}" is not a whole number.` };
  }
  const nums = parts.map(Number);
  if (f.kind === "int") {
    if (nums.length !== 1) return { field: f.name, msg: `${f.label} needs exactly one number.` };
    return nums[0];
  }
  return nums;
}

/** What the reader typed, as an Input the pattern can run, or the problem to show under the form. */
export type Parsed = { ok: true; input: Input } | { ok: false; problem: Problem };

export function parseInput(p: Pattern, texts: Texts): Parsed {
  const input: Input = {};
  for (const f of p.fields) {
    const v = parseField(f, texts[f.name] ?? "");
    if (typeof v === "object" && !Array.isArray(v)) return { ok: false, problem: v };
    input[f.name] = v;
    const bad = checkLimits([f], input);
    if (bad) return { ok: false, problem: { field: f.name, msg: bad } };
  }
  const bad = p.validate(input);
  return bad ? { ok: false, problem: { msg: bad } } : { ok: true, input };
}
