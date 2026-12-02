import type { CSSProperties } from "react";
import styles from "../visualizer.module.css";

/** CSS custom properties as an inline style. */
export const vars = (o: Record<string, string | number>) => o as CSSProperties;

/** The class that moves a pointer's name away from one standing on the next cell (visualizer.module.css). */
export const apart = (ptr: { at: number }, all: { at: number }[]): string | undefined =>
  all.some((q) => q.at === ptr.at + 1) ? styles.ptrL : all.some((q) => q.at === ptr.at - 1) ? styles.ptrR : undefined;
