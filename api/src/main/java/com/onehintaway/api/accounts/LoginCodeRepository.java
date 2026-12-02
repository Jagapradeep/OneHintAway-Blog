package com.onehintaway.api.accounts;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;

import com.onehintaway.api.accounts.AccountService.Purpose;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** The {@code login_tokens} table: emailed sign-in codes, stored as SHA-256 of "email:code". */
@Repository
class LoginCodeRepository {

	private final JdbcClient jdbc;

	LoginCodeRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	/** A code that can still be used, locked for this transaction. */
	record LiveCode(String tokenHash, Purpose purpose, int attempts) {
	}

	void deleteExpiredBefore(Instant time) {
		this.jdbc.sql("delete from login_tokens where expires_at < :t").param("t", Timestamp.from(time)).update();
	}

	int countCreatedSince(String email, Instant since) {
		return this.jdbc.sql("select count(*) from login_tokens where email = :email and created_at > :since")
			.param("email", email)
			.param("since", Timestamp.from(since))
			.query(Integer.class)
			.single();
	}

	/** @return false when a code with the same hash already exists (the caller draws again) */
	boolean insert(String hash, String email, Purpose purpose, Instant now, Instant expires) {
		return this.jdbc.sql("""
				insert into login_tokens (token_hash, email, purpose, created_at, expires_at)
				values (:hash, :email, :purpose, :now, :expires)
				on conflict (token_hash) do nothing
				""")
			.param("hash", hash)
			.param("email", email)
			.param("purpose", purpose.name())
			.param("now", Timestamp.from(now))
			.param("expires", Timestamp.from(expires))
			.update() > 0;
	}

	void delete(String hash) {
		this.jdbc.sql("delete from login_tokens where token_hash = :hash").param("hash", hash).update();
	}

	void deleteAllFor(String email) {
		this.jdbc.sql("delete from login_tokens where email = :email").param("email", email).update();
	}

	/**
	 * The address's unused, unexpired codes, locked ({@code FOR UPDATE}) so every guess for one
	 * address waits for the one before it to be counted. Ordered, so two requests for the same
	 * address take the locks in the same order and can never deadlock.
	 */
	List<LiveCode> lockLive(String email, Instant now) {
		return this.jdbc.sql("""
				select token_hash, purpose, attempts from login_tokens
				where email = :email and used_at is null and expires_at > :now
				order by token_hash
				for update
				""")
			.param("email", email)
			.param("now", Timestamp.from(now))
			.query((rs, n) -> new LiveCode(rs.getString("token_hash"), Purpose.valueOf(rs.getString("purpose")),
					rs.getInt("attempts")))
			.list();
	}

	/** One wrong try against every live code of the address that still has tries left. */
	void countWrongTry(String email, Instant now, int maxAttempts) {
		this.jdbc.sql("""
				update login_tokens set attempts = attempts + 1
				where email = :email and used_at is null and expires_at > :now and attempts < :max
				""").param("email", email).param("now", Timestamp.from(now)).param("max", maxAttempts).update();
	}

	void markUsed(String hash, Instant now) {
		this.jdbc.sql("update login_tokens set used_at = :now where token_hash = :hash")
			.param("now", Timestamp.from(now))
			.param("hash", hash)
			.update();
	}

}
