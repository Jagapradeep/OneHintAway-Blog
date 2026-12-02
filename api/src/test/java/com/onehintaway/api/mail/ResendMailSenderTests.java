package com.onehintaway.api.mail;

import com.onehintaway.api.common.ApiException;
import org.junit.jupiter.api.Test;

import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

/** Checks the request Resend would receive, against a fake server: no email is sent. */
class ResendMailSenderTests {

	private final RestClient.Builder builder = RestClient.builder();

	private final MockRestServiceServer resend = MockRestServiceServer.bindTo(this.builder).build();

	private final ResendMailSender sender = new ResendMailSender(this.builder, "test-key",
			"One Hint Away <hello@onehintaway.com>");

	@Test
	void sendsOneEmailWithTheLinkAndTheKeyInTheHeader() {
		this.resend.expect(requestTo("https://api.resend.com/emails"))
			.andExpect(method(HttpMethod.POST))
			.andExpect(header("Authorization", "Bearer test-key"))
			.andExpect(jsonPath("$.from").value("One Hint Away <hello@onehintaway.com>"))
			.andExpect(jsonPath("$.to[0]").value("reader@example.com"))
			.andExpect(jsonPath("$.text", containsString("https://api.test/confirm?token=abc")))
			.andExpect(jsonPath("$.subject").value("Confirm your One Hint Away subscription"))
			.andExpect(jsonPath("$.html", containsString("Yes, subscribe me")))
			.andExpect(jsonPath("$.html", containsString("href=\"https://api.test/confirm?token=abc\"")))
			.andExpect(jsonPath("$.html", not(containsString("{{confirmUrl}}"))))
			.andRespond(withSuccess("{\"id\": \"1\"}", MediaType.APPLICATION_JSON));

		this.sender.sendConfirmation("reader@example.com", "https://api.test/confirm?token=abc");
		this.resend.verify();
	}

	@Test
	void theSignInEmailCarriesTheCodeAndNoLink() {
		this.resend.expect(requestTo("https://api.resend.com/emails"))
			.andExpect(jsonPath("$.to[0]").value("reader@example.com"))
			.andExpect(jsonPath("$.subject").value("042917 is your code to delete your account"))
			.andExpect(jsonPath("$.text", containsString("042917")))
			.andExpect(jsonPath("$.html", containsString(">042917</td>")))
			.andExpect(jsonPath("$.html", not(containsString("href=\"https://onehintaway.com/sign-in"))))
			.andExpect(jsonPath("$.html", not(containsString("{{"))))
			.andRespond(withSuccess("{\"id\": \"1\"}", MediaType.APPLICATION_JSON));
		this.resend.expect(requestTo("https://api.resend.com/emails"))
			.andExpect(jsonPath("$.subject").value("042917 is your One Hint Away sign-in code"))
			.andExpect(jsonPath("$.html", containsString("email-brand.png")))
			.andExpect(jsonPath("$.html", not(containsString("{{"))))
			.andRespond(withSuccess("{\"id\": \"2\"}", MediaType.APPLICATION_JSON));

		this.sender.sendSignInCode("reader@example.com", "042917", true);
		this.sender.sendSignInCode("reader@example.com", "042917", false);
		this.resend.verify();
	}

	@Test
	void anAlreadySubscribedAddressGetsAnUnsubscribeLink() {
		String url = "https://onehintaway.com/unsubscribe/#token=abc";
		this.resend.expect(requestTo("https://api.resend.com/emails"))
			.andExpect(jsonPath("$.subject").value("You're already subscribed to One Hint Away"))
			.andExpect(jsonPath("$.text", containsString(url)))
			.andExpect(jsonPath("$.html", containsString("href=\"" + url + "\"")))
			.andExpect(jsonPath("$.html", containsString(">Unsubscribe</a>")))
			.andExpect(jsonPath("$.html", containsString("email-brand.png")))
			.andExpect(jsonPath("$.html", not(containsString("{{"))))
			.andRespond(withSuccess("{\"id\": \"3\"}", MediaType.APPLICATION_JSON));
		this.sender.sendAlreadySubscribed("reader@example.com", url);
		this.resend.verify();
	}

	@Test
	void aRefusalFromResendBecomesA503() {
		this.resend.expect(requestTo("https://api.resend.com/emails")).andRespond(withStatus(HttpStatus.FORBIDDEN));

		assertThatThrownBy(() -> this.sender.sendConfirmation("reader@example.com", "https://api.test/x"))
			.isInstanceOfSatisfying(ApiException.Unavailable.class,
					(ex) -> assertThat(ex.status()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE));
	}

}
