package com.onehintaway.api.common;

import org.springframework.http.HttpStatus;

/**
 * A failure the reader's request caused or can't get past, with the HTTP status it maps to.
 * Services throw the subclasses below; {@link ApiExceptionHandler} turns every one into the
 * same RFC 9457 problem body ({@code application/problem+json}) the site already reads:
 * {@code status}, {@code title}, {@code detail} (left out when there is none) and {@code instance}.
 *
 * <p>Services never build HTTP responses themselves, so the rules ("a slug that is not a post
 * is 404") live in one place per case and the controllers stay thin.
 */
public abstract class ApiException extends RuntimeException {

	private final HttpStatus status;

	protected ApiException(HttpStatus status, String detail) {
		super(detail);
		this.status = status;
	}

	public HttpStatus status() {
		return this.status;
	}

	/** 400: the request is well formed JSON but misses something the endpoint needs. */
	public static final class BadRequest extends ApiException {

		public BadRequest(String detail) {
			super(HttpStatus.BAD_REQUEST, detail);
		}

	}

	/** 401: no valid session cookie, or no valid admin token (then without a detail). */
	public static final class Unauthorized extends ApiException {

		public Unauthorized(String detail) {
			super(HttpStatus.UNAUTHORIZED, detail);
		}

	}

	/** 403: signed in (or a person), but not allowed to do this now. */
	public static final class Forbidden extends ApiException {

		public Forbidden(String detail) {
			super(HttpStatus.FORBIDDEN, detail);
		}

	}

	/** 404: the thing named in the path does not exist. */
	public static final class NotFound extends ApiException {

		public NotFound(String detail) {
			super(HttpStatus.NOT_FOUND, detail);
		}

	}

	/** 410: a sign-in code that is wrong, expired or used (deliberately one answer for all three). */
	public static final class Gone extends ApiException {

		public Gone(String detail) {
			super(HttpStatus.GONE, detail);
		}

	}

	/** 503: a feature switched off, or a service the API relies on (Resend, Turnstile) not answering. */
	public static final class Unavailable extends ApiException {

		public Unavailable(String detail) {
			super(HttpStatus.SERVICE_UNAVAILABLE, detail);
		}

	}

}
