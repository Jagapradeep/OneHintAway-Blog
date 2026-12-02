"use client";

// The step player. It knows nothing about any algorithm: it draws whatever
// steps a pattern in visualizer/patterns produces (schema in visualizer/schema.ts).
// Motion is CSS transforms only, driven by the difference between two steps.
// Layout: input on top, the canvas (picture and call stack) with its caption, the
// pseudocode beside it scrolling inside its own box, and a transport bar at the bottom,
// so one screen holds it all. Phones stack the same parts; CSS decides by the width of
// the box around the player (.box in visualizer.module.css).
import { use, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { loadPattern } from "@/visualizer/loaders.ts";
import { callsOf, traceOf, type Input, type Pattern } from "@/visualizer/schema.ts";
import { cx } from "@/lib/cx";
import { parseInput, textsOf, type Problem, type Texts } from "./input.ts";
import { PlayerCanvas } from "./PlayerCanvas";
import { PlayerCode } from "./PlayerCode";
import { InputForm, InputSummary } from "./PlayerInput";
import { PlayerTransport } from "./PlayerTransport";
import { shapeOf } from "./shape.ts";
import { vars } from "./views/vars.ts";
import styles from "./visualizer.module.css";

type Props = { patternId: string; codeHtml: string; locked?: boolean };

const STEP_MS = 1600;
const LINE_PX = 22; // one pseudocode line (see .code pre.shiki in visualizer.module.css)
const PHONE_PX = 720; // a narrower box gets the phone layout (the @container rules in visualizer.module.css)
const CODE_MIN = 96; // four lines: the pseudocode box never gets smaller than this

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
  const shape = useMemo(() => shapeOf(trace), [trace]);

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
      const header = document.querySelector<HTMLElement>("[data-site-header]");
      const stuck = header && getComputedStyle(header).position === "sticky" ? header.offsetHeight : 0;
      const at = root.getBoundingClientRect();
      const rest = at.height - box.getBoundingClientRect().height;
      // On a pattern's own page: fit the screen the reader arrives on, below the title. When even
      // the smallest box can't, and in posts, fit the whole screen once scrolled to.
      const top = root.closest('[data-page="pattern"]') ? at.top + window.scrollY : Infinity;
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
    const box = rootRef.current?.closest("[data-vz-box]");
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
    if (!r.ok) return setProblem(r.problem);
    load(r.input);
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
    <div className={styles.box} data-vz-box="">
      <div
        className={stack ? cx(styles.root, styles.hasCalls) : styles.root}
        ref={rootRef}
        role="group"
        aria-label={`${p.title} visualizer`}
        tabIndex={0}
        onKeyDown={onKey}
        data-panel={panel}
        style={vars({ "--n": shape.n, "--tall": shape.tall, "--val": shape.val, "--vz-dur": `${Math.round(Math.min(520, 520 / speed))}ms` })}
      >
        <InputSummary p={p} uid={uid} locked={locked} load={load} input={input} editing={panel === "input"} open={() => setPanel("input")} close={closeForm} editRef={editRef} />
        <p className={styles.goal}>{p.problem}</p>

        <InputForm p={p} uid={uid} locked={locked} load={load} texts={texts} setTexts={setTexts} problem={problem} editing={panel === "input"} close={closeForm} submit={submit} formRef={formRef} />

        <PlayerCanvas step={step} before={before} moved={pos.prev !== pos.i} shape={shape} run={run} stack={stack} />

        <div className={styles.say}>
          {says.map((s, k) => (
            <div key={k} className={styles.saySize} aria-hidden="true">
              <p>{s}</p>
              {k === says.length - 1 && <p className={styles.answer}>{p.answerText(trace.answer)}</p>}
            </div>
          ))}
          <div>
            <p aria-live="polite" aria-atomic="true">
              <span className={styles.visuallyHidden}>{`Step ${pos.i + 1} of ${last + 1}. `}</span>
              {step.say}
              {done && <span className={styles.visuallyHidden}>{` Answer: ${p.answerText(trace.answer)}.`}</span>}
            </p>
            {done && (
              <p className={cx(styles.answer, styles.answerOn)} aria-hidden="true">
                {p.answerText(trace.answer)}
              </p>
            )}
          </div>
        </div>

        <PlayerCode uid={uid} codeHtml={codeHtml} line={step.line} maxHeight={codeMax} scrollRef={codeRef} />

        <PlayerTransport at={pos.i} last={last} playing={playing} speed={speed} go={go} togglePlay={togglePlay} setSpeed={setSpeed} />
      </div>
    </div>
  );
}
