package com.onehintaway.api.stats;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * View and copy counters. Counting is done by the database in single statements
 * (insert-or-ignore, insert-or-add-one), so two requests at the same moment can't lose a
 * count and no row is read before it is written.
 */
@Repository
class StatsRepository {

	private final JdbcClient jdbc;

	StatsRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	/** One view per visitor per day: a repeat hits the primary key and changes nothing. */
	void addView(String slug, LocalDate day, String visitorHash) {
		this.jdbc.sql("""
				insert into post_views (slug, day, visitor_hash) values (:slug, :day, :hash)
				on conflict do nothing
				""").param("slug", slug).param("day", day).param("hash", visitorHash).update();
	}

	void addCopy(String slug, String lang, LocalDate day) {
		this.jdbc.sql("""
				insert into code_copies (slug, lang, day, count) values (:slug, :lang, :day, 1)
				on conflict (slug, lang, day) do update set count = code_copies.count + 1
				""").param("slug", slug).param("lang", lang).param("day", day).update();
	}

	long views(String slug) {
		return this.jdbc.sql("select count(*) from post_views where slug = :slug")
			.param("slug", slug)
			.query(Long.class)
			.single();
	}

	/** Copies per language, languages in alphabetical order. */
	Map<String, Long> copiesByLang(String slug) {
		Map<String, Long> byLang = new LinkedHashMap<>();
		this.jdbc.sql("select lang, sum(count) as total from code_copies where slug = :slug group by lang order by lang")
			.param("slug", slug)
			.query((rs, row) -> byLang.put(rs.getString("lang"), rs.getLong("total")))
			.list();
		return byLang;
	}

}
