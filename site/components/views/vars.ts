import type { CSSProperties } from "react";

/** CSS custom properties as an inline style. */
export const vars = (o: Record<string, string | number>) => o as CSSProperties;

/** The class that moves a pointer's name away from one standing on the next cell (globals.css). */
export const apart = (ptr: { at: number }, all: { at: number }[]): string =>
  all.some((q) => q.at === ptr.at + 1) ? " vz-ptr-l" : all.some((q) => q.at === ptr.at - 1) ? " vz-ptr-r" : "";
