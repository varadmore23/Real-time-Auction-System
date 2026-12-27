package com.auction.system.service;

import com.auction.system.auth.TokenVerifier;
import com.auction.system.auth.VerifiedIdentity;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;
import org.springframework.stereotype.Service;

/**
 * Verifies Firebase ID tokens. Firebase is only the identity provider;
 * all application data lives in PostgreSQL.
 */
@Service
public class FirebaseAuthService implements TokenVerifier {

    @Override
    public VerifiedIdentity verify(String idToken) throws InvalidTokenException {
        try {
            FirebaseToken token = FirebaseAuth.getInstance().verifyIdToken(idToken);
            return new VerifiedIdentity(token.getUid(), token.getEmail(), token.isEmailVerified(), token.getName());
        } catch (FirebaseAuthException | IllegalArgumentException e) {
            throw new InvalidTokenException("Firebase rejected the token", e);
        }
    }
}
