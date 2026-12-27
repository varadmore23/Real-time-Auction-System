package com.auction.system.realtime;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import jakarta.annotation.PreDestroy;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Pushes live events to browsers on every node.
 *
 * Each node only knows the sockets connected to itself, so events travel through a Redis
 * channel and every node hands them to its own sockets. If Redis is unreachable the event
 * is still delivered to the sockets on this node.
 */
@Component
public class RealtimeBroadcaster {

    private static final Logger logger = LoggerFactory.getLogger(RealtimeBroadcaster.class);
    private static final String CHANNEL = "auction:events";

    private final SimpMessagingTemplate messaging;
    private final StringRedisTemplate redis;
    private final RedisConnectionFactory connectionFactory;
    private final ObjectMapper objectMapper;
    private volatile RedisMessageListenerContainer listener;

    public RealtimeBroadcaster(SimpMessagingTemplate messaging, StringRedisTemplate redis,
                               RedisConnectionFactory connectionFactory, ObjectMapper objectMapper) {
        this.messaging = messaging;
        this.redis = redis;
        this.connectionFactory = connectionFactory;
        this.objectMapper = objectMapper;
    }

    /** An event about one auction, seen by everyone watching it and by the auction list. */
    public void auctionEvent(String type, UUID auctionId, int logicalTimestamp, Map<String, Object> details) {
        Map<String, Object> event = new HashMap<>(details);
        event.put("type", type);
        event.put("auctionId", auctionId.toString());
        event.put("logicalTimestamp", logicalTimestamp);
        event.put("serverTime", LocalDateTime.now());
        send("/topic/auction/" + auctionId, null, event);
        send("/topic/auctions", null, event);
    }

    /** A private notification, delivered to every tab the user has open. */
    public void toUser(UUID userId, Map<String, Object> notification) {
        send("/queue/notifications", userId.toString(), notification);
    }

    private void send(String destination, String userId, Map<String, Object> payload) {
        Map<String, Object> envelope = new HashMap<>();
        envelope.put("destination", destination);
        envelope.put("userId", userId);
        envelope.put("payload", payload);
        try {
            String json = objectMapper.writeValueAsString(envelope);
            Long receivers = null;
            RedisMessageListenerContainer current = listener;
            if (current != null && current.isListening()) {
                try {
                    receivers = redis.convertAndSend(CHANNEL, json);
                } catch (Exception e) {
                    logger.warn("Redis publish failed, delivering to this node only: {}", e.getMessage());
                }
            }
            if (receivers == null || receivers == 0) {
                deliver(json);
            }
        } catch (Exception e) {
            logger.error("Failed to send live event to {}", destination, e);
        }
    }

    private void deliver(String json) {
        try {
            JsonNode envelope = objectMapper.readTree(json);
            String destination = envelope.get("destination").asText();
            Object payload = objectMapper.convertValue(envelope.get("payload"), Map.class);
            if (envelope.hasNonNull("userId")) {
                messaging.convertAndSendToUser(envelope.get("userId").asText(), destination, payload);
            } else {
                messaging.convertAndSend(destination, payload);
            }
        } catch (Exception e) {
            logger.error("Failed to deliver live event", e);
        }
    }

    /** Subscribes to Redis, and keeps trying so a node can start before Redis does. */
    @Scheduled(fixedDelay = 5000)
    public void ensureListening() {
        if (listener != null) {
            return;
        }
        RedisMessageListenerContainer container = new RedisMessageListenerContainer();
        try {
            container.setConnectionFactory(connectionFactory);
            container.addMessageListener(
                    (message, pattern) -> deliver(new String(message.getBody(), StandardCharsets.UTF_8)),
                    new ChannelTopic(CHANNEL));
            container.afterPropertiesSet();
            container.start();
            listener = container;
            logger.info("Listening for live events on Redis channel {}", CHANNEL);
        } catch (Exception e) {
            logger.warn("Redis is not reachable, live events stay on this node: {}", e.getMessage());
            stop(container);
        }
    }

    @PreDestroy
    void shutdown() {
        if (listener != null) {
            stop(listener);
        }
    }

    private void stop(RedisMessageListenerContainer container) {
        try {
            container.destroy();
        } catch (Exception e) {
            logger.debug("Could not stop Redis listener cleanly", e);
        }
    }
}
