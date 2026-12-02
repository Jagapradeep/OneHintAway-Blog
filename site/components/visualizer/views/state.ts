import styles from "../visualizer.module.css";

// The colour a cell, node or chip takes from its state in the step (schema.ts). "plain" has none.
const STATE: Record<string, string | undefined> = {
  gold: styles.gold,
  steel: styles.steel,
  dim: styles.dim,
  ghost: styles.ghost,
  dash: styles.dash,
};
export const stateClass = (state: string) => STATE[state];

/** Map chips (MoreViews MapView): gold or dim. */
export const ENTRY_CLASS: Record<string, string | undefined> = { gold: styles.eGold, dim: styles.eDim };

/** Bars (MoreViews BarsView): gold or dim. */
export const BAR_CLASS: Record<string, string | undefined> = { gold: styles.bGold, dim: styles.bDim };
