// Joins class names, skipping the empty ones: cx(styles.cell, done && styles.done, "prose").
export function cx(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(" ");
}
