import styles from "./layout.module.css";
// Instagram, YouTube and email, drawn as lines like the site's other icons. They take the
// colour of the text around them (.socialIcon in layout.module.css), so they follow the theme.
const SHAPES = {
  instagram: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4.2" />
      <path d="M17 7h.01" />
    </>
  ),
  youtube: (
    <>
      <rect x="2" y="5" width="20" height="14" rx="4.5" />
      <path className={styles.socialIconSolid} d="M10.2 9.2v5.6l4.8-2.8z" />
    </>
  ),
  email: (
    <>
      <rect x="2.5" y="4.5" width="19" height="15" rx="3" />
      <path d="M3.5 7l8.5 6 8.5-6" />
    </>
  ),
};

export function SocialIcon({ name }: { name: keyof typeof SHAPES }) {
  return (
    <svg className={styles.socialIcon} viewBox="0 0 24 24" aria-hidden="true">
      {SHAPES[name]}
    </svg>
  );
}
