import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";
import styles from "./Hero.module.css";

// The big opening band (home page, 404): two columns on wide screens, one below 960 px,
// a dot grid and two soft glows behind it across the full width of the window.
export function Hero({ className, ...rest }: ComponentProps<"section">) {
  return <section className={cx(styles.hero, className)} {...rest} />;
}
