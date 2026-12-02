package com.onehintaway.api.accounts;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** The {@code progress} table: which posts each reader marked as done. */
@Repository
class ProgressRepository {

	private final JdbcClient jdbc;

	ProgressRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	/** In the order they were marked, then by slug. */
	List<String> doneSlugs(long userId) {
		return this.jdbc.sql("select slug from progress where user_id = :user order by done_at, slug")
			.param("user", userId)
			.query(String.class)
			.list();
	}

	/** Marking a post twice keeps the first time. */
	void markDone(long userId, String slug, Instant now) {
		this.jdbc.sql("""
				insert into progress (user_id, slug, done_at) values (:user, :slug, :now)
				on conflict do nothing
				""").param("user", userId).param("slug", slug).param("now", Timestamp.from(now)).update();
	}

	void unmark(long userId, String slug) {
		this.jdbc.sql("delete from progress where user_id = :user and slug = :slug")
			.param("user", userId)
			.param("slug", slug)
			.update();
	}

}
