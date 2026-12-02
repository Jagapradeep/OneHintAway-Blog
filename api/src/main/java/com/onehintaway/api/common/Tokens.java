package com.onehintaway.api.common;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;

/** Random tokens and SHA-256, used for sessions, sign-in codes, subscriber links and visitor ids. */
public final class Tokens {

	private static final SecureRandom RANDOM = new SecureRandom();

	private Tokens() {
	}

	/** 32 random bytes as 43 URL-safe characters: unguessable, and safe in a link or a cookie. */
	public static String newToken() {
		byte[] bytes = new byte[32];
		RANDOM.nextBytes(bytes);
		return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
	}

	/** A number from 0 (inclusive) to {@code bound} (exclusive), from the same secure source. */
	public static int randomInt(int bound) {
		return RANDOM.nextInt(bound);
	}

	/** SHA-256 of the UTF-8 text, as 64 lowercase hex characters. */
	public static String sha256(String text) {
		try {
			return HexFormat.of()
				.formatHex(MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8)));
		}
		catch (NoSuchAlgorithmException ex) {
			throw new IllegalStateException(ex);
		}
	}

	/** Compares two secrets in time that doesn't depend on where they first differ. */
	public static boolean constantTimeEquals(String expected, String given) {
		return MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8),
				(given == null ? "" : given).getBytes(StandardCharsets.UTF_8));
	}

}
