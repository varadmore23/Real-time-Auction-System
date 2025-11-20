package com.auction.system.websocket;

import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

/**
 * WebSocket configuration for real-time auction updates
 * Note: Using simple broker for now. For multi-server Redis Pub/Sub,
 * consider implementing a custom Redis message publisher/listener.
 */
@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    @Override
    public void configureMessageBroker(MessageBrokerRegistry config) {
        // Enable simple broker for topic-based messaging
        // For distributed Redis Pub/Sub, we'll use RedisTemplate directly in services
        config.enableSimpleBroker("/topic", "/queue");
        
        // Set application prefix for client destinations
        config.setApplicationDestinationPrefixes("/app");
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        // Register STOMP endpoint at /ws
        registry.addEndpoint("/ws")
                .setAllowedOriginPatterns("*")
                .withSockJS();
        
        // Also register raw WebSocket endpoint
        registry.addEndpoint("/ws-raw")
                .setAllowedOriginPatterns("*");
    }
}
