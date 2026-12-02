package com.onehintaway.api.stats;

import java.time.Clock;
import java.time.LocalDate;
import java.util.Map;

import com.onehintaway.api.posts.PostService;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Page views and code copies of a post. Every method refuses a slug that is not a post (404). */
@Service
@Transactional(readOnly = true)
public class StatsService {

	private final StatsRepository repository;

	private final PostService posts;

	private final Clock clock;

	StatsService(StatsRepository repository, PostService posts, Clock clock) {
		this.repository = repository;
		this.posts = posts;
		this.clock = clock;
	}

	/** @param visitorHash the day's anonymous visitor id (see VisitorHasher); repeats the same day don't count */
	@Transactional
	public void countView(String slug, String visitorHash) {
		this.posts.requireExisting(slug);
		this.repository.addView(slug, LocalDate.now(this.clock), visitorHash);
	}

	@Transactional
	public void countCopy(String slug, String lang) {
		this.posts.requireExisting(slug);
		this.repository.addCopy(slug, lang, LocalDate.now(this.clock));
	}

	public PostStats stats(String slug) {
		this.posts.requireExisting(slug);
		long views = this.repository.views(slug);
		Map<String, Long> byLang = this.repository.copiesByLang(slug);
		long copies = byLang.values().stream().mapToLong(Long::longValue).sum();
		return new PostStats(slug, views, copies, byLang);
	}

	/** The answer of GET /api/v1/posts/{slug}/stats. */
	public record PostStats(String slug, long views, long copies, Map<String, Long> copiesByLang) {
	}

}
