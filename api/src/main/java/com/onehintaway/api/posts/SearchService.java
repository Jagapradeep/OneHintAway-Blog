package com.onehintaway.api.posts;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

import com.onehintaway.api.posts.SearchRepository.Query;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Turns what the reader typed into a search, in three kinds of match, strong first.
 * <ul>
 * <li>Strong: every typed word begins a word of the title, the pattern or a tag ("slid"
 * finds "Sliding window" while the reader types; "ort" does not find "sort"). Titles
 * that start with the whole query come first, then other title matches, then pattern
 * and tag matches.</li>
 * <li>Body: full-text search over the body (stemmed whole words, best rank first). A
 * word most posts use ("start", "array", "java") says nothing about which post the
 * reader wants, so body-only matches are shown only when they are rare: in at most a
 * quarter of the posts. When the word is common and no post is named by it, the best
 * five body matches are shown instead of nothing.</li>
 * <li>Inside a word, last: only when no post is a strong match, the text anywhere in a
 * title or pattern ("string" finds "Minimum Window Substring"), at least three
 * characters, at most five posts, after any body matches.</li>
 * </ul>
 */
@Service
@Transactional(readOnly = true)
public class SearchService {

	/** Body-only matches count when the words are in at most this share of the posts. */
	static final int RARE_DIVISOR = 4;

	/** ... but never fewer than this many posts (a small table would refuse everything). */
	static final int RARE_MIN = 3;

	/** A common word that names no post: show only the best few body matches. */
	static final int COMMON_FALLBACK = 5;

	/** Matches inside a word ("ort" in "sort") need at least this many characters typed. */
	static final int INSIDE_MIN = 3;

	private static final int MAX_WORDS = 8;

	private final SearchRepository repository;

	SearchService(SearchRepository repository) {
		this.repository = repository;
	}

	public List<SearchHit> search(String typed) {
		String term = typed.strip();
		String like = term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + '%';
		// Letters and digits only, so each word is safe inside a regular expression.
		String words = Arrays.stream(term.toLowerCase(Locale.ROOT).split("[^\\p{L}\\p{N}]+"))
			.filter((w) -> !w.isEmpty())
			.limit(MAX_WORDS)
			.collect(Collectors.joining(" "));
		return this.repository.find(new Query(term, like, term.length() >= INSIDE_MIN ? '%' + like : "", words,
				RARE_MIN, RARE_DIVISOR, COMMON_FALLBACK));
	}

}
