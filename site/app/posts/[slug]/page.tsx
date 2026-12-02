import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MetaIcon } from "@/components/post/MetaIcon";
import { Label } from "@/components/post/PostList";
import { PostViews } from "@/components/post/PostViews";
import { SlideGallery } from "@/components/post/SlideGallery";
import { Visualizer } from "@/components/visualizer/Visualizer";
import { API_URL } from "@/lib/api";
import { ACCOUNTS_ON } from "@/lib/site";
import { MarkDone } from "@/components/account/MarkDone";
import { getAllPosts, getNeighbours, getPost } from "@/lib/posts";
import { cx } from "@/lib/cx";
import styles from "./post.module.css";

const LEVEL_CLASS: Record<string, string | undefined> = { easy: styles.levelEasy, medium: styles.levelMedium, hard: styles.levelHard };

type Props = { params: Promise<{ slug: string }> };

const pad = (n: number) => String(n).padStart(2, "0");
const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

// One HTML page per post, built ahead of time. Unknown slugs are a 404.
export function generateStaticParams() {
  return getAllPosts().map((p) => ({ slug: p.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = getPost((await params).slug);
  if (!post) return {};
  // Search title: the post's name, then what the reader gets ("Kadane's algorithm:
  // Kadane's algorithm in 4 languages" would repeat itself, so the pattern is added
  // only when it differs from the title).
  const lead = post.pattern.toLowerCase() === post.title.toLowerCase() ? post.title : `${post.title}: ${post.pattern}`;
  const title = `${lead} in Java, Python, C++ and JavaScript | One Hint Away`;
  const url = `/posts/${post.slug}/`;
  // The cover slide is the link preview, unless slide 1 is the video.
  const cover = post.video === 1 ? undefined : `/posts/${pad(post.number)}/slide-01.png`;
  return {
    title,
    description: post.summary,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      siteName: "One Hint Away",
      title: post.title,
      description: post.summary,
      url,
      publishedTime: post.published,
      ...(cover && { images: [{ url: cover, width: 1080, height: 1350, alt: post.title }] }),
    },
    twitter: { card: "summary_large_image" },
  };
}

export default async function PostPage({ params }: Props) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();
  const { prev, next } = getNeighbours(slug);
  const practiceCount = post.practice.length + (post.worked ? 1 : 0);
  // Body = the solutions file: explanation, pseudocode, code tabs, complexity.
  const { default: Body } = await import(`@/content/posts/${post.file}.mdx`);

  return (
    <article className={styles.post} data-page="post">
      {/* 1. Title, pattern, how to recognise it */}
      <header>
        <p className={styles.postKicker}>
          <span className={styles.postKickerNum}>{pad(post.number)}</span>
          <Label>{post.pattern}</Label>
          {post.section !== post.pattern && <span className={styles.postKickerSection}>{post.section}</span>}
        </p>
        <h1 className="chrome">{post.title}</h1>
        <p className={styles.postSummary}>{post.summary}</p>
        <ul className={styles.postMeta} aria-label="About this lesson">
          <li>
            <MetaIcon name="date" />
            <time dateTime={post.published}>{formatDate(post.published)}</time>
          </li>
          <li>
            <MetaIcon name="slides" />
            {post.slides} slides
          </li>
          {post.hasCode && (
            <li>
              <MetaIcon name="code" />
              Java · Python · C++ · JavaScript
            </li>
          )}
          {practiceCount > 0 && (
            <li>
              <MetaIcon name="practice" />
              {practiceCount} practice problem{practiceCount > 1 ? "s" : ""}
            </li>
          )}
          {/* Only when the site was built with an API address; shows nothing if the API is down. */}
          {API_URL && <PostViews slug={post.slug} />}
        </ul>
      </header>

      {/* 2. Slides, with the video slide playing in place */}
      <SlideGallery number={post.number} slides={post.slides} video={post.video} title={post.title} />

      {/* 3–5. Explanation, pseudocode, code tabs, complexity */}
      <div className={styles.postBody}>
        <Body />
      </div>

      {/* The pattern on the reader's own input (frontmatter: visualizer) */}
      {post.visualizer && (
        <section className={styles.postBody}>
          <h2>Try it on your own input</h2>
          <Visualizer pattern={post.visualizer} />
        </section>
      )}

      {/* 6. Practice */}
      {(post.worked || post.practice.length > 0) && (
        <section className={styles.practice}>
          <h2>Practice</h2>
          <p className={styles.practiceIntro}>Try these in order. Open the worked example first if you got stuck on the slides.</p>
          <ul>
            {post.worked && (
              <li>
                <div className={styles.practiceHead}>
                  <a href={post.worked.url} target="_blank" rel="noopener">
                    {post.worked.name}
                    <span className={styles.practiceArrow} aria-hidden="true">↗</span>
                  </a>
                  <span className={styles.level}>worked example</span>
                </div>
              </li>
            )}
            {post.practice.map((p) => (
              <li key={p.url}>
                <div className={styles.practiceHead}>
                  <a href={p.url} target="_blank" rel="noopener">
                    {p.name}
                    <span className={styles.practiceArrow} aria-hidden="true">↗</span>
                  </a>
                  {p.level && <span className={cx(styles.level, LEVEL_CLASS[p.level])}>{p.level}</span>}
                </div>
                {p.note && <p className={styles.practiceNote}>{p.note}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 7. Previous / next in roadmap order */}
      {/* Signed-in readers only; nothing is rendered otherwise */}
      {ACCOUNTS_ON && <MarkDone slug={post.slug} />}

      <nav className={styles.postNav} aria-label="More posts">
        {prev ? (
          <Link href={`/posts/${prev.slug}/`}>
            <span className={styles.postNavLabel}>← Previous</span>
            <span className={styles.postNavTitle}>
              {pad(prev.number)} · {prev.title}
            </span>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link href={`/posts/${next.slug}/`} className={styles.postNavNext}>
            <span className={styles.postNavLabel}>Next →</span>
            <span className={styles.postNavTitle}>
              {pad(next.number)} · {next.title}
            </span>
          </Link>
        )}
      </nav>
    </article>
  );
}
