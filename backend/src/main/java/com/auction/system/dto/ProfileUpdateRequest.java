package com.auction.system.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** What people can change about themselves. The e-mail address belongs to the sign-in provider. */
public record ProfileUpdateRequest(
        @NotBlank(message = "Enter a username")
        @Size(min = 3, max = 50, message = "Username must be between 3 and 50 characters")
        String username) {
}
