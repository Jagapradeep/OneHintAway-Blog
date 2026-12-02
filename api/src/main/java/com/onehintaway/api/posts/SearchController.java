package com.onehintaway.api.posts;

import java.util.List;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** The header search box. Ranking rules are in {@link SearchService}. */
@RestController
class SearchController {

	private final SearchService search;

	SearchController(SearchService search) {
		this.search = search;
	}

	@GetMapping("/api/v1/search")
	List<SearchHit> search(@RequestParam @NotBlank @Size(max = 100) String q) {
		return this.search.search(q);
	}

}
