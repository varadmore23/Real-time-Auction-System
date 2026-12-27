package com.auction.system.auth;

/** Turns a bearer token into an identity. Production uses Firebase; tests supply their own. */
public interface TokenVerifier {

    VerifiedIdentity verify(String token) throws InvalidTokenException;

    class InvalidTokenException extends Exception {
        public InvalidTokenException(String message, Throwable cause) {
            super(message, cause);
        }
    }
}
