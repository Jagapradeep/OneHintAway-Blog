package com.onehintaway.api.reports;

import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

import com.onehintaway.api.config.AppProperties;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import org.springframework.stereotype.Component;

/**
 * Reads a browser's CSP report body into violations worth counting. Browsers send two formats:
 * the older {@code report-uri} one ({@code application/csp-report}, one
 * {@code {"csp-report": {...}}}) and the Reporting API's ({@code application/reports+json}, a
 * list of {@code {"type": "csp-violation", "body": {...}}}).
 *
 * <p>Noise is dropped: reports about pages that aren't the site's, and reports caused by
 * browser extensions (their scripts and styles trip every site's policy). Addresses lose their
 * query and fragment, so no reader data ends up in the table.
 */
@Component
class CspReportParser {

	private static final Pattern DIRECTIVE = Pattern.compile("[a-z-]{3,40}");

	private static final Set<String> KEYWORDS = Set.of("inline", "eval", "data", "blob", "self", "wasm-eval",
			"trusted-types-policy", "trusted-types-sink");

	private static final List<String> EXTENSIONS = List.of("chrome-extension", "moz-extension",
			"safari-web-extension", "safari-extension", "ms-browser-extension");

	private final JsonMapper json;

	private final List<String> siteOrigins;

	CspReportParser(JsonMapper json, AppProperties props) {
		this.json = json;
		this.siteOrigins = props.origins();
	}

	/** One reported violation, cleaned: directive, what was blocked, and the site path it happened on. */
	record Violation(String directive, String blocked, String page) {
	}

	/** Both formats, leniently: anything that doesn't look like a report is skipped. */
	List<Violation> parse(String body) {
		List<Violation> found = new ArrayList<>();
		JsonNode root;
		try {
			root = this.json.readTree(body);
		}
		catch (JacksonException ex) {
			return found;
		}
		if (root.isArray()) {
			for (JsonNode report : root) {
				if ("csp-violation".equals(report.path("type").asString(""))) {
					JsonNode b = report.path("body");
					add(found, b.path("effectiveDirective").asString(""), b.path("blockedURL").asString(""),
							b.path("documentURL").asString(""), b.path("sourceFile").asString(""));
				}
			}
		}
		else if (root.has("csp-report")) {
			JsonNode b = root.path("csp-report");
			String directive = b.path("effective-directive").asString("");
			if (directive.isEmpty()) {
				directive = b.path("violated-directive").asString("").split(" ")[0];
			}
			add(found, directive, b.path("blocked-uri").asString(""), b.path("document-uri").asString(""),
					b.path("source-file").asString(""));
		}
		return found;
	}

	private void add(List<Violation> found, String directive, String blocked, String document, String source) {
		String page = sitePath(document);
		if (page == null || !DIRECTIVE.matcher(directive).matches() || fromExtension(blocked)
				|| fromExtension(source)) {
			return;
		}
		found.add(new Violation(directive, cleanBlocked(blocked), page));
	}

	private static boolean fromExtension(String url) {
		String lower = url.toLowerCase(Locale.ROOT);
		return EXTENSIONS.stream().anyMatch(lower::startsWith);
	}

	/** The page's path, only when the page is on the site; null for anything else. */
	private String sitePath(String document) {
		try {
			URI uri = URI.create(document);
			String origin = uri.getScheme() + "://" + uri.getRawAuthority();
			if (!this.siteOrigins.contains(origin)) {
				return null;
			}
			String path = uri.getRawPath() == null || uri.getRawPath().isEmpty() ? "/" : uri.getRawPath();
			return truncate(path, 200);
		}
		catch (RuntimeException ex) {
			return null;
		}
	}

	/** An address without its query or fragment, or a keyword such as inline. */
	private static String cleanBlocked(String blocked) {
		String value = blocked.strip();
		if (value.isEmpty()) {
			return "inline";
		}
		if (KEYWORDS.contains(value)) {
			return value;
		}
		int cut = value.length();
		for (char c : new char[] { '?', '#' }) {
			int at = value.indexOf(c);
			if (at >= 0) {
				cut = Math.min(cut, at);
			}
		}
		return truncate(value.substring(0, cut), 300);
	}

	private static String truncate(String value, int max) {
		return value.length() <= max ? value : value.substring(0, max);
	}

}
