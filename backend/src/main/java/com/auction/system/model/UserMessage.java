package com.auction.system.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "user_messages")
public class UserMessage {
    
    @Id
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;
    
    @Column(name = "user_id", nullable = false)
    private UUID userId;
    
    @Column(name = "admin_id")
    private UUID adminId;
    
    @Column(name = "report_id")
    private UUID reportId;
    
    @Column(name = "auction_id")
    private UUID auctionId;
    
    @Column(name = "message_type", nullable = false, length = 50)
    private String messageType; // REPORT_REVIEWED, REPORT_REJECTED, REPORT_ACCEPTED, etc.
    
    @Column(name = "subject", nullable = false)
    private String subject;
    
    @Column(name = "content", columnDefinition = "TEXT", nullable = false)
    private String content;
    
    @Column(name = "status", nullable = false, length = 20)
    private String status; // REVIEWED, REJECTED, ACCEPTED, etc.
    
    @Column(name = "read", nullable = false)
    private Boolean read = false;
    
    @Column(name = "read_at")
    private LocalDateTime readAt;
    
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
    
    // Constructors
    public UserMessage() {}
    
    public UserMessage(UUID userId, UUID adminId, UUID reportId, UUID auctionId, 
                     String messageType, String subject, String content, String status) {
        this.userId = userId;
        this.adminId = adminId;
        this.reportId = reportId;
        this.auctionId = auctionId;
        this.messageType = messageType;
        this.subject = subject;
        this.content = content;
        this.status = status;
        this.read = false;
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
    }
    
    // Getters and Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    
    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }
    
    public UUID getAdminId() { return adminId; }
    public void setAdminId(UUID adminId) { this.adminId = adminId; }
    
    public UUID getReportId() { return reportId; }
    public void setReportId(UUID reportId) { this.reportId = reportId; }
    
    public UUID getAuctionId() { return auctionId; }
    public void setAuctionId(UUID auctionId) { this.auctionId = auctionId; }
    
    public String getMessageType() { return messageType; }
    public void setMessageType(String messageType) { this.messageType = messageType; }
    
    public String getSubject() { return subject; }
    public void setSubject(String subject) { this.subject = subject; }
    
    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }
    
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    
    public Boolean getRead() { return read != null ? read : false; }
    public void setRead(Boolean read) { this.read = read; }
    
    public LocalDateTime getReadAt() { return readAt; }
    public void setReadAt(LocalDateTime readAt) { this.readAt = readAt; }
    
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}

