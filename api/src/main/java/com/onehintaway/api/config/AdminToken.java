package com.onehintaway.api.config;

import com.onehintaway.api.common.ApiException;
import com.onehintaway.api.common.Tokens;

import org.springframework.stereotype.Component;

/**
 * The shared secret for admin calls (the posts sync from CI). A blank {@code ADMIN_TOKEN}
 * switches admin calls off (503) rather than leaving them open.
 */
@Component
public class AdminToken {

	private final String token;

	AdminToken(AppProperties props) {
		this.token = props.adminToken();
	}

	/**
	 * @param authorization the request's Authorization header, may be null
	 * @throws ApiException.Unavailable when no admin token is configured
	 * @throws ApiException.Unauthorized when the header isn't {@code Bearer <token>}
	 */
	public void require(String authorization) {
		if (this.token == null || this.token.isBlank()) {
			throw new ApiException.Unavailable("Posts sync is switched off");
		}
		// Constant time, so response times don't leak how much of a guess was right.
		if (!Tokens.constantTimeEquals("Bearer " + this.token, authorization)) {
			throw new ApiException.Unauthorized(null);
		}
	}

}
