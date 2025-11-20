package com.auction.system.dto;

/**
 * Request DTO for checking username availability and getting email
 */
public class UsernameCheckRequest {
    
    private String username;
    
    // Constructors
    public UsernameCheckRequest() {}
    
    public UsernameCheckRequest(String username) {
        this.username = username;
    }
    
    // Getters and Setters
    public String getUsername() {
        return username;
    }
    
    public void setUsername(String username) {
        this.username = username;
    }
}
