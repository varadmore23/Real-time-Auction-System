package com.auction.system.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.CrossOrigin;

import java.util.Map;

/**
 * Controller to provide API documentation and endpoints information
 */
@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "*")
public class ApiDocumentationController {
    
    @GetMapping("/docs/endpoints")
    public Map<String, Object> getApiEndpoints() {
        return Map.of(
            "userEndpoints", Map.of(
                "POST /api/users/firebase/register", "Create an account for a Firebase ID token",
                "POST /api/users/firebase/login", "Sign in with a Firebase ID token",
                "GET /api/users", "Get all users (admin)",
                "GET /api/users/{userId}", "Get user by ID",
                "GET /api/users/username/{username}", "Get user by username",
                "PUT /api/users/{userId}", "Update user",
                "DELETE /api/users/{userId}", "Delete user (admin)",
                "GET /api/users/{userId}/auctions", "Get user's auctions",
                "GET /api/users/{userId}/bids", "Get user's bids"
            ),
            "auctionEndpoints", Map.of(
                "GET /api/auctions", "Get all auctions",
                "GET /api/auctions/active", "Get active auctions",
                "GET /api/auctions/{auctionId}", "Get auction by ID",
                "GET /api/auctions/seller/{sellerId}", "Get auctions by seller",
                "POST /api/auctions", "Create new auction",
                "POST /api/auctions/{auctionId}/bids", "Place bid on auction",
                "GET /api/auctions/{auctionId}/bids", "Get bids for auction",
                "POST /api/auctions/{auctionId}/end", "End auction (admin)",
                "GET /api/auctions/status", "Get server status"
            ),
            "adminEndpoints", Map.of(
                "GET /api/admin/status", "Get comprehensive system status",
                "GET /api/admin/clock-sync", "Get clock synchronization status",
                "GET /api/admin/load-distribution", "Get load per server",
                "POST /api/admin/election/trigger", "Trigger coordinator election",
                "GET /api/admin/replication-lag", "Get replication lag per peer"
            ),
            "websocketEndpoints", Map.of(
                "WS /ws", "WebSocket connection for real-time updates",
                "Message: /app/bid", "Place a bid (needs a signed-in connection)",
                "Subscribe: /user/queue/bid-response", "Receive bid responses",
                "Subscribe: /user/queue/notifications", "Receive private notifications",
                "Subscribe: /topic/auctions", "Receive updates for all auctions",
                "Subscribe: /topic/auction/{auctionId}", "Receive updates for one auction"
            )
        );
    }
    
    @GetMapping("/docs/system-info")
    public Map<String, Object> getSystemInfo() {
        return Map.of(
            "systemName", "Real-Time Auction System",
            "version", "1.0.0",
            "description", "A real-time auction system with WebSocket updates, Redis Pub/Sub, and distributed coordination",
            "features", new String[]{
                "Distributed Architecture",
                "RMI Communication",
                "Two-Phase Commit Protocol",
                "Bully Election Algorithm",
                "Lamport Logical Clocks",
                "Real-time WebSocket Updates",
                "Redis Caching",
                "PostgreSQL Database",
                "Load Balancing with Nginx"
            },
            "servers", new String[]{
                "Server 1: http://localhost:8081",
                "Server 2: http://localhost:8082", 
                "Server 3: http://localhost:8083"
            },
            "frontend", "http://localhost"
        );
    }
    
    /** For load balancers and scripts: this node is up and answering. */
    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of("status", "UP");
    }
}
