package com.onehintaway.api.subscribers;

import java.time.Clock;

import com.onehintaway.api.common.Emails;
import com.onehintaway.api.common.Tokens;
import com.onehintaway.api.config.AppProperties;
import com.onehintaway.api.mail.MailSender;

import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Double opt-in: signing up only stores the address as PENDING and emails a link holding
 * a random token; the address counts as subscribed once that link is opened. So nobody
 * can subscribe someone else's address, and the list only holds addresses that work.
 */
@Service
@Transactional(readOnly = true)
public class SubscriberService {

	private final SubscriberRepository subscribers;

	private final MailSender mail;

	private final Clock clock;

	private final TransactionTemplate tx;

	private final String publicUrl;

	private final String siteUrl;

	SubscriberService(SubscriberRepository subscribers, MailSender mail, Clock clock, PlatformTransactionManager txManager,
			AppProperties props) {
		this.subscribers = subscribers;
		this.mail = mail;
		this.clock = clock;
		this.tx = new TransactionTemplate(txManager);
		this.publicUrl = props.publicBase();
		this.siteUrl = props.siteBase();
	}

	/** What the database step of a sign-up decided: which email to send, and whether the row is new. */
	private record SignUp(String token, boolean confirmed, boolean created) {
	}

	/**
	 * Says nothing about whether the address was already known (the caller always gets
	 * the same answer), so the form can't be used to test who is subscribed. Every address
	 * gets an email: a new or pending one the confirmation link, a confirmed one a note that
	 * it is already subscribed, with an unsubscribe link (only the inbox's owner sees it).
	 *
	 * <p>Not one transaction, on purpose (as with sign-in codes): the row is written and
	 * committed first, then the email is sent with no database connection held (Resend can
	 * take seconds). If the email can't be sent, a row created by this call is removed again,
	 * so a failed sign-up leaves nothing behind, and the caller gets the 503.
	 */
	@Transactional(propagation = Propagation.NOT_SUPPORTED)
	public void subscribe(String rawEmail) {
		String email = Emails.normalise(rawEmail);
		SignUp signUp = this.tx.execute((status) -> {
			Subscriber subscriber = this.subscribers.findByEmail(email).orElse(null);
			if (subscriber == null) {
				subscriber = this.subscribers.save(new Subscriber(email, Tokens.newToken(), this.clock.instant()));
				return new SignUp(subscriber.getToken(), false, true);
			}
			if (subscriber.getStatus() == Subscriber.Status.CONFIRMED) {
				return new SignUp(subscriber.getToken(), true, false);
			}
			subscriber.pending();
			return new SignUp(subscriber.getToken(), false, false);
		});
		try {
			if (signUp.confirmed()) {
				this.mail.sendAlreadySubscribed(email, this.siteUrl + "/unsubscribe/#token=" + signUp.token());
			}
			else {
				this.mail.sendConfirmation(email, this.publicUrl + "/api/v1/subscribers/confirm?token=" + signUp.token());
			}
		}
		catch (RuntimeException ex) {
			if (signUp.created()) {
				this.tx.executeWithoutResult((status) -> this.subscribers.findByToken(signUp.token())
					.ifPresent(this.subscribers::delete));
			}
			throw ex;
		}
	}

	/**
	 * A signed-in reader: the sign-in link already proved the address is theirs, so it is
	 * confirmed straight away, with no email.
	 */
	@Transactional
	public void subscribeVerified(String email) {
		Subscriber subscriber = this.subscribers.findByEmail(email)
			.orElseGet(() -> this.subscribers.save(new Subscriber(email, Tokens.newToken(), this.clock.instant())));
		if (subscriber.getStatus() != Subscriber.Status.CONFIRMED) {
			subscriber.confirm(this.clock.instant());
		}
	}

	public boolean isSubscribed(String email) {
		return this.subscribers.findByEmail(email).map((s) -> s.getStatus() == Subscriber.Status.CONFIRMED).orElse(false);
	}

	/** Unsubscribing removes the address altogether. Doing it twice is fine. */
	@Transactional
	public void unsubscribe(String email) {
		this.subscribers.findByEmail(email).ifPresent(this.subscribers::delete);
	}

	/** The unsubscribe link in an email: the token it carries is the subscriber's own. */
	@Transactional
	public void unsubscribeByToken(String token) {
		this.subscribers.findByToken(token).ifPresent(this.subscribers::delete);
	}

	/** Returns false for an unknown token. Opening the link twice is fine. */
	@Transactional
	public boolean confirm(String token) {
		Subscriber subscriber = this.subscribers.findByToken(token).orElse(null);
		if (subscriber == null) {
			return false;
		}
		if (subscriber.getStatus() != Subscriber.Status.CONFIRMED) {
			subscriber.confirm(this.clock.instant());
		}
		return true;
	}

}
