package com.auction.system.auth;

import com.auction.system.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.Optional;

/** Maps an {@code Authorization: Bearer <token>} header to a registered user. */
@Service
public class AuthService {

    private static final Logger logger = LoggerFactory.getLogger(AuthService.class);
    private static final String BEARER = "Bearer ";

    private final TokenVerifier tokenVerifier;
    private final UserRepository userRepository;

    public AuthService(TokenVerifier tokenVerifier, UserRepository userRepository) {
        this.tokenVerifier = tokenVerifier;
        this.userRepository = userRepository;
    }

    public Optional<AuthUser> authenticate(String authorizationHeader) {
        if (authorizationHeader == null || !authorizationHeader.startsWith(BEARER)) {
            return Optional.empty();
        }
        try {
            VerifiedIdentity identity = tokenVerifier.verify(authorizationHeader.substring(BEARER.length()).trim());
            // An unverified address proves nothing about who is calling.
            if (!identity.emailVerified()) {
                return Optional.empty();
            }
            return userRepository.findByFirebaseUid(identity.uid()).map(AuthUser::new);
        } catch (TokenVerifier.InvalidTokenException e) {
            logger.debug("Rejected bearer token: {}", e.getMessage());
            return Optional.empty();
        }
    }
}
