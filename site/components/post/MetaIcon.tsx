import styles from "./MetaIcon.module.css";

// Small line icons for the post info chips (decorative: the chip text says it all).
const ICONS = {
  date: <><rect x="3" y="4.5" width="14" height="12" rx="2" /><path d="M3 8.5h14M7 2.5v4M13 2.5v4" /></>,
  slides: <><path d="M10 3 17 7l-7 4-7-4 7-4Z" /><path d="m3 10.5 7 4 7-4" /></>,
  code: <path d="M7 6 3 10l4 4M13 6l4 4-4 4" />,
  practice: <><circle cx="10" cy="10" r="7" /><circle cx="10" cy="10" r="3.5" /><circle cx="10" cy="10" r="0.6" /></>,
  views: <><path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10Z" /><circle cx="10" cy="10" r="2.3" /></>,
};

export type MetaIconName = keyof typeof ICONS;

export function MetaIcon({ name }: { name: MetaIconName }) {
  return (
    <svg className={styles.icon} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      {ICONS[name]}
    </svg>
  );
}
