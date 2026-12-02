package com.onehintaway.api.posts;

import java.util.List;

import com.onehintaway.api.common.Slugs;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** One post as the site's export script sends it (site/scripts/export-posts.mjs). */
record PostPayload(
		@NotBlank @Pattern(regexp = Slugs.PATTERN) @Size(max = Slugs.MAX) String slug,
		@Min(0) int number,
		@NotBlank @Size(max = 200) String title,
		@NotBlank @Size(max = 100) String pattern,
		@NotBlank @Size(max = 100) String section,
		@Size(max = 30) List<@NotBlank @Size(max = 50) String> tags,
		@Size(max = 200_000) String bodyText) {

	Post toPost() {
		return new Post(this.slug, this.number, this.title, this.pattern, this.section,
				this.tags == null ? new String[0] : this.tags.toArray(String[]::new),
				this.bodyText == null ? "" : this.bodyText);
	}

}
