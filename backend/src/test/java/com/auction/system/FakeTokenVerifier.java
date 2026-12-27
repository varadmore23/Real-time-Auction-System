package com.auction.system;

import com.auction.system.auth.TokenVerifier;
import com.auction.system.auth.VerifiedIdentity;

/**
 * Stands in for Firebase. "test:alice" is Alice with a verified address,
 * "unverified:alice" is somebody claiming Alice's address without having proved it.
 */
public class FakeTokenVerifier implements TokenVerifier {

    @Override
    public VerifiedIdentity verify(String token) throws InvalidTokenException {
        String[] parts = token.split(":", 2);
        if (parts.length != 2 || !(parts[0].equals("test") || parts[0].equals("unverified"))) {
            throw new InvalidTokenException("Not a test token", null);
        }
        return new VerifiedIdentity("uid-" + token, parts[1] + "@example.com", parts[0].equals("test"), parts[1]);
    }
}
