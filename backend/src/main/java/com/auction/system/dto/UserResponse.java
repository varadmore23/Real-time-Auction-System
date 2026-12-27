package com.auction.system.dto;

import com.auction.system.config.JacksonConfig;
import com.auction.system.model.User;

public class UserResponse {
    
    private String id;
    private String username;
    private String email;
    private String role;
    private String status;
    private String suspendedUntil;
    private String profileImageUrl;
    private String createdAt;
    private String updatedAt;
    
    // Verification fields
    private Boolean isVerifiedSeller;
    private String verificationStatus;
    private String idFrontUrl;
    private String idBackUrl;
    private String selfieWithIdUrl;
    private String verificationNotes;
    private String verifiedAt;
    private String verifiedByAdminId;
    
    public UserResponse() {}
    
    public UserResponse(User user) {
        this.id = user.getId().toString();
        this.username = user.getUsername();
        this.email = user.getEmail();
        this.role = user.isAdmin() ? "ADMIN" : "USER";
        this.status = user.getStatus();
        this.suspendedUntil = JacksonConfig.toUtcString(user.getSuspendedUntil());
        this.profileImageUrl = user.getProfileImageUrl();
        this.createdAt = JacksonConfig.toUtcString(user.getCreatedAt());
        this.updatedAt = JacksonConfig.toUtcString(user.getUpdatedAt());
        
        // Verification fields
        this.isVerifiedSeller = user.getIsVerifiedSeller();
        this.verificationStatus = user.getVerificationStatus();
        this.idFrontUrl = user.getIdFrontUrl();
        this.idBackUrl = user.getIdBackUrl();
        this.selfieWithIdUrl = user.getSelfieWithIdUrl();
        this.verificationNotes = user.getVerificationNotes();
        this.verifiedAt = JacksonConfig.toUtcString(user.getVerifiedAt());
        this.verifiedByAdminId = user.getVerifiedByAdminId() != null ? user.getVerifiedByAdminId().toString() : null;
    }
    
    /** What other people may see: no e-mail address and no identity documents. */
    public static UserResponse publicView(User user) {
        UserResponse response = new UserResponse();
        response.id = user.getId().toString();
        response.username = user.getUsername();
        response.role = user.isAdmin() ? "ADMIN" : "USER";
        response.profileImageUrl = user.getProfileImageUrl();
        response.createdAt = JacksonConfig.toUtcString(user.getCreatedAt());
        response.isVerifiedSeller = user.getIsVerifiedSeller();
        return response;
    }
    
    public String getId() {
        return id;
    }
    
    public void setId(String id) {
        this.id = id;
    }
    
    public String getUsername() {
        return username;
    }
    
    public void setUsername(String username) {
        this.username = username;
    }
    
    public String getEmail() {
        return email;
    }
    
    public void setEmail(String email) {
        this.email = email;
    }
    
    public String getRole() {
        return role;
    }
    
    public String getStatus() {
        return status;
    }
    
    public String getSuspendedUntil() {
        return suspendedUntil;
    }
    
    public String getProfileImageUrl() {
        return profileImageUrl;
    }
    
    public void setProfileImageUrl(String profileImageUrl) {
        this.profileImageUrl = profileImageUrl;
    }
    
    public String getCreatedAt() {
        return createdAt;
    }
    
    public void setCreatedAt(String createdAt) {
        this.createdAt = createdAt;
    }
    
    public String getUpdatedAt() {
        return updatedAt;
    }
    
    public void setUpdatedAt(String updatedAt) {
        this.updatedAt = updatedAt;
    }
    
    // Verification getters and setters
    public Boolean getIsVerifiedSeller() {
        return isVerifiedSeller;
    }
    
    public void setIsVerifiedSeller(Boolean isVerifiedSeller) {
        this.isVerifiedSeller = isVerifiedSeller;
    }
    
    public String getVerificationStatus() {
        return verificationStatus;
    }
    
    public void setVerificationStatus(String verificationStatus) {
        this.verificationStatus = verificationStatus;
    }
    
    public String getIdFrontUrl() {
        return idFrontUrl;
    }
    
    public void setIdFrontUrl(String idFrontUrl) {
        this.idFrontUrl = idFrontUrl;
    }
    
    public String getIdBackUrl() {
        return idBackUrl;
    }
    
    public void setIdBackUrl(String idBackUrl) {
        this.idBackUrl = idBackUrl;
    }
    
    public String getSelfieWithIdUrl() {
        return selfieWithIdUrl;
    }
    
    public void setSelfieWithIdUrl(String selfieWithIdUrl) {
        this.selfieWithIdUrl = selfieWithIdUrl;
    }
    
    public String getVerificationNotes() {
        return verificationNotes;
    }
    
    public void setVerificationNotes(String verificationNotes) {
        this.verificationNotes = verificationNotes;
    }
    
    public String getVerifiedAt() {
        return verifiedAt;
    }
    
    public void setVerifiedAt(String verifiedAt) {
        this.verifiedAt = verifiedAt;
    }
    
    public String getVerifiedByAdminId() {
        return verifiedByAdminId;
    }
    
    public void setVerifiedByAdminId(String verifiedByAdminId) {
        this.verifiedByAdminId = verifiedByAdminId;
    }
}
