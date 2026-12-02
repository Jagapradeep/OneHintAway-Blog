package com.onehintaway.api.accounts;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import com.onehintaway.api.accounts.LoginCodeRepository.LiveCode;
import com.onehintaway.api.common.ApiException;
import com.onehintaway.api.common.Emails;
import com.onehintaway.api.common.Tokens;
import com.onehintaway.api.config.AppProperties;
import com.onehintaway.api.mail.MailSender;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Sign-in by emailed code, and the sessions that follow.
 *
 * <p>There are no passwords. A reader proves an email address is theirs by typing the
 * 6-digit code sent to it; the first time, that also creates the account. Codes are stored
 * as SHA-256 of "email:code", work once for 15 minutes and die after five wrong tries.
 * Session tokens are 32 random bytes, stored as their SHA-256 only, so a copy of the
 * database can't be used to sign in. Everything lives in Postgres, so it works the same
 * on every API replica.
 *
 * <p>SQL lives in {@link LoginCodeRepository} and {@link SessionRepository}; this class holds
 * the rules (limits, lifetimes, which failures look alike).
 */
@Service
public class AccountService {

	/** How long an emailed code works. */
	static final Duration CODE_LIFE = Duration.ofMinutes(15);

	/** Wrong tries a code survives: five guesses out of a million. */
	static final int MAX_ATTEMPTS = 5;

	/** How long a session lasts after it was last used. */
	static final Duration SESSION_LIFE = Duration.ofDays(30);

	/** A session's end date is pushed out at most once in this time, to save writes. */
	private static final Duration RENEW_AFTER = Duration.ofDays(1);

	/** Deleting the account needs a session that began this recently (a fresh emailed code). */
	static final Duration FRESH = Duration.ofMinutes(15);

	public enum Purpose {

		SIGN_IN, DELETE_ACCOUNT

	}

	/** A signed-in reader. {@code renewed} tells the caller to send the cookie again with a new end date. */
	public record Session(String tokenHash, long userId, String email, Instant createdAt, boolean renewed) {
	}

	/** What a used code gives back: the new session's cookie value, and what the code was for. */
	public record SignedIn(String sessionToken, String email, Purpose purpose) {
	}

	/** What one typed code did. The reader is never told which of the two failures it was. */
	public enum Outcome {

		/** The code was right: {@link Attempt#signedIn()} holds the new session. */
		SIGNED_IN,
		/** Checked against the live codes and wrong: one of their five tries is used up. */
		WRONG,
		/** Nothing to check against: no live code, or its five tries are already used. */
		NO_LIVE_CODE

	}

	/** The result of {@link #exchange}; {@code signedIn} is set only for {@link Outcome#SIGNED_IN}. */
	public record Attempt(Outcome outcome, SignedIn signedIn) {
	}

	private final LoginCodeRepository codes;

	private final SessionRepository sessions;

	private final MailSender mail;

	private final HumanCheck human;

	private final Clock clock;

	private final int codesPerEmailPerHour;

	AccountService(LoginCodeRepository codes, SessionRepository sessions, MailSender mail, HumanCheck human,
			Clock clock, AppProperties props) {
		this.codes = codes;
		this.sessions = sessions;
		this.mail = mail;
		this.human = human;
		this.clock = clock;
		this.codesPerEmailPerHour = props.rate().linkPerEmailPerHour();
	}

	/**
	 * The sign-in form: emails a code once the Turnstile check passes, so a script can't make
	 * the API send emails by the thousand.
	 * @throws ApiException.BadRequest when no address was given
	 * @throws ApiException.Forbidden when the person check failed
	 */
	public void requestSignInCode(String email, String turnstileToken, String ip) {
		if (email == null || email.isBlank()) {
			throw new ApiException.BadRequest("An email address is needed");
		}
		if (!this.human.passed(turnstileToken, ip)) {
			throw new ApiException.Forbidden("The check that you are a person didn't pass");
		}
		sendCode(email, Purpose.SIGN_IN);
	}

	/**
	 * The code that allows deleting the account. It goes only to the signed-in reader's own
	 * address, so it can't be used to send alarming email to others; no person check, since it
	 * already takes a session.
	 */
	public void requestDeleteCode(Session session) {
		sendCode(session.email(), Purpose.DELETE_ACCOUNT);
	}

