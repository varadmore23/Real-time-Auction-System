package com.auction.system.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.util.Map;

/**
 * Service for publishing real-time notifications via Redis Pub/Sub
 * This enables cross-server real-time updates
 */
@Service
public class RedisNotificationService {
    
    private static final Logger logger = LoggerFactory.getLogger(RedisNotificationService.class);
    
    @Autowired
    private RedisTemplate<String, Object> redisTemplate;
    
    @Autowired
    private SimpMessagingTemplate messagingTemplate;
    
    @Autowired
    private ObjectMapper objectMapper;
    
    private static final String NOTIFICATION_CHANNEL = "auction:notifications";
    
    /**
     * Publish notification to Redis channel for cross-server distribution
     */
    public void publishNotification(String type, Map<String, Object> data) {
        try {
            Map<String, Object> notification = Map.of(
                "type", type,
                "data", data,
                "timestamp", System.currentTimeMillis()
            );
            
            // Publish to Redis channel
            redisTemplate.convertAndSend(NOTIFICATION_CHANNEL, notification);
            
            // Also send via WebSocket for immediate local delivery
            messagingTemplate.convertAndSend("/topic/notifications", notification);
            
            logger.debug("Published notification: {} to Redis channel", type);
        } catch (Exception e) {
            logger.error("Failed to publish notification to Redis", e);
            // Fallback to direct WebSocket only
            try {
                Map<String, Object> notification = Map.of(
                    "type", type,
                    "data", data,
                    "timestamp", System.currentTimeMillis()
                );
                messagingTemplate.convertAndSend("/topic/notifications", notification);
            } catch (Exception ex) {
                logger.error("Failed to send notification via WebSocket", ex);
            }
        }
    }
    
    /**
     * Publish auction update notification
     */
    public void publishAuctionUpdate(String auctionId, Map<String, Object> auctionData) {
        Map<String, Object> data = Map.of(
            "auctionId", auctionId,
            "auction", auctionData
        );
        publishNotification("AUCTION_UPDATE", data);
    }
    
    /**
     * Publish bid update notification
     */
    public void publishBidUpdate(String auctionId, Map<String, Object> bidData) {
        Map<String, Object> data = Map.of(
            "auctionId", auctionId,
            "bid", bidData
        );
        publishNotification("BID_UPDATE", data);
    }
    
    /**
     * Publish user notification
     */
    public void publishUserNotification(String userId, Map<String, Object> notificationData) {
        Map<String, Object> data = Map.of(
            "userId", userId,
            "notification", notificationData
        );
        publishNotification("USER_NOTIFICATION", data);
    }
}

