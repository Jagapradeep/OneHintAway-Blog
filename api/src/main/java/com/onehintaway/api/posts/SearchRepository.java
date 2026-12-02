package com.onehintaway.api.posts;

import java.util.List;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** The search query itself: one statement, so ranking happens in Postgres in one round trip. */
@Repository
class SearchRepository {

	private final JdbcClient jdbc;

	SearchRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	/**
	 * @param q the typed text, for websearch_to_tsquery
	 * @param like the text escaped for ILIKE, plus a trailing %
	 * @param inside like with a leading % as well, or empty when too short to search inside words
	 * @param words the typed words (letters and digits only), space separated
	 */
	record Query(String q, String like, String inside, String words, int rareMin, int rareDivisor, int fallback) {
	}

	List<SearchHit> find(Query query) {
		return this.jdbc.sql("""
				with q as (select websearch_to_tsquery('english', :q) as tq),
				hits as (
				  select p.slug, p.number, p.title, p.pattern, p.section,
				         p.title ilike :like as title_starts,
				         :words <> '' and p.title ~* all (
				           select '\\m' || w from unnest(string_to_array(:words, ' ')) w) as in_title,
				         :words <> '' and (p.title || ' ' || p.pattern || ' ' || array_to_string(p.tags, ' ')) ~* all (
				           select '\\m' || w from unnest(string_to_array(:words, ' ')) w) as strong,
				         p.tsv @@ q.tq as in_text,
				         ts_rank(p.tsv, q.tq) as rank,
				         :inside <> '' and (p.title ilike :inside or p.pattern ilike :inside) as inside,
				         :inside <> '' and p.title ilike :inside as inside_title
				  from posts p, q
				),
				counts as (
				  select count(*) filter (where strong) as strong_n,
				         count(*) filter (where in_text and not strong) as body_n,
				         count(*) as total
				  from hits
				),
				body as (
				  select h.*, row_number() over (order by h.rank desc, h.number) as body_rank
				  from hits h
				  where h.in_text and not h.strong
				),
				body_shown as (
				  select b.* from body b, counts c
				  where c.body_n <= greatest(:rareMin, c.total / :rareDivisor)
				     or (c.strong_n = 0 and b.body_rank <= :fallback)
				),
				inside as (
				  select h.*, row_number() over (order by h.inside_title desc, h.number) as inside_rank
				  from hits h, counts c
				  where c.strong_n = 0 and h.inside
				    and h.slug not in (select slug from body_shown)
				)
				select slug, number, title, pattern, section from (
				  select slug, number, title, pattern, section, 0 as tier, title_starts, in_title, rank
				  from hits where strong
				  union all
				  select slug, number, title, pattern, section, 1, false, false, rank
				  from body_shown
				  union all
				  select slug, number, title, pattern, section, 2, false, inside_title, 0
				  from inside where inside_rank <= :fallback
				) found
				order by tier, title_starts desc, in_title desc, rank desc, number
				limit 20
				""")
			.param("q", query.q())
			.param("like", query.like())
			.param("inside", query.inside())
			.param("words", query.words())
			.param("rareMin", query.rareMin())
			.param("rareDivisor", query.rareDivisor())
			.param("fallback", query.fallback())
			.query(SearchHit.class)
			.list();
	}

}
