package com.onehintaway.api.accounts;

import java.time.Clock;
import java.util.List;

import com.onehintaway.api.accounts.AccountService.Session;
import com.onehintaway.api.posts.PostService;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The lessons a signed-in reader has marked as done. Marking and unmarking are safe to repeat. */
@Service
@Transactional(readOnly = true)
public class ProgressService {

	private final ProgressRepository repository;

	private final PostService posts;

	private final Clock clock;

	ProgressService(ProgressRepository repository, PostService posts, Clock clock) {
		this.repository = repository;
		this.posts = posts;
		this.clock = clock;
	}

	public List<String> done(Session session) {
		return this.repository.doneSlugs(session.userId());
	}

	/** Only for a post that exists (404 otherwise), so the table can't be filled with made-up names. */
	@Transactional
	public void markDone(Session session, String slug) {
		this.posts.requireExisting(slug);
		this.repository.markDone(session.userId(), slug, this.clock.instant());
	}

	@Transactional
	public void unmark(Session session, String slug) {
		this.repository.unmark(session.userId(), slug);
	}

}
