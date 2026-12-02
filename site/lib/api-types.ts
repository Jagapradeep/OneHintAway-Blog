// The shapes the API answers with, as the site reads them. One place, so a change in the API
// contract (onehintaway-blog skill, section 5; api/src/test/resources/api-contract.txt) is one
// change here. Field names match the API's records exactly.

/** GET /api/v1/search?q= : one hit (SearchHit.java). */
export type SearchHit = { slug: string; number: number; title: string; pattern: string; section: string };

/** GET /api/v1/posts/{slug}/stats (StatsService.PostStats). */
export type PostStats = { slug: string; views: number; copies: number; copiesByLang: Record<string, number> };

/** GET /api/v1/auth/me. */
export type Me = { email: string };

/** POST /api/v1/auth/session. */
export type SignedInAnswer = { email: string; purpose: "sign-in" | "delete" };

/** GET /api/v1/progress. */
export type Progress = { done: string[] };

/** GET /api/v1/subscribers/me. */
export type SubscriberStatus = { subscribed: boolean };

/** Every error answer: application/problem+json (RFC 9457). The site acts on the status only. */
export type Problem = { status: number; title: string; detail?: string; instance: string };
