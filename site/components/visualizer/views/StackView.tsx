// Draws one stack view (schema v2): bottom on the left, top on the right.
// Rows of the player's .vz-grid.
import type { StackView as StackViewData } from "@/visualizer/schema.ts";
import { vars } from "./vars.ts";
import { cx } from "@/lib/cx";
import styles from "../visualizer.module.css";

interface Props {
  view: StackViewData;
  /** The same view on the step the reader just left, so popped items can animate out. */
  before?: StackViewData;
}

export function StackView({ view, before }: Props) {
  const leaving = (before?.items ?? [])
    .map((item, at) => ({ item, at }))
    .filter(({ item }) => !view.items.some((s) => s.id === item.id));
  return (
    <>
      <div className={styles.stackLabel}>{view.label ?? "Stack"} · top on the right</div>
      <div className={styles.stack}>
        {view.items.map((item, at) => (
          <div key={item.id} className={cx(styles.item, String(item.v).length > 3 && styles.long)} style={vars({ "--at": at })}>
            <span>{item.v}</span>
          </div>
        ))}
        {leaving.map(({ item, at }) => (
          <div key={item.id} className={cx(styles.item, styles.itemOut, String(item.v).length > 3 && styles.long)} style={vars({ "--at": at })}>
            <span>{item.v}</span>
          </div>
        ))}
      </div>
    </>
  );
}
