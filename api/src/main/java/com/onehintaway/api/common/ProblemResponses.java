package com.onehintaway.api.common;

import java.io.IOException;
import java.net.URI;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import tools.jackson.databind.json.JsonMapper;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Component;

/**
 * Writes a problem body from places that answer before any controller runs (the CSRF and
 * rate-limit interceptors, and {@link ProblemCorsProcessor}), so every error the API sends has the same shape as the ones
 * {@link ApiExceptionHandler} and Spring send: {@code application/problem+json} with
 * {@code status}, {@code title}, {@code detail} and {@code instance}.
 */
@Component
public class ProblemResponses {

	private final JsonMapper json;

	ProblemResponses(JsonMapper json) {
		this.json = json;
	}

	public void write(HttpServletRequest request, HttpServletResponse response, HttpStatus status, String detail)
			throws IOException {
		response.setStatus(status.value());
		response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
		response.getOutputStream().write(body(request, status, detail));
	}

	/** The problem body alone, for callers that set status and headers themselves. */
	public byte[] body(HttpServletRequest request, HttpStatus status, String detail) {
		ProblemDetail body = ProblemDetail.forStatusAndDetail(status, detail);
		body.setInstance(URI.create(request.getRequestURI()));
		return this.json.writeValueAsBytes(body);
	}

}
