package com.auction.system.dto;

import jakarta.validation.constraints.NotBlank;

/**
 * Request DTO for Firebase-based login
 * Can use either email or username
 */
public class FirebaseLoginRequest {
    
    @NotBlank(message = "ID token is required")
    private String idToken;
    
    // Optional: username for username-based login
    private String username;
    
    // Constructors
    public FirebaseLoginRequest() {}
    
    public FirebaseLoginRequest(String idToken) {
        this.idToken = idToken;
    }
    
    public FirebaseLoginRequest(String idToken, String username) {
        this.idToken = idToken;
        this.username = username;
    }
    
    // Getters and Setters
    public String getIdToken() {
        return idToken;
    }
    
    public void setIdToken(String idToken) {
        this.idToken = idToken;
    }
    
    public String getUsername() {
        return username;
    }
    
    public void setUsername(String username) {
        this.username = username;
    }
}
