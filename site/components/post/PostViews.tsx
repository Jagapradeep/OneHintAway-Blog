"use client";

import { useEffect, useState } from "react";
import { apiGet, apiPost } from "@/lib/api";
import type { PostStats } from "@/lib/api-types";
import { MetaIcon } from "./MetaIcon";

// Counts this visit, then shows the post's view count as one more pill in the meta row.
// Renders nothing until a count arrives, and nothing at all if the API is unreachable.
export function PostViews({ slug }: { slug: string }) {
  const [views, setViews] = useState<number | null>(null);

  useEffect(() => {
    let gone = false;
    (async () => {
      await apiPost(`/api/v1/posts/${slug}/views`);
      const stats = await apiGet<PostStats>(`/api/v1/posts/${slug}/stats`);
      if (!gone && stats && stats.views > 0) setViews(stats.views);
    })();
    return () => {
      gone = true;
    };
  }, [slug]);

  if (views === null) return null;
  return (
    <li>
      <MetaIcon name="views" />
      {views.toLocaleString("en")} {views === 1 ? "view" : "views"}
    </li>
  );
}
