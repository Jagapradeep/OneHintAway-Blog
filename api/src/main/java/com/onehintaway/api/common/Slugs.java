package com.onehintaway.api.common;

/** A post's address name, as the site's content contract defines it: lowercase words joined by hyphens. */
public final class Slugs {

	/** For {@code @Pattern(regexp = Slugs.PATTERN)} on every path variable and payload field that holds a slug. */
	public static final String PATTERN = "[a-z0-9]+(-[a-z0-9]+)*";

	/** The longest slug the API accepts. */
	public static final int MAX = 80;

	private Slugs() {
	}

}
