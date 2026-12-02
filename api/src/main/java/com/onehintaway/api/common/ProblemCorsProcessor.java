package com.onehintaway.api.common;

import java.io.IOException;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.cors.DefaultCorsProcessor;

/**
 * Spring's CORS checks, unchanged, with the refusal in the API's one error shape. A request
 * from an origin that isn't allowed (a preflight, or a call with a wrong Origin) is refused
 * before any interceptor or controller runs, and Spring's own answer is a plain-text
 * "Invalid CORS request". This sends the same 403 as problem JSON, with the CSRF wording.
 */
public final class ProblemCorsProcessor extends DefaultCorsProcessor {

	static final String DETAIL = "This request must come from the site's own pages";

	private final ObjectProvider<ProblemResponses> problems;

	public ProblemCorsProcessor(ObjectProvider<ProblemResponses> problems) {
		this.problems = problems;
	}

	@Override
	protected void rejectRequest(ServerHttpResponse response) throws IOException {
		// The DispatcherServlet binds the request to the thread before any handler mapping runs.
		if (!(RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attributes)) {
			super.rejectRequest(response);
			return;
		}
		response.setStatusCode(HttpStatus.FORBIDDEN);
		response.getHeaders().setContentType(MediaType.APPLICATION_PROBLEM_JSON);
		response.getBody().write(this.problems.getObject().body(attributes.getRequest(), HttpStatus.FORBIDDEN, DETAIL));
		response.flush();
	}

}
