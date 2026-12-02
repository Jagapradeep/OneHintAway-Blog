package com.onehintaway.api.common;

import java.util.Locale;

/** One spelling per address: "  Reader@Example.com " and "reader@example.com" are the same reader. */
public final class Emails {

	private Emails() {
	}

	public static String normalise(String email) {
		return email.strip().toLowerCase(Locale.ROOT);
	}

}
