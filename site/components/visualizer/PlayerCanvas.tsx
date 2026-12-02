// The picture: every view of the step (arrays and stacks in this chunk, the rest lazily),
// the variables row, and the call stack beside it for recursions.
import { lazy } from "react";
import { callsOf, stackOf, type CallsView as Calls, type Step } from "@/visualizer/schema.ts";
import { ArrayView } from "./views/ArrayView.tsx";
import { StackView } from "./views/StackView.tsx";
import { vars } from "./views/vars.ts";
import type { Shape } from "./shape.ts";
import styles from "./visualizer.module.css";

// Only patterns with these views fetch them; the player's loading box covers the wait.
const TreeView = lazy(() => import("./views/TreeView.tsx"));
const MapView = lazy(() => import("./views/MoreViews.tsx").then((m) => ({ default: m.MapView })));
const BarsView = lazy(() => import("./views/MoreViews.tsx").then((m) => ({ default: m.BarsView })));
const GridView = lazy(() => import("./views/MoreViews.tsx").then((m) => ({ default: m.GridView })));
const ListView = lazy(() => import("./views/ListView.tsx"));
const CallsView = lazy(() => import("./views/CallsView.tsx"));

/**
 * @param run counts the inputs loaded: a new input is drawn fresh (the key), so nothing slides in from the old one
 * @param before the step before this one, when the reader moved (stack items and calls animate from it)
 */
export function PlayerCanvas({ step, before, moved, shape, run, stack }: {
  step: Step;
  before: Step;
  moved: boolean;
  shape: Shape;
  run: number;
  stack: Calls | undefined;
}) {
  return (
    <div className={styles.canvas}>
      <div className={styles.stage} aria-hidden="true">
        {/* A new input is drawn fresh: nothing slides in from where it stood in the old one. */}
        <div className={styles.grid} key={run}>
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
              <StackView key={v.id} view={v} before={moved ? stackOf(before, v.id) : undefined} />
            ) : null,
          )}
        </div>
        {shape.vars.length > 0 && (
          <div className={styles.vars} style={vars({ "--k": shape.vars.length, "--fit": shape.vars.length === 3 ? 3 : Math.min(shape.vars.length, 2), "--per": Math.ceil(shape.vars.length / 2), "--len": Math.max(...shape.vars.map((name) => name.length + (shape.wide[name] ?? 1))) })}>
            {shape.vars.map((name) => {
              const v = step.vars?.find((x) => x.name === name)?.value ?? "";
              return (
                <div key={name} className={styles.var}>
                  <span>{name}</span>
                  <b style={{ minWidth: `${shape.wide[name]}ch` }}>{v === "" ? "–" : v}</b>
                </div>
              );
            })}
          </div>
        )}
      </div>
      {stack && (
        <CallsView key={`calls${run}`} view={stack} before={moved ? callsOf(before) : undefined} deep={shape.calls} len={shape.callLen} full={shape.callFull} values={step.vars} />
      )}
    </div>
  );
}
