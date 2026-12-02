// The pseudocode, coloured at build time, in a box that scrolls both ways; the running line glows.
import type { RefObject } from "react";
import { cx } from "@/lib/cx";
import { vars } from "./views/vars.ts";
import styles from "./visualizer.module.css";

export function PlayerCode({ uid, codeHtml, line, maxHeight, scrollRef }: {
  uid: string;
  codeHtml: string;
  line: number;
  maxHeight: number | null;
  scrollRef: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div className={styles.codeSlot} id={`${uid}-code`}>
      <div className={cx(styles.code, "pseudo-block")}>
        <div className="pseudo-head">{"Pseudocode  ·  any language"}</div>
        <div className={styles.codeScroll} ref={scrollRef} style={maxHeight === null ? undefined : { maxHeight }}>
          <div className={styles.codeBody} style={vars({ "--line": line })}>
            <div className={styles.codeMark} />
            <div dangerouslySetInnerHTML={{ __html: codeHtml }} />
          </div>
        </div>
      </div>
    </div>
  );
}
