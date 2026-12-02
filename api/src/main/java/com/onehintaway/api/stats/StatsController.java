package com.onehintaway.api.stats;

import com.onehintaway.api.common.Slugs;
import com.onehintaway.api.stats.StatsService.PostStats;
import com.onehintaway.api.visitor.VisitorHasher;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** View and copy counters for a post, called by the site from the reader's browser. */
@RestController
@RequestMapping("/api/v1/posts/{slug}")
class StatsController {

	private final StatsService stats;

	private final VisitorHasher hasher;

	StatsController(StatsService stats, VisitorHasher hasher) {
		this.stats = stats;
		this.hasher = hasher;
	}

	@PostMapping("/views")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void view(@PathVariable @Pattern(regexp = Slugs.PATTERN) @Size(max = Slugs.MAX) String slug,
			HttpServletRequest request) {
		this.stats.countView(slug, this.hasher.visitor(request));
	}

	@PostMapping("/copies")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void copy(@PathVariable @Pattern(regexp = Slugs.PATTERN) @Size(max = Slugs.MAX) String slug,
			@RequestParam @Pattern(regexp = "java|python|cpp|javascript") String lang) {
		this.stats.countCopy(slug, lang);
	}

	@GetMapping("/stats")
	PostStats stats(@PathVariable @Pattern(regexp = Slugs.PATTERN) @Size(max = Slugs.MAX) String slug) {
		return this.stats.stats(slug);
	}

}
