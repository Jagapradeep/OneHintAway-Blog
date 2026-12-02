package com.onehintaway.api.common;

import java.net.URI;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * The one place an {@link ApiException} becomes an HTTP answer. The body has exactly the shape
 * Spring gives every other error here (validation, missing parameter, unknown path), so the
 * site reads one format for everything. Headers already set on the response (such as
 * {@code Cache-Control: no-store} on account paths) are kept.
 */
@RestControllerAdvice
class ApiExceptionHandler {

	@ExceptionHandler(ApiException.class)
	ResponseEntity<ProblemDetail> handle(ApiException ex, HttpServletRequest request) {
		ProblemDetail body = ProblemDetail.forStatusAndDetail(ex.status(), ex.getMessage());
		body.setInstance(URI.create(request.getRequestURI()));
		return ResponseEntity.status(ex.status()).body(body);
	}

}
