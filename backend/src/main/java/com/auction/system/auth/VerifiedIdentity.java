package com.auction.system.auth;

/** What the identity provider vouches for. Never build one from request parameters. */
public record VerifiedIdentity(String uid, String email, boolean emailVerified, String displayName) {
}
