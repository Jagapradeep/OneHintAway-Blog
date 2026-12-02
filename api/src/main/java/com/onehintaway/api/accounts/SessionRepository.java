package com.onehintaway.api.accounts;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** The {@code sessions} table (token hashes only) and the {@code users} table it points to. */
@Repository
class SessionRepository {

	private final JdbcClient jdbc;

	SessionRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	/** A live session joined with its user. */
	record Row(long userId, String email, Instant createdAt, Instant lastUsedAt) {
	}

	/** First sign-in creates the user; later ones only note the time. */
	long upsertUser(String email, Instant now) {
		return this.jdbc.sql("""
				insert into users (email, created_at, last_sign_in_at) values (:email, :now, :now)
				on conflict (email) do update set last_sign_in_at = excluded.last_sign_in_at
				returning id
				""").param("email", email).param("now", Timestamp.from(now)).query(Long.class).single();
	}

	/** Sessions and progress go with the user (foreign keys with cascade). */
	void deleteUser(long userId) {
		this.jdbc.sql("delete from users where id = :user").param("user", userId).update();
	}

	void insert(String tokenHash, long userId, Instant now, Instant expires) {
		this.jdbc.sql("""
				insert into sessions (token_hash, user_id, created_at, last_used_at, expires_at)
				values (:hash, :user, :now, :now, :expires)
				""")
			.param("hash", tokenHash)
			.param("user", userId)
			.param("now", Timestamp.from(now))
			.param("expires", Timestamp.from(expires))
			.update();
	}

	Optional<Row> findLive(String tokenHash, Instant now) {
		return this.jdbc.sql("""
				select s.user_id, u.email, s.created_at, s.last_used_at
				from sessions s join users u on u.id = s.user_id
				where s.token_hash = :hash and s.expires_at > :now
				""")
			.param("hash", tokenHash)
			.param("now", Timestamp.from(now))
			.query((rs, n) -> new Row(rs.getLong("user_id"), rs.getString("email"),
					rs.getTimestamp("created_at").toInstant(), rs.getTimestamp("last_used_at").toInstant()))
			.optional();
	}

	void renew(String tokenHash, Instant now, Instant expires) {
		this.jdbc.sql("update sessions set last_used_at = :now, expires_at = :expires where token_hash = :hash")
			.param("now", Timestamp.from(now))
			.param("expires", Timestamp.from(expires))
			.param("hash", tokenHash)
			.update();
	}

	void delete(String tokenHash) {
		this.jdbc.sql("delete from sessions where token_hash = :hash").param("hash", tokenHash).update();
	}

	void deleteAllFor(long userId) {
		this.jdbc.sql("delete from sessions where user_id = :user").param("user", userId).update();
	}

	void deleteExpiredBefore(Instant time) {
		this.jdbc.sql("delete from sessions where expires_at < :t").param("t", Timestamp.from(time)).update();
	}

}
