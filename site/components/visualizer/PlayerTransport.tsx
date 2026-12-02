// The transport bar, like a video player: scrub bar, step count, start / back / play / forward, speed.
import { cx } from "@/lib/cx";
import { vars } from "./views/vars.ts";
import styles from "./visualizer.module.css";

export const SPEEDS = [0.5, 1, 2];

export function PlayerTransport({ at, last, playing, speed, go, togglePlay, setSpeed }: {
  at: number;
  last: number;
  playing: boolean;
  speed: number;
  go: (i: number) => void;
  togglePlay: () => void;
  setSpeed: (s: number) => void;
}) {
  const done = at >= last;
  return (
    <div className={styles.controls}>
      <input
        className={styles.scrub}
        type="range"
        min={0}
        max={last}
        step={1}
        value={at}
        onChange={(e) => go(Number(e.target.value))}
        aria-label="Step"
        aria-valuetext={`Step ${at + 1} of ${last + 1}`}
        style={vars({ "--p": `${last > 0 ? (at / last) * 100 : 100}%` })}
      />
      <span className={styles.count} aria-hidden="true">
        {at + 1} / {last + 1}
      </span>
      <div className={styles.buttons}>
        <button type="button" className={styles.btn} onClick={() => go(0)} disabled={at === 0} aria-label="Back to the start">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5v14M19 5l-9 7 9 7z" /></svg>
        </button>
        <button type="button" className={styles.btn} onClick={() => go(at - 1)} disabled={at === 0} aria-label="Step back">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-8 7 8 7z" /></svg>
        </button>
        <button type="button" className={cx(styles.btn, styles.play)} onClick={togglePlay} aria-label={playing ? "Pause" : done ? "Play again" : "Play"} title="Space plays, ← → step, Home and End jump">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {playing ? <path d="M8 5v14M16 5v14" /> : <path d="M8 5l11 7-11 7z" />}
          </svg>
        </button>
        <button type="button" className={styles.btn} onClick={() => go(at + 1)} disabled={done} aria-label="Step forward">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l8 7-8 7z" /></svg>
        </button>
      </div>
      <label className={styles.speed}>
        <span className={styles.visuallyHidden}>Speed</span>
        <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
          {SPEEDS.map((s) => (
            <option key={s} value={s}>
              {s}×
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
