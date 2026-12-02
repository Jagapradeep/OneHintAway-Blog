// Draws one array view (schema v2): pointers above, the cells with an optional
// window frame, the index row, pointers below. Rows of the player's .vz-grid.
import type { ArrayView as ArrayViewData, Pointer } from "@/visualizer/schema.ts";
import { apart, vars } from "./vars.ts";
import { cx } from "@/lib/cx";
import styles from "../visualizer.module.css";
import { stateClass } from "./state";

interface Props {
  view: ArrayViewData;
  /** Ids of the pointers drawn above the cells; the rest go below. Fixed per trace. */
  top: string[];
  /** Whether any step of the trace has a window, so the frame can animate in and out. */
  hasWindow: boolean;
  /** Whether any step of the trace has a pointer below the cells. */
  bottom: boolean;
}

export function ArrayView({ view, top, hasWindow, bottom }: Props) {
  const win = view.window;
  const winLen = win ? win.hi - win.lo + 1 : 0;
  // Drawn in id order, whatever their positions: a cell that moves keeps its
  // element and its place in the DOM, so CSS can slide it to the new position.
  const cells = view.cells.map((c, at) => ({ c, at })).sort((a, b) => (a.c.id < b.c.id ? -1 : a.c.id > b.c.id ? 1 : 0));
  // Two pointers on one cell and one side share the place: the first says both names.
  const mates = (ptr: Pointer) => view.pointers.filter((q) => top.includes(q.id) === top.includes(ptr.id));
  const nameOf = (ptr: Pointer) => {
    const here = mates(ptr).filter((q) => q.at === ptr.at);
    return here[0].id === ptr.id ? here.map((q) => q.label).join(" ") : "";
  };
  // Two on neighbouring cells: where cells are narrow, their names move apart a little.
  const ptrClass = (ptr: Pointer) => cx(styles.ptr, apart(ptr, mates(ptr)));
  return (
    <>
      {view.label && <div className={styles.stackLabel}>{view.label}</div>}
      <div className={styles.row} style={vars({ "--m": view.cols ?? view.cells.length })}>
      {top.length > 0 && (
        <div className={cx(styles.ptrs, styles.ptrsTop)}>
          {view.pointers.map((ptr) =>
            top.includes(ptr.id) ? (
              <div key={ptr.id} className={ptrClass(ptr)} style={vars({ "--at": ptr.at })}>
                <span>{nameOf(ptr)}</span>
                <i />
              </div>
            ) : null,
          )}
        </div>
      )}
      <div className={styles.cells}>
        {hasWindow && (
          <div className={cx(styles.win, !(win && winLen > 0) && styles.winEmpty)} style={vars({ "--lo": win?.lo ?? 0, "--len": Math.max(winLen, 0) })} />
        )}
        {cells.map(({ c, at }) => (
          <div key={c.id} className={cx(styles.cell, stateClass(c.state))} style={vars({ "--at": at })}>
            <span>{c.v}</span>
          </div>
        ))}
      </div>
      {!view.hideIndex && (
        <div className={styles.idx}>
          {view.cells.map((_, i) => (
            <span key={i}>{i}</span>
          ))}
        </div>
      )}
      {bottom && <div className={cx(styles.ptrs, styles.ptrsBottom)}>
        {view.pointers.map((ptr) =>
          !top.includes(ptr.id) ? (
            <div key={ptr.id} className={ptrClass(ptr)} style={vars({ "--at": ptr.at })}>
              <i />
              <span>{nameOf(ptr)}</span>
            </div>
          ) : null,
        )}
      </div>}
      </div>
    </>
  );
}
