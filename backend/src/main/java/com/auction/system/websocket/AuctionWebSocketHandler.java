package com.auction.system.websocket;

import com.auction.system.model.Bid;
import com.auction.system.service.AuctionService;
import com.auction.system.service.LamportClockService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.annotation.SendToUser;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Controller;
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import java.math.BigDecimal;
import java.security.Principal;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * WebSocket endpoints and connection bookkeeping. Auction events themselves are sent by
 * {@link com.auction.system.realtime.RealtimeBroadcaster}.
 */
@Controller
public class AuctionWebSocketHandler {

    private static final Logger logger = LoggerFactory.getLogger(AuctionWebSocketHandler.class);

    @Autowired
    private SimpMessagingTemplate messagingTemplate;

    @Autowired
    private AuctionService auctionService;

    @Autowired
    private LamportClockService lamportClockService;

    private final Set<String> sessions = ConcurrentHashMap.newKeySet();

    /** Place a bid over the socket. The bidder is whoever authenticated the connection. */
    @MessageMapping("/bid")
    @SendToUser("/queue/bid-response")
    public Map<String, Object> handleBid(@Payload Map<String, Object> message, Principal principal) {
        Map<String, Object> response = new HashMap<>();
        try {
            if (principal == null) {
                throw new IllegalStateException("Please sign in to place a bid");
            }
            int timestamp = lamportClockService.incrementAndGet();
            Bid bid = auctionService.placeBid(
                    String.valueOf(message.get("auctionId")),
                    principal.getName(),
                    new BigDecimal(String.valueOf(message.get("amount"))),
                    timestamp);
            response.put("type", "BID_PLACED");
            response.put("success", true);
            response.put("bid", bid);
            response.put("logicalTimestamp", timestamp);
        } catch (Exception e) {
            logger.warn("WebSocket bid refused: {}", e.getMessage());
            response.put("type", "BID_ERROR");
            response.put("success", false);
            response.put("error", e.getMessage());
            response.put("logicalTimestamp", lamportClockService.getCurrentTime());
        }
        return response;
    }

    @EventListener
    public void onConnected(SessionConnectedEvent event) {
        sessions.add(StompHeaderAccessor.wrap(event.getMessage()).getSessionId());
    }

    @EventListener
    public void onDisconnected(SessionDisconnectEvent event) {
        sessions.remove(event.getSessionId());
    }

    /** Lets connected clients see which node serves them and that it is alive. */
    @Scheduled(fixedDelay = 10000)
    public void broadcastServerStatus() {
        if (sessions.isEmpty()) {
            return;
        }
        Map<String, Object> status = new HashMap<>(getStatistics());
        status.put("type", "SERVER_STATUS");
        status.put("serverTime", LocalDateTime.now());
        messagingTemplate.convertAndSend("/topic/server-status", status);
    }

    public int getActiveConnections() {
        return sessions.size();
    }

    public Map<String, Object> getStatistics() {
        Map<String, Object> stats = new HashMap<>();
        stats.put("activeConnections", sessions.size());
        stats.put("logicalClock", lamportClockService.getCurrentTime());
        return stats;
    }
}
