"use client";

// The step player. It knows nothing about any algorithm: it draws whatever
// steps a pattern in visualizer/patterns produces (schema in visualizer/schema.ts).
// Motion is CSS transforms only, driven by the difference between two steps.
// Layout: input on top, the canvas (picture and call stack) with its caption, the
// pseudocode beside it scrolling inside its own box, and a transport bar at the bottom,
// so one screen holds it all. Phones stack the same parts; CSS decides by the width of
// the box around the player (.vz-box in globals.css).
import { lazy, use, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { loadPattern } from "@/visualizer/loaders.ts";
import { callsOf, checkLimits, stackOf, traceOf, treeColumns, type Field, type Input, type MapEntry, type Pattern } from "@/visualizer/schema.ts";
import { ArrayView } from "./views/ArrayView.tsx";
import { StackView } from "./views/StackView.tsx";
import { vars } from "./views/vars.ts";

// Only patterns with a tree fetch this; the player's loading box covers the wait.
const TreeView = lazy(() => import("./views/TreeView.tsx"));
const MapView = lazy(() => import("./views/MoreViews.tsx").then((m) => ({ default: m.MapView })));
const BarsView = lazy(() => import("./views/MoreViews.tsx").then((m) => ({ default: m.BarsView })));
const GridView = lazy(() => import("./views/MoreViews.tsx").then((m) => ({ default: m.GridView })));
const ListView = lazy(() => import("./views/ListView.tsx"));
const CallsView = lazy(() => import("./views/CallsView.tsx"));

const SPEEDS = [0.5, 1, 2];
const STEP_MS = 1600;
const LINE_PX = 22; // one pseudocode line (see .vz-code pre.shiki)
const PHONE_PX = 720; // a narrower box gets the phone layout (see .vz in globals.css)
const CODE_MIN = 96; // four lines: the pseudocode box never gets smaller than this

type Texts = Record<string, string>;
type Problem = { field?: string; msg: string };
type Props = { patternId: string; codeHtml: string; locked?: boolean };

const textsOf = (input: Input): Texts =>
  Object.fromEntries(Object.entries(input).map(([k, v]) => [k, Array.isArray(v) ? v.join(", ") : String(v)]));

/** What a box accepts, in words. */
function limitsOf(f: Field): string {
  const lo = f.minLen ?? 0;
  const many = lo === f.maxLen ? `${lo}` : `${lo} to ${f.maxLen}`;
  if (f.kind === "text") return `${many} letters`;
  return f.kind === "ints" ? `${many} numbers, each ${f.min} to ${f.max}` : `${f.min} to ${f.max}`;
}

/** The - and + beside a whole number (phones only, by CSS). */
function StepButton({ f, by, texts, set }: { f: Field; by: 1 | -1; texts: Texts; set: (t: Texts) => void }) {
  const now = Number(texts[f.name]);
  const next = Number.isInteger(now) ? Math.max(f.min, Math.min(f.max, now + by)) : f.min;
  return (
    <button type="button" className="vz-step" onClick={() => set({ ...texts, [f.name]: String(next) })} disabled={next === now} aria-label={`${f.label}: ${by > 0 ? "one more" : "one less"}`}>
      {by > 0 ? "+" : "−"}
    </button>
  );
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

function parseInput(p: Pattern, texts: Texts): Input | Problem {
  const input: Input = {};
  for (const f of p.fields) {
    const v = parseField(f, texts[f.name] ?? "");
    if (typeof v === "object" && !Array.isArray(v)) return v;
    input[f.name] = v;
    const bad = checkLimits([f], input);
    if (bad) return { field: f.name, msg: bad };
  }
  const bad = p.validate(input);
  return bad ? { msg: bad } : input;
}


// Each pattern is its own chunk, fetched the first time a player asks for it.
export default function VisualizerPlayer(props: Props) {
  return <Workbench {...props} p={use(loadPattern(props.patternId))} />;
}

function Workbench({ p, codeHtml, locked }: Props & { p: Pattern }) {
  const uid = useId();
  const codeRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const editRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const [texts, setTexts] = useState<Texts>(() => textsOf(p.example));
  const [input, setInput] = useState<Input>(p.example);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [pos, setPos] = useState({ i: 0, prev: 0 });
  const [wantPlay, setWantPlay] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [panel, setPanel] = useState<"code" | "input">("code"); // phones show one at a time
  const [run, setRun] = useState(0); // counts the inputs loaded

  const trace = useMemo(() => traceOf(p, input), [p, input]);
  const last = trace.steps.length - 1;
  // Every different narration line, the last step's at the end: they size the narration box.
  const says = useMemo(() => {
    const all = trace.steps.map((s) => s.say);
    return [...new Set(all.slice(0, -1)), all[all.length - 1]];
  }, [trace]);
  const step = trace.steps[Math.min(pos.i, last)];
  const before = trace.steps[Math.min(pos.prev, last)];
  const playing = wantPlay && pos.i < last;
  // What the stage needs room for is decided once per trace, so stepping never changes the layout.
  const shape = useMemo(() => {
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
  }, [trace]);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setPos((c) => (c.i >= last ? c : { i: c.i + 1, prev: c.i })), STEP_MS / speed);
    return () => clearInterval(t);
  }, [playing, speed, last]);

  // Phones stack the pseudocode under the picture. Its box gets the room left on the screen
  // (at least CODE_MIN, at most the stylesheet's 38svh), so the whole player fits one screen.
  // Everything else in the player keeps its height while stepping, so this settles at once:
  // the rest of the player does not depend on the box's own height.
  // Mobile browsers show and hide their address bar while scrolling, which changes
  // window.innerHeight and fires "resize". Sizing from that made the box grow and shrink as
  // the reader scrolled. So the screen height is the small viewport (100svh, the height with
  // the bar showing), which scrolling never changes, and resizes that keep the width are ignored.
  const [codeMax, setCodeMax] = useState<number | null>(null);
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;top:0;left:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none";
    document.body.appendChild(probe);
    const fit = () => {
      const box = codeRef.current;
      if (root.getBoundingClientRect().width >= PHONE_PX) return setCodeMax(null);
      if (!box || panel !== "code") return; // the box is hidden behind "Your input": keep its size
      const screenH = probe.getBoundingClientRect().height || window.innerHeight;
      const header = document.querySelector<HTMLElement>(".site-header-wrap");
      const stuck = header && getComputedStyle(header).position === "sticky" ? header.offsetHeight : 0;
      const at = root.getBoundingClientRect();
      const rest = at.height - box.getBoundingClientRect().height;
      // On a pattern's own page: fit the screen the reader arrives on, below the title. When even
      // the smallest box can't, and in posts, fit the whole screen once scrolled to.
      const top = root.closest(".vz-one") ? at.top + window.scrollY : Infinity;
      const room = screenH - rest - 10 - (screenH - rest - 10 - top >= CODE_MIN ? top : stuck);
      const next = Math.round(Math.max(CODE_MIN, Math.min(room, screenH * 0.4)));
      setCodeMax((c) => (c !== null && Math.abs(c - next) <= 1 ? c : next));
    };
    fit();
    const watch = new ResizeObserver(fit); // lazy views mount a moment later and change the rest
    watch.observe(root);
    let width = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth === width) return; // only the address bar moved: keep the size
      width = window.innerWidth;
      fit();
    };
    window.addEventListener("resize", onResize);
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", onResize);
      probe.remove();
    };
  }, [trace, panel]);

  // Phones: the form opens in place of the player. Bring its top on screen and put the cursor in
  // the first box; on the way back show the player again and return to the Edit button.
  useEffect(() => {
    const open = panel === "input";
    if (open === wasOpen.current) return;
    wasOpen.current = open;
    const box = rootRef.current?.closest(".vz-box");
    if (!box) return;
    const at = box.getBoundingClientRect();
    if (at.top < 0 || at.bottom > window.innerHeight) {
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      box.scrollIntoView({ block: "start", behavior: calm || open ? "auto" : "smooth" });
    }
    if (open) formRef.current?.querySelector("input")?.focus({ preventScroll: true });
    else editRef.current?.focus({ preventScroll: true });
  }, [panel]);

  // Long pseudocode scrolls inside its box; keep the running line in the middle of it.
  useEffect(() => {
    const el = codeRef.current;
    if (el && el.scrollHeight > el.clientHeight + 1) el.scrollTop = 8 + step.line * LINE_PX + LINE_PX / 2 - el.clientHeight / 2;
  }, [step.line]);

  const go = (to: number) => {
    setWantPlay(false);
    setPos((c) => {
      const i = Math.max(0, Math.min(last, to));
      return i === c.i ? c : { i, prev: c.i };
    });
  };
  const togglePlay = () => {
    if (playing) return setWantPlay(false);
    if (pos.i >= last) setPos({ i: 0, prev: 0 });
    setWantPlay(true);
  };
  const load = (next: Input) => {
    setInput(next);
    setTexts(textsOf(next));
    setProblem(null);
    setWantPlay(false);
    setPos({ i: 0, prev: 0 });
    setRun((r) => r + 1);
    setPanel("code");
  };
  const closeForm = () => {
    setTexts(textsOf(input)); // nothing was run: forget what was typed
    setProblem(null);
    setPanel("code");
  };
  const submit = () => {
    const r = parseInput(p, texts);
    if ("msg" in r && typeof r.msg === "string") return setProblem(r as Problem);
    load(r as Input);
    setWantPlay(true); // Run plays the reader's input from the first step
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === " " && tag === "BUTTON") return;
    if (e.key === " " || e.key === "k") togglePlay();
    else if (e.key === "ArrowRight") go(pos.i + 1);
    else if (e.key === "ArrowLeft") go(pos.i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(last);
    else return;
    e.preventDefault();
  };

  const done = pos.i >= last;
  const stack = callsOf(step);

  return (
    <div className="vz-box">
      <div
        className={stack ? "vz has-calls" : "vz"}
        ref={rootRef}
        role="group"
        aria-label={`${p.title} visualizer`}
        tabIndex={0}
        onKeyDown={onKey}
        data-panel={panel}
        style={vars({ "--n": shape.n, "--tall": shape.tall, "--val": shape.val, "--vz-dur": `${Math.round(Math.min(520, 520 / speed))}ms` })}
      >
        {/* Phones: the input in one line. Tapping it (or its pencil) opens the form in place of the player. */}
        <div className="vz-summary">
          {panel === "input" ? (
            <>
              <b className="vz-edit-title">Change the input</b>
              <button type="button" className="vz-btn" onClick={closeForm} aria-label="Close without changing">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </>
          ) : (
            <>
              <button type="button" className="vz-edit" ref={editRef} aria-expanded={false} aria-controls={`${uid}-input`} onClick={() => setPanel("input")} disabled={locked}>
                <span className="vz-edit-text">
                  <small>{p.fields.map((f) => f.label).join(" · ")}</small>
                  <b>{p.fields.map((f, k) => <span key={f.name} className={f.kind === "int" ? "is-int" : undefined}>{`${k > 0 ? " · " : ""}${textsOf(input)[f.name]}`}</span>)}</b>
                </span>
                {!locked && (
                  <span className="vz-edit-tag">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3" /></svg>
                    <span className="vz-visually-hidden">Edit</span>
                  </span>
                )}
              </button>
              {!locked && (
                <button type="button" className="vz-btn" onClick={() => load(p.random(Math.random))} aria-label="Random input">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3" /></svg>
                </button>
              )}
            </>
          )}
        </div>
        <p className="vz-goal">{p.problem}</p>

        <div
          className={problem ? "vz-inputs has-error" : "vz-inputs"}
          id={`${uid}-input`}
          ref={formRef}
          onKeyDown={(e) => {
            if (e.key === "Escape" && panel === "input") closeForm();
          }}
        >
          <p className="vz-hint">{p.problem}</p>
          {locked ? (
            <p className="vz-lock">This is a preview on the post&apos;s example. Running your own input is part of the full version.</p>
          ) : (
            <form
              className="vz-form"
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <div className="vz-fields">
                {p.fields.map((f) => {
                  const bad = problem && (!problem.field || problem.field === f.name);
                  return (
                    <div key={f.name} className={`vz-field vz-field-${f.kind}`}>
                      <label className="vz-field-name" htmlFor={`${uid}-${f.name}`}>{f.label}</label>
                      <small id={`${uid}-${f.name}-limits`}>{limitsOf(f)}</small>
                      <div className="vz-field-box">
                        {f.kind === "int" && <StepButton f={f} by={-1} texts={texts} set={setTexts} />}
                        <input
                          id={`${uid}-${f.name}`}
                          type="text"
                          inputMode={f.kind === "int" && f.min >= 0 ? "numeric" : "text"}
                          enterKeyHint="go"
                          autoComplete="off"
                          autoCapitalize={f.kind === "text" ? "characters" : "off"}
                          spellCheck={false}
                          maxLength={120}
                          value={texts[f.name] ?? ""}
                          onChange={(e) => setTexts({ ...texts, [f.name]: e.target.value })}
                          aria-invalid={bad ? true : undefined}
                          aria-describedby={`${uid}-${f.name}-limits${bad ? ` ${uid}-err` : ""}`}
                        />
                        {f.kind === "int" && <StepButton f={f} by={1} texts={texts} set={setTexts} />}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="vz-actions">
                <button type="submit" className="vz-btn vz-text-btn vz-go">Run</button>
                <button type="button" className="vz-btn vz-text-btn" onClick={() => load(p.random(Math.random))}>Random</button>
                <button type="button" className="vz-btn vz-text-btn" onClick={() => load(p.example)}>Reset</button>
              </div>
            </form>
          )}
          <p className="vz-error" id={`${uid}-err`} role="alert">
            {problem?.msg}
          </p>
        </div>

        <div className="vz-canvas">
          <div className="vz-stage" aria-hidden="true">
            {/* A new input is drawn fresh: nothing slides in from where it stood in the old one. */}
            <div className="vz-grid" key={run}>
              {step.views.map((v) =>
                v.kind === "array" ? (
                  <ArrayView key={v.id} view={v} top={shape.top[v.id] ?? []} hasWindow={shape.window.includes(v.id)} bottom={(shape.seen[v.id]?.length ?? 0) > (shape.top[v.id]?.length ?? 0)} />
                ) : v.kind === "tree" ? (
                  <TreeView key={v.id} view={v} />
                ) : v.kind === "map" ? (
                  <MapView key={v.id} view={v} all={shape.maps[v.id] ?? []} lens={shape.mapLen[v.id] ?? {}} />
                ) : v.kind === "bars" ? (
                  <BarsView key={v.id} view={v} />
                ) : v.kind === "grid" ? (
                  <GridView key={v.id} view={v} />
                ) : v.kind === "list" ? (
                  <ListView key={v.id} view={v} rows={shape.seen[v.id] ?? []} />
                ) : v.kind === "stack" ? (
                  <StackView key={v.id} view={v} before={pos.prev !== pos.i ? stackOf(before, v.id) : undefined} />
                ) : null,
              )}
            </div>
            {shape.vars.length > 0 && (
              <div className="vz-vars" style={vars({ "--k": shape.vars.length, "--fit": shape.vars.length === 3 ? 3 : Math.min(shape.vars.length, 2), "--per": Math.ceil(shape.vars.length / 2), "--len": Math.max(...shape.vars.map((name) => name.length + (shape.wide[name] ?? 1))) })}>
                {shape.vars.map((name) => {
                  const v = step.vars?.find((x) => x.name === name)?.value ?? "";
                  return (
                    <div key={name} className="vz-var">
                      <span>{name}</span>
                      <b style={{ minWidth: `${shape.wide[name]}ch` }}>{v === "" ? "–" : v}</b>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          {stack && (
            <CallsView key={`calls${run}`} view={stack} before={pos.prev !== pos.i ? callsOf(before) : undefined} deep={shape.calls} len={shape.callLen} full={shape.callFull} values={step.vars} />
          )}
        </div>

        <div className="vz-say">
          {says.map((s, k) => (
            <div key={k} className="vz-say-size" aria-hidden="true">
              <p>{s}</p>
              {k === says.length - 1 && <p className="vz-answer">{p.answerText(trace.answer)}</p>}
            </div>
          ))}
          <div>
            <p aria-live="polite" aria-atomic="true">
              <span className="vz-visually-hidden">{`Step ${pos.i + 1} of ${last + 1}. `}</span>
              {step.say}
              {done && <span className="vz-visually-hidden">{` Answer: ${p.answerText(trace.answer)}.`}</span>}
            </p>
            {done && (
              <p className="vz-answer vz-answer-on" aria-hidden="true">
                {p.answerText(trace.answer)}
              </p>
            )}
          </div>
        </div>

        <div className="vz-code-slot" id={`${uid}-code`}>
          <div className="vz-code pseudo-block">
            <div className="pseudo-head">{"Pseudocode  ·  any language"}</div>
            <div className="vz-code-scroll" ref={codeRef} style={codeMax === null ? undefined : { maxHeight: codeMax }}>
              <div className="vz-code-body" style={vars({ "--line": step.line })}>
                <div className="vz-code-mark" />
                <div dangerouslySetInnerHTML={{ __html: codeHtml }} />
              </div>
            </div>
          </div>
        </div>

        <div className="vz-controls">
          <input
            className="vz-scrub"
            type="range"
            min={0}
            max={last}
            step={1}
            value={pos.i}
            onChange={(e) => go(Number(e.target.value))}
            aria-label="Step"
            aria-valuetext={`Step ${pos.i + 1} of ${last + 1}`}
            style={vars({ "--p": `${last > 0 ? (pos.i / last) * 100 : 100}%` })}
          />
          <span className="vz-count" aria-hidden="true">
            {pos.i + 1} / {last + 1}
          </span>
          <div className="vz-buttons">
            <button type="button" className="vz-btn" onClick={() => go(0)} disabled={pos.i === 0} aria-label="Back to the start">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5v14M19 5l-9 7 9 7z" /></svg>
            </button>
            <button type="button" className="vz-btn" onClick={() => go(pos.i - 1)} disabled={pos.i === 0} aria-label="Step back">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-8 7 8 7z" /></svg>
            </button>
            <button type="button" className="vz-btn vz-play" onClick={togglePlay} aria-label={playing ? "Pause" : done ? "Play again" : "Play"} title="Space plays, ← → step, Home and End jump">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {playing ? <path d="M8 5v14M16 5v14" /> : <path d="M8 5l11 7-11 7z" />}
              </svg>
            </button>
            <button type="button" className="vz-btn" onClick={() => go(pos.i + 1)} disabled={done} aria-label="Step forward">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l8 7-8 7z" /></svg>
            </button>
          </div>
          <label className="vz-speed">
            <span className="vz-visually-hidden">Speed</span>
            <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
              {SPEEDS.map((s) => (
                <option key={s} value={s}>
                  {s}×
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </div>
  );
}
