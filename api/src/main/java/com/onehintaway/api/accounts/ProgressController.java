package com.onehintaway.api.accounts;

import java.util.List;

import com.onehintaway.api.common.Slugs;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The posts a signed-in reader has marked as done. Every call needs the session cookie (401 otherwise). */
@RestController
@RequestMapping("/api/v1/progress")
class ProgressController {

	private final ProgressService progress;

	private final SessionCookie cookie;

	ProgressController(ProgressService progress, SessionCookie cookie) {
		this.progress = progress;
		this.cookie = cookie;
	}

	record Progress(List<String> done) {
	}

	@GetMapping
	Progress list(HttpServletRequest request, HttpServletResponse response) {
		return new Progress(this.progress.done(this.cookie.require(request, response)));
	}

	@PutMapping("/{slug}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void done(@PathVariable @Pattern(regexp = Slugs.PATTERN) @Size(max = Slugs.MAX) String slug,
			HttpServletRequest request, HttpServletResponse response) {
		this.progress.markDone(this.cookie.require(request, response), slug);
	}

	@DeleteMapping("/{slug}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void notDone(@PathVariable @Pattern(regexp = Slugs.PATTERN) @Size(max = Slugs.MAX) String slug,
			HttpServletRequest request, HttpServletResponse response) {
		this.progress.unmark(this.cookie.require(request, response), slug);
	}

}
