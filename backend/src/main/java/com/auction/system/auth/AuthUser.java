package com.auction.system.auth;

import com.auction.system.exception.ApiException;
import com.auction.system.model.User;
import org.springframework.http.HttpStatus;

import java.util.UUID;

/**
 * The signed-in caller. Declare it as a controller parameter to require sign-in;
 * add {@link OptionalAuth} when anonymous callers are fine too (the value is then null).
 */
public record AuthUser(User user) {

    public UUID id() {
        return user.getId();
    }

    public boolean isAdmin() {
        return user.isAdmin();
    }

    public boolean canSee(String userId) {
        return isAdmin() || id().toString().equalsIgnoreCase(userId);
    }

    public void requireSelfOrAdmin(String userId) {
        if (!canSee(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only do this for your own account");
        }
    }

    public void requireAdmin() {
        if (!isAdmin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This needs an administrator account");
        }
    }
}
