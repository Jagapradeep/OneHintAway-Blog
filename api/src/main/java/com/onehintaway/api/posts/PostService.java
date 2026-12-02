package com.onehintaway.api.posts;

import java.util.List;

import com.onehintaway.api.common.ApiException;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The posts table: the site's frontmatter plus each page's text, rebuilt from the site's MDX
 * files at every deploy. Other features (counts, progress) ask it whether a slug is a real post.
 */
@Service
@Transactional(readOnly = true)
public class PostService {

	private final PostRepository posts;

	PostService(PostRepository posts) {
		this.posts = posts;
	}

	/**
	 * Counts and progress are kept only for posts the site has synced, so made-up slugs can't
	 * fill the tables.
	 * @throws ApiException.NotFound when the slug is not a post
	 */
	public void requireExisting(String slug) {
		if (!this.posts.existsById(slug)) {
			throw new ApiException.NotFound("No such post");
		}
	}

	/**
	 * The whole list every time, in one transaction: posts in the list are inserted or updated,
	 * posts missing from it are deleted. The caller refuses an empty list, so a broken export
	 * can't wipe the table.
	 */
	@Transactional
	public SyncResult replaceAll(List<Post> incoming) {
		this.posts.saveAll(incoming);
		this.posts.flush();
		int deleted = this.posts.deleteAllExcept(incoming.stream().map(Post::getSlug).toList());
		return new SyncResult(incoming.size(), deleted);
	}

	/** What a sync did: posts written, posts removed. */
	public record SyncResult(int saved, int deleted) {
	}

}
