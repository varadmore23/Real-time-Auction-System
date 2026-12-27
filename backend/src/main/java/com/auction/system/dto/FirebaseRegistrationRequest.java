package com.auction.system.dto;

import jakarta.validation.constraints.NotBlank;

/**
 * Finishes registration for someone who already signed up with Firebase. Who they are comes
 * from the ID token alone.
 *
 * @param autoRename pick a free username when the requested one is taken (for Google sign-ups,
 *                   where the name is only a suggestion)
 */
public record FirebaseRegistrationRequest(
        @NotBlank(message = "Sign-in token is required") String idToken,
        @NotBlank(message = "Enter a username") String username,
        boolean autoRename) {
}
