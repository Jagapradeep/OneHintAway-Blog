package com.onehintaway.api;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.TreeMap;

import com.onehintaway.api.accounts.HumanCheck;
import com.onehintaway.api.mail.MailSender;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * The API's contract with the site, pinned down exactly: for one scripted walk through every
 * endpoint (successes and failures), the status, the headers the site relies on and the whole
 * body. The transcript must equal {@code src/test/resources/api-contract.txt} line for line.
 *
 * <p>This is the safety net for refactoring: moving code between controllers, services and
 * repositories must not change one byte the browser sees. When a change to the contract is
 * intended, run the test, check {@code target/api-contract.actual.txt} by eye, copy it over
 * the golden file, and change the site and the skill's API contract in the same commit.
 */
@SpringBootTest(properties = { "app.visitor-salt=test-salt", "app.admin-token=test-token",
		"app.cors-origins=https://onehintaway.com", "app.public-url=https://api.test",
		"app.site-url=https://onehintaway.com/", "app.rate.subscribe-per-hour=3", "app.rate.admin-per-minute=1000",
		"app.rate.link-per-hour=1000", "app.rate.link-per-email-per-hour=1000" })
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class ApiContractTests {

	private static final String SITE = "https://onehintaway.com";

	private static final String COOKIE = "__Host-ohw_session";

	private static final List<String> HEADERS = List.of(HttpHeaders.CONTENT_TYPE, HttpHeaders.CACHE_CONTROL,
			HttpHeaders.LOCATION, HttpHeaders.RETRY_AFTER, HttpHeaders.SET_COOKIE,
			HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS,
			HttpHeaders.ACCESS_CONTROL_ALLOW_METHODS, HttpHeaders.ACCESS_CONTROL_ALLOW_HEADERS,
			HttpHeaders.ACCESS_CONTROL_MAX_AGE);

	@Autowired
	private MockMvc mvc;

	@Autowired
	private JdbcClient jdbc;

	@Autowired
	private JsonMapper json;

	@MockitoBean
	private MailSender mail;

	@MockitoBean
	private HumanCheck human;

	private final StringBuilder transcript = new StringBuilder();

	/** Every call comes from a new address, so rate limits only show where a test asks for them. */
	private int address = 1;

	private boolean fixedAddress;

	@Test
	void everyEndpointAnswersExactlyAsTheSiteExpects() throws Exception {
		when(this.human.passed(any(), any())).thenReturn(true);
		this.jdbc.sql("truncate table users, login_tokens, sessions, progress, posts, subscribers, post_views, code_copies, csp_reports")
			.update();

		section("posts sync");
		String posts = """
				[{"slug": "kadane", "number": 12, "title": "Kadane's algorithm", "pattern": "Kadane's algorithm",
				  "section": "Arrays and hashing", "tags": ["kadane", "arrays"], "bodyText": "Drop the running sum below zero."},
				 {"slug": "sliding-window", "number": 8, "title": "Sliding window", "pattern": "Sliding window",
				  "section": "Arrays and hashing", "bodyText": "Grow the window, shrink it while the budget is broken."}]
				""";
		call(put("/api/v1/admin/posts").contentType(MediaType.APPLICATION_JSON).content(posts));
		call(put("/api/v1/admin/posts").header(HttpHeaders.AUTHORIZATION, "Bearer wrong")
			.contentType(MediaType.APPLICATION_JSON)
			.content(posts));
		call(admin(put("/api/v1/admin/posts")).content("[]"));
		call(admin(put("/api/v1/admin/posts")).content("[{\"slug\": \"Bad Slug\", \"number\": 1}]"));
		call(admin(put("/api/v1/admin/posts")).content(posts));

		section("views, copies, stats");
		call(post("/api/v1/posts/kadane/views").header("User-Agent", "Firefox"));
		call(post("/api/v1/posts/kadane/views").header("User-Agent", "Firefox"));
		call(post("/api/v1/posts/no-such-post/views"));
		call(post("/api/v1/posts/Not_A_Slug/views"));
		call(post("/api/v1/posts/kadane/copies").param("lang", "java"));
		call(post("/api/v1/posts/kadane/copies").param("lang", "ruby"));
		call(post("/api/v1/posts/kadane/copies"));
		call(get("/api/v1/posts/kadane/stats").header(HttpHeaders.ORIGIN, SITE));
		call(get("/api/v1/posts/sliding-window/stats"));
		call(get("/api/v1/posts/no-such-post/stats"));

		section("search");
		call(get("/api/v1/search").param("q", "slid").header(HttpHeaders.ORIGIN, SITE));
		call(get("/api/v1/search").param("q", "budget"));
		call(get("/api/v1/search").param("q", "quicksort"));
		call(get("/api/v1/search").param("q", " "));
		call(get("/api/v1/search").param("q", "x".repeat(101)));
		call(get("/api/v1/search"));

		section("cors");
		call(options("/api/v1/search").header(HttpHeaders.ORIGIN, SITE)
			.header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET"));
		call(options("/api/v1/search").header(HttpHeaders.ORIGIN, "https://evil.example")
			.header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET"));
		call(post("/api/v1/auth/sign-out").header(HttpHeaders.ORIGIN, "https://evil.example").header("X-OHW-CSRF", "1"));
		call(options("/api/v1/auth/code").header(HttpHeaders.ORIGIN, SITE)
			.header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST")
			.header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "content-type,x-ohw-csrf"));
		call(options("/api/v1/csp-report").header(HttpHeaders.ORIGIN, "null")
			.header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST"));

		section("newsletter");
		call(post("/api/v1/subscribers").contentType(MediaType.APPLICATION_JSON).content("{\"email\": \"fan@example.com\"}"));
		call(post("/api/v1/subscribers").contentType(MediaType.APPLICATION_JSON).content("{\"email\": \"not an email\"}"));
		call(post("/api/v1/subscribers").contentType(MediaType.APPLICATION_JSON).content("{}"));
		String token = this.jdbc.sql("select token from subscribers").query(String.class).single();
		call(get("/api/v1/subscribers/confirm").param("token", token));
		call(get("/api/v1/subscribers/confirm").param("token", "nope"));
		call(get("/api/v1/subscribers/confirm"));
		call(post("/api/v1/subscribers").contentType(MediaType.APPLICATION_JSON).content("{\"email\": \"fan@example.com\"}"));
		call(post("/api/v1/subscribers/unsubscribe").contentType(MediaType.APPLICATION_JSON)
			.content("{\"token\": \"" + token + "\"}"));
		call(post("/api/v1/subscribers/unsubscribe").contentType(MediaType.APPLICATION_JSON).content("{\"token\": \"short\"}"));
		note("rate limit: a fourth sign-up in the hour from one address");
		this.fixedAddress = true;
		for (int i = 0; i < 3; i++) {
			this.mvc.perform(post("/api/v1/subscribers").with(fromAddress())
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\": \"r" + i + "@example.com\"}"));
		}
		call(post("/api/v1/subscribers").contentType(MediaType.APPLICATION_JSON).content("{\"email\": \"r9@example.com\"}"));
		this.fixedAddress = false;

		section("sign in");
		call(post("/api/v1/auth/code").contentType(MediaType.APPLICATION_JSON).content("{\"email\": \"reader@example.com\"}"));
		call(site(post("/api/v1/auth/code")).header(HttpHeaders.ORIGIN, "https://evil.example")
			.content("{\"email\": \"reader@example.com\"}"));
		call(site(post("/api/v1/auth/code")).content("{\"email\": \"not an email\"}"));
		call(site(post("/api/v1/auth/code")).content("{}"));
		call(site(post("/api/v1/auth/code")).content("{\"purpose\": \"delete\"}"));
		call(site(post("/api/v1/auth/code")).content("{\"email\": \"Reader@Example.com\"}"));
		String code = lastCode("reader@example.com", false);
		call(site(post("/api/v1/auth/session")).content("{\"email\": \"reader@example.com\", \"code\": \"12345\"}"));
		call(site(post("/api/v1/auth/session")).content("{\"email\": \"reader@example.com\", \"code\": \""
				+ (code.equals("000000") ? "111111" : "000000") + "\"}"));
		MockHttpServletResponse signedIn = call(
				site(post("/api/v1/auth/session")).content("{\"email\": \"reader@example.com\", \"code\": \"" + code + "\"}"));
		String session = signedIn.getCookie(COOKIE).getValue();
		call(get("/api/v1/auth/me").header(HttpHeaders.ORIGIN, SITE));
		call(withSession(get("/api/v1/auth/me"), session));

		section("progress");
		call(withSession(get("/api/v1/progress"), session));
		call(withSession(site(put("/api/v1/progress/kadane")), session));
		call(withSession(site(put("/api/v1/progress/kadane")), session));
		call(withSession(site(put("/api/v1/progress/no-such-post")), session));
		call(withSession(put("/api/v1/progress/kadane"), session));
		call(withSession(get("/api/v1/progress"), session));
		call(withSession(site(delete("/api/v1/progress/kadane")), session));
		call(site(put("/api/v1/progress/kadane")));

		section("newsletter for a signed-in reader");
		call(withSession(get("/api/v1/subscribers/me"), session));
		call(withSession(site(put("/api/v1/subscribers/me")), session));
		call(withSession(get("/api/v1/subscribers/me"), session));
		call(withSession(site(delete("/api/v1/subscribers/me")), session));
		call(get("/api/v1/subscribers/me"));

		section("delete account and sign out");
		call(withSession(site(post("/api/v1/auth/code")).content("{\"purpose\": \"delete\"}"), session));
		String deleteCode = lastCode("reader@example.com", true);
		this.jdbc.sql("update sessions set created_at = created_at - interval '1 hour'").update();
		call(withSession(site(delete("/api/v1/auth/account")), session));
		MockHttpServletResponse fresh = call(site(post("/api/v1/auth/session"))
			.content("{\"email\": \"reader@example.com\", \"code\": \"" + deleteCode + "\"}"));
		String freshSession = fresh.getCookie(COOKIE).getValue();
		call(withSession(site(post("/api/v1/auth/sign-out")), session));
		call(withSession(get("/api/v1/auth/me"), session));
		call(site(post("/api/v1/auth/sign-out")));
		call(site(post("/api/v1/auth/sign-out-everywhere")));
		call(withSession(site(delete("/api/v1/auth/account")), freshSession));
		call(withSession(get("/api/v1/auth/me"), freshSession));

		section("csp reports");
		call(post("/api/v1/csp-report").contentType("application/csp-report")
			.content("{\"csp-report\": {\"document-uri\": \"https://onehintaway.com/posts/kadane/\", "
					+ "\"effective-directive\": \"script-src-elem\", \"blocked-uri\": \"https://x.example/a.js?q=1\"}}"));
		call(post("/api/v1/csp-report").contentType("application/csp-report").content("not json"));
		call(post("/api/v1/csp-report"));

		section("health");
		call(get("/actuator/health/readiness"));
		call(get("/api/v1/nothing-here"));

		String actual = this.transcript.toString();
		Path out = Path.of("target", "api-contract.actual.txt");
		Files.createDirectories(out.getParent());
		Files.writeString(out, actual, StandardCharsets.UTF_8);
		String expected = golden();
		assertThat(actual).as("API contract changed: compare target/api-contract.actual.txt with "
				+ "src/test/resources/api-contract.txt").isEqualTo(expected);
	}

	// --- helpers ---

	private static String golden() throws IOException {
		Path file = Path.of("src", "test", "resources", "api-contract.txt");
		return Files.exists(file) ? Files.readString(file, StandardCharsets.UTF_8).replace("\r\n", "\n") : "";
	}

	private MockHttpServletRequestBuilder admin(MockHttpServletRequestBuilder request) {
		return request.header(HttpHeaders.AUTHORIZATION, "Bearer test-token").contentType(MediaType.APPLICATION_JSON);
	}

	/** A request from the site's own pages: Origin and the CSRF header. */
	private MockHttpServletRequestBuilder site(MockHttpServletRequestBuilder request) {
		return request.header(HttpHeaders.ORIGIN, SITE).header("X-OHW-CSRF", "1").contentType(MediaType.APPLICATION_JSON);
	}

	private MockHttpServletRequestBuilder withSession(MockHttpServletRequestBuilder request, String session) {
		return request.cookie(new jakarta.servlet.http.Cookie(COOKIE, session));
	}

	private org.springframework.test.web.servlet.request.RequestPostProcessor fromAddress() {
		String ip = this.fixedAddress ? "192.0.2.250" : "192.0.2." + (this.address++ % 240);
		return (request) -> {
			request.setRemoteAddr(ip);
			return request;
		};
	}

	private String lastCode(String email, boolean forDelete) {
		ArgumentCaptor<String> code = ArgumentCaptor.forClass(String.class);
		verify(this.mail, org.mockito.Mockito.atLeastOnce()).sendSignInCode(eq(email), code.capture(), eq(forDelete));
		List<String> all = code.getAllValues();
		return all.get(all.size() - 1);
	}

	private void section(String name) {
		this.transcript.append("\n=== ").append(name).append(" ===\n");
	}

	private void note(String text) {
		this.transcript.append("# ").append(text).append('\n');
	}

	private MockHttpServletResponse call(MockHttpServletRequestBuilder request) throws Exception {
		MvcResult result = this.mvc.perform(request.with(fromAddress())).andReturn();
		MockHttpServletResponse response = result.getResponse();
		var sent = result.getRequest();
		StringBuilder params = new StringBuilder();
		sent.getParameterMap().forEach((k, v) -> params.append(params.isEmpty() ? "?" : "&").append(k).append('=').append(String.join(",", v)));
		String query = params.toString().replaceAll("token=[A-Za-z0-9_-]{43}", "token=<token>");
		this.transcript.append("\n")
			.append(sent.getMethod())
			.append(' ')
			.append(sent.getRequestURI())
			.append(query.length() > 60 ? query.substring(0, 60) + "..." : query)
			.append(sent.getHeader(HttpHeaders.ORIGIN) == null ? "" : "  [origin " + sent.getHeader(HttpHeaders.ORIGIN) + "]")
			.append(sent.getCookies() == null ? "" : "  [cookie]")
			.append(sent.getHeader("X-OHW-CSRF") == null ? "" : "  [csrf]")
			.append("\n-> ")
			.append(response.getStatus())
			.append('\n');
		for (String name : HEADERS) {
			for (String value : response.getHeaders(name)) {
				this.transcript.append("   ").append(name).append(": ").append(mask(name, value)).append('\n');
			}
		}
		String body = response.getContentAsString(StandardCharsets.UTF_8);
		if (!body.isEmpty()) {
			this.transcript.append("   ").append(normalise(body)).append('\n');
		}
		return response;
	}

	/** Cookie values and wait times differ on every run; everything else must not. */
	private static String mask(String name, String value) {
		if (name.equals(HttpHeaders.SET_COOKIE)) {
			return value.replaceAll("=[A-Za-z0-9_-]{43};", "=<token>;")
				.replaceAll("Expires=[^;]+", "Expires=<date>");
		}
		if (name.equals(HttpHeaders.RETRY_AFTER)) {
			return "<seconds>";
		}
		if (name.equals(HttpHeaders.LOCATION)) {
			return value.replaceAll("token=[A-Za-z0-9_-]{43}", "token=<token>");
		}
		return value;
	}

	/** JSON with its keys sorted, so field order inside a record doesn't matter but every field does. */
	private String normalise(String body) {
		try {
			return this.json.writeValueAsString(sorted(this.json.readTree(body)));
		}
		catch (RuntimeException ex) {
			return body;
		}
	}

	private Object sorted(JsonNode node) {
		if (node.isObject()) {
			TreeMap<String, Object> map = new TreeMap<>();
			node.properties().forEach((e) -> map.put(e.getKey(), sorted(e.getValue())));
			return map;
		}
		if (node.isArray()) {
			return node.valueStream().map(this::sorted).toList();
		}
		return node;
	}

}
