package com.auction.system.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "users")
public class User {
    
    public static final String ADMIN_USERNAME = "admin";
    
    @Id
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;
    
    @Column(name = "username", nullable = false, unique = true)
    private String username;
    
    @Column(name = "email", nullable = false, unique = true)
    private String email;
    
    @JsonIgnore
    @Column(name = "firebase_uid", unique = true)
    private String firebaseUid;
    
    @JsonIgnore
    @Column(name = "password_hash")
    private String passwordHash;
    
    // @Enumerated(EnumType.STRING)
    // @Column(name = "role", nullable = false)
    // private UserRole role = UserRole.USER;
    
    @Column(name = "profile_image_url")
    private String profileImageUrl;
    
    @Column(name = "status", nullable = false)
    private String status = "ACTIVE"; // ACTIVE, INACTIVE, BANNED
    
    @Column(name = "suspended_until")
    private LocalDateTime suspendedUntil;
    
    @Column(name = "suspension_reason", columnDefinition = "TEXT")
    private String suspensionReason;
    
    @Column(name = "banned_at")
    private LocalDateTime bannedAt;
    
    // Seller verification fields
    @Column(name = "is_verified_seller", nullable = false)
    private Boolean isVerifiedSeller = false;
    
    @Column(name = "verification_status", length = 20)
    private String verificationStatus; // null until documents are submitted, then pending, verified, rejected
    
    @Column(name = "id_front_url", columnDefinition = "TEXT")
    private String idFrontUrl;
    
    @Column(name = "id_back_url", columnDefinition = "TEXT")
    private String idBackUrl;
    
    @Column(name = "selfie_with_id_url", columnDefinition = "TEXT")
    private String selfieWithIdUrl;
    
    @Column(name = "verification_notes", columnDefinition = "TEXT")
    private String verificationNotes;
    
    @Column(name = "verified_at")
    private LocalDateTime verifiedAt;
    
    @Column(name = "verified_by_admin_id")
    private UUID verifiedByAdminId;
    
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
    
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
    
    // Constructors
    public User() {}
    
    public User(String username, String email, String passwordHash) {
        this.username = username;
        this.email = email;
        this.passwordHash = passwordHash;
    }
    
    // JPA lifecycle callbacks
    @PrePersist
    protected void onCreate() {
        if (id == null) {
            id = UUID.randomUUID();
        }
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
        updatedAt = LocalDateTime.now();
    }
    
    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
    
    // Getters and Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    
    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }
    
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    
    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
    
    public String getFirebaseUid() { return firebaseUid; }
    public void setFirebaseUid(String firebaseUid) { this.firebaseUid = firebaseUid; }
    
    // public UserRole getRole() { return role; }
    // public void setRole(UserRole role) { this.role = role; }
    
    public String getProfileImageUrl() { return profileImageUrl; }
    public void setProfileImageUrl(String profileImageUrl) { this.profileImageUrl = profileImageUrl; }
    
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
    
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
    
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    
    public LocalDateTime getSuspendedUntil() { return suspendedUntil; }
    public void setSuspendedUntil(LocalDateTime suspendedUntil) { this.suspendedUntil = suspendedUntil; }
    
    public String getSuspensionReason() { return suspensionReason; }
    public void setSuspensionReason(String suspensionReason) { this.suspensionReason = suspensionReason; }
    
    public LocalDateTime getBannedAt() { return bannedAt; }
    public void setBannedAt(LocalDateTime bannedAt) { this.bannedAt = bannedAt; }
    
    // Verification getters and setters
    public Boolean getIsVerifiedSeller() { return isVerifiedSeller != null ? isVerifiedSeller : false; }
    public void setIsVerifiedSeller(Boolean isVerifiedSeller) { this.isVerifiedSeller = isVerifiedSeller; }
    
    public String getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(String verificationStatus) { this.verificationStatus = verificationStatus; }
    
    public String getIdFrontUrl() { return idFrontUrl; }
    public void setIdFrontUrl(String idFrontUrl) { this.idFrontUrl = idFrontUrl; }
    
    public String getIdBackUrl() { return idBackUrl; }
    public void setIdBackUrl(String idBackUrl) { this.idBackUrl = idBackUrl; }
    
    public String getSelfieWithIdUrl() { return selfieWithIdUrl; }
    public void setSelfieWithIdUrl(String selfieWithIdUrl) { this.selfieWithIdUrl = selfieWithIdUrl; }
    
    public String getVerificationNotes() { return verificationNotes; }
    public void setVerificationNotes(String verificationNotes) { this.verificationNotes = verificationNotes; }
    
    public LocalDateTime getVerifiedAt() { return verifiedAt; }
    public void setVerifiedAt(LocalDateTime verifiedAt) { this.verifiedAt = verifiedAt; }
    
    public UUID getVerifiedByAdminId() { return verifiedByAdminId; }
    public void setVerifiedByAdminId(UUID verifiedByAdminId) { this.verifiedByAdminId = verifiedByAdminId; }
    
    /**
     * Check if user is currently suspended
     */
    public boolean isSuspended() {
        return suspendedUntil != null && LocalDateTime.now().isBefore(suspendedUntil);
    }
    
    /**
     * Check if user can perform actions (not banned or suspended)
     */
    /** The admin is the account holding the reserved username "admin". */
    @JsonIgnore
    public boolean isAdmin() {
        return ADMIN_USERNAME.equals(username);
    }
    
    public boolean canPerformActions() {
        if ("BANNED".equals(status)) {
            return false;
        }
        return !isSuspended();
    }
    
    @Override
    public String toString() {
        return "User{" +
                "id=" + id +
                ", username='" + username + '\'' +
                ", email='" + email + '\'' +
                '}';
    }
}