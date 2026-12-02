package com.onehintaway.api.reports;

import java.time.Clock;

import com.onehintaway.api.reports.CspReportParser.Violation;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Where readers' browsers report Content-Security-Policy violations.
 *
 * <p>The site's policy first runs in report-only mode: browsers block nothing, they only send
 * a note here for everything the policy would have blocked. Once the counts show the policy
 * is right, it is switched to enforcing (site/scripts/write-headers.mjs) and keeps reporting.
 *
 * <p>Both report formats end up as counted rows in {@code csp_reports} ({@link CspReportParser}
 * reads them, {@link CspReportRepository} counts them). Always 204: a browser does nothing with
 * the answer.
 */
@RestController
class CspReportController {

	private static final Logger log = LoggerFactory.getLogger(CspReportController.class);

	/** Bigger bodies are not reports. */
	private static final int MAX_BODY = 64 * 1024;

	private final CspReportParser parser;

	private final CspReportRepository repository;

	private final Clock clock;

	CspReportController(CspReportParser parser, CspReportRepository repository, Clock clock) {
		this.parser = parser;
		this.repository = repository;
		this.clock = clock;
	}

	@PostMapping(path = "/api/v1/csp-report")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void report(@RequestBody(required = false) String body) {
		if (body == null || body.length() > MAX_BODY) {
			return;
		}
		for (Violation v : this.parser.parse(body)) {
			if (this.repository.count(v, this.clock.instant())) {
				// A new kind of violation: worth a log line. Repeats are only counted.
				log.info("CSP report: {} would block {} on {}", v.directive(), v.blocked(), v.page());
			}
		}
	}

}
