// The input parts of the player: the one-line summary phones show (with the pencil and the
// shuffle button), and the form with one box per field, its limits and the error line.
import type { RefObject } from "react";
import type { Field, Input, Pattern } from "@/visualizer/schema.ts";
import { cx } from "@/lib/cx";
import { limitsOf, textsOf, type Problem, type Texts } from "./input.ts";
import styles from "./visualizer.module.css";

const FIELD_CLASS = { int: styles.fieldInt, ints: styles.fieldInts, text: styles.fieldText };

type Common = { p: Pattern; uid: string; locked?: boolean; load: (input: Input) => void };

/** Phones: the input in one line. Tapping it (or its pencil) opens the form in place of the player. */
export function InputSummary({ p, uid, locked, load, input, editing, open, close, editRef }: Common & {
  input: Input;
  editing: boolean;
  open: () => void;
  close: () => void;
  editRef: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <div className={styles.summary}>
      {editing ? (
        <>
          <b className={styles.editTitle}>Change the input</b>
          <button type="button" className={styles.btn} onClick={close} aria-label="Close without changing">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </>
      ) : (
        <>
          <button type="button" className={styles.edit} ref={editRef} aria-expanded={false} aria-controls={`${uid}-input`} onClick={open} disabled={locked}>
            <span className={styles.editText}>
              <small>{p.fields.map((f) => f.label).join(" · ")}</small>
              <b>{p.fields.map((f, k) => <span key={f.name} className={f.kind === "int" ? styles.isInt : undefined}>{`${k > 0 ? " · " : ""}${textsOf(input)[f.name]}`}</span>)}</b>
            </span>
            {!locked && (
              <span className={styles.editTag}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3" /></svg>
                <span className={styles.visuallyHidden}>Edit</span>
              </span>
            )}
          </button>
          {!locked && (
            <button type="button" className={styles.btn} onClick={() => load(p.random(Math.random))} aria-label="Random input">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3" /></svg>
            </button>
          )}
        </>
      )}
    </div>
  );
}

/** The form: one box per field with its limits, Run / Random / Reset, and the error line. */
export function InputForm({ p, uid, locked, load, texts, setTexts, problem, editing, close, submit, formRef }: Common & {
  texts: Texts;
  setTexts: (t: Texts) => void;
  problem: Problem | null;
  editing: boolean;
  close: () => void;
  submit: () => void;
  formRef: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div
      className={problem ? cx(styles.inputs, styles.hasError) : styles.inputs}
      id={`${uid}-input`}
      ref={formRef}
      onKeyDown={(e) => {
        if (e.key === "Escape" && editing) close();
      }}
    >
      <p className={styles.hint}>{p.problem}</p>
      {locked ? (
        <p className={styles.lock}>This is a preview on the post&apos;s example. Running your own input is part of the full version.</p>
      ) : (
        <form
          className={styles.form}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div className={styles.fields}>
            {p.fields.map((f) => {
              const bad = problem && (!problem.field || problem.field === f.name);
              return (
                <div key={f.name} className={cx(styles.field, FIELD_CLASS[f.kind])}>
                  <label className={styles.fieldName} htmlFor={`${uid}-${f.name}`}>{f.label}</label>
                  <small id={`${uid}-${f.name}-limits`}>{limitsOf(f)}</small>
                  <div className={styles.fieldBox}>
                    {f.kind === "int" && <StepButton f={f} by={-1} texts={texts} set={setTexts} />}
                    <input
                      id={`${uid}-${f.name}`}
                      type="text"
                      inputMode={f.kind === "int" && f.min >= 0 ? "numeric" : "text"}
                      enterKeyHint="go"
                      autoComplete="off"
                      autoCapitalize={f.kind === "text" ? "characters" : "off"}
                      spellCheck={false}
                      maxLength={120}
                      value={texts[f.name] ?? ""}
                      onChange={(e) => setTexts({ ...texts, [f.name]: e.target.value })}
                      aria-invalid={bad ? true : undefined}
                      aria-describedby={`${uid}-${f.name}-limits${bad ? ` ${uid}-err` : ""}`}
                    />
                    {f.kind === "int" && <StepButton f={f} by={1} texts={texts} set={setTexts} />}
                  </div>
                </div>
              );
            })}
          </div>
          <div className={styles.actions}>
            <button type="submit" className={cx(styles.btn, styles.textBtn, styles.go)}>Run</button>
            <button type="button" className={cx(styles.btn, styles.textBtn)} onClick={() => load(p.random(Math.random))}>Random</button>
            <button type="button" className={cx(styles.btn, styles.textBtn)} onClick={() => load(p.example)}>Reset</button>
          </div>
        </form>
      )}
      <p className={styles.error} id={`${uid}-err`} role="alert">
        {problem?.msg}
      </p>
    </div>
  );
}

/** The - and + beside a whole number (phones only, by CSS). */
function StepButton({ f, by, texts, set }: { f: Field; by: 1 | -1; texts: Texts; set: (t: Texts) => void }) {
  const now = Number(texts[f.name]);
  const next = Number.isInteger(now) ? Math.max(f.min, Math.min(f.max, now + by)) : f.min;
  return (
    <button type="button" className={styles.step} onClick={() => set({ ...texts, [f.name]: String(next) })} disabled={next === now} aria-label={`${f.label}: ${by > 0 ? "one more" : "one less"}`}>
      {by > 0 ? "+" : "−"}
    </button>
  );
}
