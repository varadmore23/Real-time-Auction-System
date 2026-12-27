package com.auction.system.model;

import org.hibernate.annotations.Formula;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "auctions")
public class Auction {
    
    @Id
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;
    
    @Column(name = "title", nullable = false)
    private String title;
    
    @Column(name = "description", columnDefinition = "TEXT")
    private String description;
    
    @Column(name = "starting_price", nullable = false, precision = 10, scale = 2)
    private BigDecimal startingPrice;
    
    @Column(name = "current_price", nullable = false, precision = 10, scale = 2)
    private BigDecimal currentPrice;
    
    @Column(name = "end_time", nullable = false)
    private LocalDateTime endTime;
    
    @Column(name = "seller_id", nullable = false)
    private UUID sellerId;
    
    @Column(name = "status", nullable = false)
    private String status;
    
    @Column(name = "winner_id")
    private UUID winnerId;
    
    @Column(name = "winner_name")
    private String winnerName;
    
    @Column(name = "image_url")
    private String imageUrl;
    
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
    
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
    
    @Column(name = "locked_until")
    private LocalDateTime lockedUntil;
    
    @Column(name = "is_flagged", nullable = false)
    private Boolean isFlagged = false;
    
    @Column(name = "flagged_reason", columnDefinition = "TEXT")
    private String flaggedReason;
    
    @Column(name = "flagged_at")
    private LocalDateTime flaggedAt;
    
    @Column(name = "flagged_by_admin_id")
    private UUID flaggedByAdminId;
    
    // Image verification fields (non-breaking additions)
    @Column(name = "fraud_risk_score")
    private Integer fraudRiskScore;
    
    @Column(name = "reverse_matches", columnDefinition = "TEXT")
    private String reverseMatches; // JSON string
    
    @Column(name = "is_stock_image")
    private Boolean isStockImage = false;
    
    @Column(name = "is_duplicate")
    private Boolean isDuplicate = false;
    
    @Column(name = "image_validation_status", length = 20)
    private String imageValidationStatus = "pending"; // pending, approved, flagged, rejected
    
    @Column(name = "validated_at")
    private LocalDateTime validatedAt;
    
    @Column(name = "validated_by_admin_id")
    private UUID validatedByAdminId;
    
    @Column(name = "image_validation_notes", columnDefinition = "TEXT")
    private String imageValidationNotes;
    
    // Read-only details every auction view needs, computed by the database
    @Formula("(select count(*) from bids b where b.auction_id = id)")
    private Integer bidCount;
    
    @Formula("(select u.username from users u where u.id = seller_id)")
    private String sellerName;
    
    @Formula("(select u.is_verified_seller from users u where u.id = seller_id)")
    private Boolean sellerVerified;
    
    // Constructors
    public Auction() {}
    
    public Auction(String title, String description, BigDecimal startingPrice, LocalDateTime endTime, UUID sellerId) {
        this.title = title;
        this.description = description;
        this.startingPrice = startingPrice;
        this.currentPrice = startingPrice;
        this.endTime = endTime;
        this.sellerId = sellerId;
    }
    
    // JPA lifecycle callbacks
    @PrePersist
    protected void onCreate() {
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
    
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    
    public BigDecimal getStartingPrice() { return startingPrice; }
    public void setStartingPrice(BigDecimal startingPrice) { this.startingPrice = startingPrice; }
    
    public BigDecimal getCurrentPrice() { return currentPrice; }
    public void setCurrentPrice(BigDecimal currentPrice) { this.currentPrice = currentPrice; }
    
    public LocalDateTime getEndTime() { return endTime; }
    public void setEndTime(LocalDateTime endTime) { this.endTime = endTime; }
    
    public UUID getSellerId() { return sellerId; }
    public void setSellerId(UUID sellerId) { this.sellerId = sellerId; }
    
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    
    public UUID getWinnerId() { return winnerId; }
    public void setWinnerId(UUID winnerId) { this.winnerId = winnerId; }
    
    public String getWinnerName() { return winnerName; }
    public void setWinnerName(String winnerName) { this.winnerName = winnerName; }
    
    public String getImageUrl() { return imageUrl; }
    public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }
    
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
    
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
    
    public LocalDateTime getLockedUntil() { return lockedUntil; }
    public void setLockedUntil(LocalDateTime lockedUntil) { this.lockedUntil = lockedUntil; }
    
    public Boolean getIsFlagged() { return isFlagged != null ? isFlagged : false; }
    public void setIsFlagged(Boolean isFlagged) { this.isFlagged = isFlagged; }
    
    public String getFlaggedReason() { return flaggedReason; }
    public void setFlaggedReason(String flaggedReason) { this.flaggedReason = flaggedReason; }
    
    public LocalDateTime getFlaggedAt() { return flaggedAt; }
    public void setFlaggedAt(LocalDateTime flaggedAt) { this.flaggedAt = flaggedAt; }
    
    public UUID getFlaggedByAdminId() { return flaggedByAdminId; }
    public void setFlaggedByAdminId(UUID flaggedByAdminId) { this.flaggedByAdminId = flaggedByAdminId; }
    
    // Image verification getters and setters
    public Integer getFraudRiskScore() { return fraudRiskScore; }
    public void setFraudRiskScore(Integer fraudRiskScore) { this.fraudRiskScore = fraudRiskScore; }
    
    public String getReverseMatches() { return reverseMatches; }
    public void setReverseMatches(String reverseMatches) { this.reverseMatches = reverseMatches; }
    
    public Boolean getIsStockImage() { return isStockImage != null ? isStockImage : false; }
    public void setIsStockImage(Boolean isStockImage) { this.isStockImage = isStockImage; }
    
    public Boolean getIsDuplicate() { return isDuplicate != null ? isDuplicate : false; }
    public void setIsDuplicate(Boolean isDuplicate) { this.isDuplicate = isDuplicate; }
    
    public String getImageValidationStatus() { return imageValidationStatus != null ? imageValidationStatus : "pending"; }
    public void setImageValidationStatus(String imageValidationStatus) { this.imageValidationStatus = imageValidationStatus; }
    
    public LocalDateTime getValidatedAt() { return validatedAt; }
    public void setValidatedAt(LocalDateTime validatedAt) { this.validatedAt = validatedAt; }
    
    public UUID getValidatedByAdminId() { return validatedByAdminId; }
    public void setValidatedByAdminId(UUID validatedByAdminId) { this.validatedByAdminId = validatedByAdminId; }
    
    public String getImageValidationNotes() { return imageValidationNotes; }
    public void setImageValidationNotes(String imageValidationNotes) { this.imageValidationNotes = imageValidationNotes; }
    
    /**
     * Check if auction image is approved (required for auction to go live)
     */
    public boolean isImageApproved() {
        return "approved".equals(imageValidationStatus);
    }
    
    /**
     * Check if auction is currently locked
     */
    public boolean isLocked() {
        return lockedUntil != null && LocalDateTime.now().isBefore(lockedUntil);
    }
    
    @Override
    public String toString() {
        return "Auction{" +
                "id=" + id +
                ", title='" + title + '\'' +
                ", currentPrice=" + currentPrice +
                ", status='" + status + '\'' +
                ", endTime=" + endTime +
                '}';
    }
    
    public Integer getBidCount() { return bidCount == null ? 0 : bidCount; }
    
    public String getSellerName() { return sellerName; }
    
    public Boolean getSellerVerified() { return Boolean.TRUE.equals(sellerVerified); }
}