	/**
	 * Emails a code. It does the same thing whether or not the address has an account, so
	 * the caller learns nothing about who is registered. Past the hourly limit for one
	 * address it sends nothing and still returns normally, for the same reason. The count
	 * is read from the table, so it is exact across replicas.
	 *
	 * <p>Deliberately not one transaction: each statement commits on its own, so no database
	 * connection is held while the email is sent (up to several seconds when Resend is slow).
	 * With a transaction around the email, a burst of sign-ins could take every pooled
	 * connection and stall the whole API. If the email can't be sent, the code is deleted
	 * again, so it doesn't count against the hourly limit.
	 */
	public void sendCode(String rawEmail, Purpose purpose) {
		String email = Emails.normalise(rawEmail);
		Instant now = this.clock.instant();
		// Housekeeping: codes and sessions that ended more than a day ago.
		Instant dayAgo = now.minus(Duration.ofDays(1));
		this.codes.deleteExpiredBefore(dayAgo);
		this.sessions.deleteExpiredBefore(dayAgo);

		if (this.codes.countCreatedSince(email, now.minus(Duration.ofHours(1))) >= this.codesPerEmailPerHour) {
			return;
		}
		// Two codes for one address can come out equal (one in a million): draw again.
		String code;
		String hash;
		do {
			code = "%06d".formatted(Tokens.randomInt(1_000_000));
			hash = codeHash(email, code);
		}
		while (!this.codes.insert(hash, email, purpose, now, now.plus(CODE_LIFE)));
		try {
			this.mail.sendSignInCode(email, code, purpose == Purpose.DELETE_ACCOUNT);
		}
		catch (RuntimeException ex) {
			this.codes.delete(hash);
			throw ex;
		}
	}

	/**
	 * Uses a code once. A wrong code counts against every live code of that address (five
	 * wrong tries and they are dead). Wrong, expired, used and dead codes all end in a 410
	 * for the caller, who can't tell which.
	 *
	 * <p>The address's live codes are locked first ({@code FOR UPDATE}), so every guess for
	 * one address waits for the one before it to be counted. Without the lock, a burst of
	 * guesses sent at the same moment was checked before any of them was counted, and could
	 * test far more than five codes (seen: the right code accepted after 20 wrong ones sent
	 * with it). The lock also means two requests with the same code can't both win.
	 */
	@Transactional
	public Attempt exchange(String rawEmail, String code) {
		String email = Emails.normalise(rawEmail);
		Instant now = this.clock.instant();
		List<LiveCode> usable = this.codes.lockLive(email, now)
			.stream()
			.filter((c) -> c.attempts() < MAX_ATTEMPTS)
			.toList();
		if (usable.isEmpty()) {
			return new Attempt(Outcome.NO_LIVE_CODE, null);
		}
		String hash = codeHash(email, code);
		Optional<LiveCode> match = usable.stream().filter((c) -> c.tokenHash().equals(hash)).findFirst();
		if (match.isEmpty()) {
			this.codes.countWrongTry(email, now, MAX_ATTEMPTS);
			return new Attempt(Outcome.WRONG, null);
		}
		this.codes.markUsed(hash, now);
		long userId = this.sessions.upsertUser(email, now);
		String sessionToken = Tokens.newToken();
		this.sessions.insert(Tokens.sha256(sessionToken), userId, now, now.plus(SESSION_LIFE));
		return new Attempt(Outcome.SIGNED_IN, new SignedIn(sessionToken, email, match.get().purpose()));
	}

	/**
	 * The session for a typed code, or 410 with one message for every kind of failure.
	 * @throws ApiException.Gone when the code is wrong, expired, used or dead
	 */
	public SignedIn signIn(String email, String code) {
		SignedIn signedIn = exchange(email, code).signedIn();
		if (signedIn == null) {
			throw new ApiException.Gone("This code is wrong, expired or already used");
		}
		return signedIn;
	}

	/** Finds the session for a cookie value, and pushes its end date out when it is due. */
	@Transactional
	public Optional<Session> find(String sessionToken) {
		if (sessionToken == null || sessionToken.length() != 43) {
			return Optional.empty();
		}
		Instant now = this.clock.instant();
		String hash = Tokens.sha256(sessionToken);
		Optional<Session> found = this.sessions.findLive(hash, now)
			.map((row) -> new Session(hash, row.userId(), row.email(), row.createdAt(),
					row.lastUsedAt().isBefore(now.minus(RENEW_AFTER))));
		if (found.isPresent() && found.get().renewed()) {
			this.sessions.renew(hash, now, now.plus(SESSION_LIFE));
		}
		return found;
	}

	/** Signs this browser out. */
	public void signOut(Session session) {
		this.sessions.delete(session.tokenHash());
	}

	/** Signs every browser out, this one included. */
	public void signOutEverywhere(Session session) {
		this.sessions.deleteAllFor(session.userId());
	}

	/** True when the session began with a code used in the last few minutes. */
	public boolean isFresh(Session session) {
		return session.createdAt().isAfter(this.clock.instant().minus(FRESH));
	}

	/**
	 * Removes the user; sessions and progress go with it (foreign keys), and so do unused codes.
	 * Only for a fresh session (right after a delete code): a browser left signed in on a shared
	 * computer can't be used to delete the account.
	 * @throws ApiException.Forbidden when the session is not fresh
	 */
	@Transactional
	public void deleteAccount(Session session) {
		if (!isFresh(session)) {
			throw new ApiException.Forbidden("Ask for a delete code and enter it first");
		}
		this.codes.deleteAllFor(session.email());
		this.sessions.deleteUser(session.userId());
	}

	/** A code is stored tied to its address, so the same six digits for two readers are two rows. */
	private static String codeHash(String email, String code) {
		return Tokens.sha256(email + ":" + code);
	}

}
