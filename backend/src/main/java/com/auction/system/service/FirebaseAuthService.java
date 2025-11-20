package com.auction.system.service;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Service for Firebase authentication operations
 * IMPORTANT: Firebase is used ONLY for authentication (Identity Provider)
 * NO Firestore or Realtime Database usage - all data stored in PostgreSQL
 */
@Service
public class FirebaseAuthService {
    
    private static final Logger logger = LoggerFactory.getLogger(FirebaseAuthService.class);
    
    /**
     * Verify a Firebase ID token
     * @param idToken The Firebase ID token from the client
     * @return FirebaseToken containing user info (uid, email, etc.)
     * @throws FirebaseAuthException if token is invalid
     */
    public FirebaseToken verifyIdToken(String idToken) throws FirebaseAuthException {
        try {
            FirebaseToken decodedToken = FirebaseAuth.getInstance().verifyIdToken(idToken);
            logger.debug("Firebase token verified for UID: {}", decodedToken.getUid());
            return decodedToken;
        } catch (FirebaseAuthException e) {
            logger.error("Failed to verify Firebase token", e);
            throw e;
        }
    }
    
    /**
     * Extract UID from Firebase token
     * @param idToken The Firebase ID token
     * @return Firebase UID
     */
    public String getUidFromToken(String idToken) throws FirebaseAuthException {
        FirebaseToken token = verifyIdToken(idToken);
        return token.getUid();
    }
    
    /**
     * Extract email from Firebase token
     * @param idToken The Firebase ID token
     * @return User email
     */
    public String getEmailFromToken(String idToken) throws FirebaseAuthException {
        FirebaseToken token = verifyIdToken(idToken);
        return token.getEmail();
    }
}
