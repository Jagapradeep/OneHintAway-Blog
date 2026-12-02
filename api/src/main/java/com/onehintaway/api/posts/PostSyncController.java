package com.onehintaway.api.posts;

import java.util.List;

import com.onehintaway.api.config.AdminToken;
import com.onehintaway.api.posts.PostService.SyncResult;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import org.springframework.http.HttpHeaders;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

/**
 * Replaces the posts table with the list the site's export script sends at deploy time.
 * The caller proves itself with a shared secret in the Authorization header.
 */
@RestController
class PostSyncController {

	private final PostService posts;

	private final AdminToken admin;

	PostSyncController(PostService posts, AdminToken admin) {
		this.posts = posts;
		this.admin = admin;
	}

	/** An empty list is refused (400), so a broken export cannot wipe the table. */
	@PutMapping("/api/v1/admin/posts")
	SyncResult sync(@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
			@RequestBody @NotEmpty @Size(max = 2000) List<@Valid PostPayload> payload) {
		this.admin.require(authorization);
		return this.posts.replaceAll(payload.stream().map(PostPayload::toPost).toList());
	}

}
