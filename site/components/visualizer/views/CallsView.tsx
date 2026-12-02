// Draws a call stack (schema v2, kind "calls"). Loaded in its own chunk, only by
// recursive patterns. It stands in the canvas beside the picture: a column of calls,
// newest on top. Where that has no room (phones) it is one row of chips, oldest on the
// left. Both are the same elements, placed by CSS (.calls in visualizer.module.css).
import type { CallFrame, CallsView as CallsViewData, Var } from "@/visualizer/schema.ts";
import { vars } from "./vars.ts";
import { cx } from "@/lib/cx";
import styles from "../visualizer.module.css";

interface Props {
  view: CallsViewData;
  /** The same view on the step the reader just left, so calls that returned can animate out. */
  before?: CallsViewData;
  /** The deepest the stack ever gets in this trace: its room is fixed, so stepping never moves anything. */
  deep: number;
  /** The longest short name in the trace, which sets the text size of the chips. */
  len: number;
  /** The longest full name in the trace, which sets the text size of the column. */
  full: number;
  /** The step's variables: phones show them here, on the label's line. */
  values?: Var[];
}

export default function CallsView({ view, before, deep, len, full, values }: Props) {
  const { frames } = view;
  const leaving = (before?.frames ?? [])
    .map((f, at) => ({ f, at }))
    .filter(({ f }) => !frames.some((x) => x.id === f.id));
  const frame = (f: CallFrame, at: number, out: boolean) => {
    const top = !out && at === frames.length - 1;
    return (
      <div key={f.id} className={cx(styles.call, top && styles.callTop, out && styles.callOut)} style={vars({ "--at": at })}>
        <div>
          <b className={styles.callFull}>{f.call}</b>
          <b className={styles.callShort}>{f.short}</b>
          <span className={styles.callSub}>
            <span>{out ? "" : top ? "running" : f.note}</span>
            <span>{out ? "returned" : `${top ? "" : "waits · "}line ${f.line + 1}`}</span>
          </span>
        </div>
      </div>
    );
  };
  return (
    <div className={styles.calls} aria-hidden="true" style={vars({ "--deep": deep, "--len": len, "--full": full })}>
      <div className={styles.callsHead}>
        <span>{view.label ?? "Call stack"}</span>
        <span className={styles.callsCount}>{frames.length}</span>
        {values && values.length > 0 && (
          <span className={styles.callsVars}>
            {values.map((v) => (
              <span key={v.name}>
                {v.name} <b>{v.value === "" ? "–" : v.value}</b>
              </span>
            ))}
          </span>
        )}
      </div>
      <div className={styles.callsBody}>
        <p className={cx(styles.callsEmpty, !frames.length && styles.isOn)}>No call is open</p>
        {frames.map((f, at) => frame(f, at, false))}
        {leaving.map(({ f, at }) => frame(f, at, true))}
      </div>
    </div>
  );
}
