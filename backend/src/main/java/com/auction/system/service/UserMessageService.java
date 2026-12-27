package com.auction.system.service;

import com.auction.system.model.UserMessage;
import com.auction.system.repository.UserMessageRepository;
import com.auction.system.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class UserMessageService {
    
    private static final Logger logger = LoggerFactory.getLogger(UserMessageService.class);
    
    @Autowired
    private UserMessageRepository messageRepository;
    
    /**
     * Create a message for a user
     */
    @Transactional
    public UserMessage createMessage(UUID userId, UUID adminId, UUID reportId, UUID auctionId,
                                     String messageType, String subject, String content, String status) {
        try {
            UserMessage message = new UserMessage(userId, adminId, reportId, auctionId, 
                                                 messageType, subject, content, status);
            UserMessage saved = messageRepository.save(message);
            logger.info("Created message for user {}: {}", userId, messageType);
            return saved;
        } catch (Exception e) {
            logger.error("Failed to create message for user {}", userId, e);
            throw new RuntimeException("Failed to create message: " + e.getMessage(), e);
        }
    }
    
    /**
     * Get all messages for a user
     */
    public List<UserMessage> getUserMessages(UUID userId) {
        return messageRepository.findByUserIdOrderByCreatedAtDesc(userId);
    }
    
    /**
     * Get unread messages for a user
     */
    public List<UserMessage> getUnreadMessages(UUID userId) {
        return messageRepository.findByUserIdAndReadOrderByCreatedAtDesc(userId, false);
    }
    
    /**
     * Mark message as read
     */
    @Transactional
    public UserMessage markAsRead(UUID messageId, UUID ownerId) {
        UserMessage message = messageRepository.findById(messageId)
            .filter(found -> found.getUserId().equals(ownerId))
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Message not found"));
        message.setRead(true);
        message.setReadAt(LocalDateTime.now());
        return messageRepository.save(message);
    }
    
    /**
     * Get unread message count for a user
     */
    public long getUnreadCount(UUID userId) {
        return messageRepository.countUnreadMessagesByUserId(userId);
    }
}

