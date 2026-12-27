package com.auction.system;

import com.auction.system.auth.TokenVerifier;
import com.auction.system.auth.VerifiedIdentity;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.Base64;

/**
 * Stands in for Firebase. "test:alice" is Alice with a verified address,
 * "unverified:alice" is somebody claiming Alice's address without having proved it.
 * Unsigned Firebase-style JWTs are taken at their word, so browser tests can use the real sign-in form.
 */
public class FakeTokenVerifier implements TokenVerifier {

    @Override
    public VerifiedIdentity verify(String token) throws InvalidTokenException {
        String[] jwt = token.split("\\.", -1);
        if (jwt.length == 3) {
            try {
                JsonNode claims = new ObjectMapper().readTree(Base64.getUrlDecoder().decode(jwt[1]));
                return new VerifiedIdentity(claims.get("user_id").asText(), claims.get("email").asText(),
                        claims.get("email_verified").asBoolean(), null);
            } catch (Exception e) {
                throw new InvalidTokenException("Not a readable JWT", e);
            }
        }
        String[] parts = token.split(":", 2);
        if (parts.length != 2 || !(parts[0].equals("test") || parts[0].equals("unverified"))) {
            throw new InvalidTokenException("Not a test token", null);
        }
        return new VerifiedIdentity("uid-" + token, parts[1] + "@example.com", parts[0].equals("test"), parts[1]);
    }
}
