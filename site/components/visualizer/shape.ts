// What the stage needs room for, decided once per trace, so stepping never changes the layout:
// the widest row, the tallest grid, the longest value, which pointers go above or below, every
// map entry the trace ever holds, the deepest call stack.
import { treeColumns, type MapEntry, type Trace } from "@/visualizer/schema.ts";

export type Shape = ReturnType<typeof shapeOf>;

export function shapeOf(trace: Trace) {
  const wide: Record<string, number> = {}; // the longest value of each variable, so its chip never changes size
  const seen: Record<string, string[]> = {}; // pointer ids per view, in the order they first appear
  const labelled: string[] = []; // array views with a label above them
  const window: string[] = []; // array views that show a window on some step
  const maps: Record<string, MapEntry[]> = {}; // every entry a map view ever holds
  const mapLen: Record<string, Record<string, number>> = {}; // and the most letters each of them has
  let val = 1; // the letters of the longest value in a cell
  let tall = 1; // the rows of a grid, and one more for a row of cells with it: they limit how big a cell can be
  let n = 0; // the widest row of cells
  let deep = 0; // the tallest stack
  let calls = 0; // the most calls open at once
  let callLen = 1; // the longest short name of a call
  let callFull = 1; // and the longest full one
  for (const s of trace.steps) {
    for (const v of s.vars ?? []) wide[v.name] = Math.max(wide[v.name] ?? 1, String(v.value).length);
    for (const v of s.views) {
      if (v.kind === "map") {
        const all = (maps[v.id] ??= []);
        for (const e of v.entries) {
          if (!all.some((x) => x.id === e.id)) all.push(e);
          const lens = (mapLen[v.id] ??= {});
          lens[e.id] = Math.max(lens[e.id] ?? 1, String(e.k).length + String(e.v).length);
        }
      } else if (v.kind === "calls") {
        calls = Math.max(calls, v.frames.length);
        callLen = Math.max(callLen, ...v.frames.map((f) => f.short.length));
        callFull = Math.max(callFull, ...v.frames.map((f) => f.call.length));
      } else if (v.kind === "stack") deep = Math.max(deep, v.items.length);
      else if (v.kind === "grid") {
        n = Math.max(n, ...v.rows.map((r) => r.length));
        tall = Math.max(tall, v.rows.length + (s.views.some((x) => x.kind === "array") ? 1 : 0));
        for (const c of v.rows.flat()) val = Math.max(val, String(c.v).length);
      }
      else if (v.kind === "tree") n = Math.max(n, treeColumns(v));
      else if (v.kind === "list") {
        n = Math.max(n, v.nodes.length + 1); // one more column for "none"
        const ids = (seen[v.id] ??= []);
        for (const q of v.pointers) if (!ids.includes(q.id)) ids.push(q.id);
      }
      else if (v.kind === "array" || v.kind === "bars") {
        n = Math.max(n, v.kind === "array" ? v.cells.length : v.bars.length);
        if (v.kind === "array") {
          n = Math.max(n, v.cols ?? 0);
          if (v.label && !labelled.includes(v.id)) labelled.push(v.id);
          for (const c of v.cells) val = Math.max(val, String(c.v).length);
        }
        const ids = (seen[v.id] ??= []);
        for (const q of v.pointers) if (!ids.includes(q.id)) ids.push(q.id);
        if (v.kind === "array" && v.window && !window.includes(v.id)) window.push(v.id);
      }
    }
  }
  // Pointers alternate below and above the cells and keep their side. A lone one goes above, so the room
  // kept for it is no hole in the picture while it has no place yet (under a label, that room is better below).
  const top: Record<string, string[]> = {};
  for (const id of Object.keys(seen)) top[id] = seen[id].filter((_, k) => k % 2 === 1 || (seen[id].length === 1 && !labelled.includes(id)));
  return { top, seen, wide, window, maps, mapLen, tall, val, calls, callLen, callFull, n: Math.max(1, n || deep), vars: trace.steps[0].vars?.map((v) => v.name) ?? [] };
}
