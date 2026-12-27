package com.auction.system;

import com.auction.system.model.Auction;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpMethod;
import org.springframework.messaging.converter.MappingJackson2MessageConverter;
import org.springframework.messaging.simp.stomp.StompFrameHandler;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;

import java.lang.reflect.Type;
import java.net.URI;
import java.util.Map;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;

class LiveUpdatesTest extends IntegrationTest {

    @LocalServerPort int port;

    private StompSession connect(String as) throws Exception {
        WebSocketStompClient client = new WebSocketStompClient(new StandardWebSocketClient());
        client.setMessageConverter(new MappingJackson2MessageConverter());
        StompHeaders headers = new StompHeaders();
        if (as != null) {
            headers.add("Authorization", "Bearer test:" + as);
        }
        return client.connectAsync(URI.create("ws://localhost:" + port + "/ws"), new WebSocketHttpHeaders(), headers,
                new StompSessionHandlerAdapter() {}).get(5, TimeUnit.SECONDS);
    }

    private BlockingQueue<Map<String, Object>> listen(StompSession session, String destination) {
        BlockingQueue<Map<String, Object>> events = new LinkedBlockingQueue<>();
        session.subscribe(destination, new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return Map.class;
            }

            @Override
            @SuppressWarnings("unchecked")
            public void handleFrame(StompHeaders headers, Object payload) {
                events.add((Map<String, Object>) payload);
            }
        });
        return events;
    }

    @Test
    void bidsReachEveryoneAndTheOutbidPersonIsTold() throws Exception {
        Auction auction = liveAuction(register("seller"), "100");
        registerWithFunds("alice", "5000");
        registerWithFunds("bob", "5000");

        StompSession guest = connect(null);
        StompSession alice = connect("alice");
        StompSession bob = connect("bob");
        var room = listen(guest, "/topic/auction/" + auction.getId());
        var aliceNotices = listen(alice, "/user/queue/notifications");
        var bobReplies = listen(bob, "/user/queue/bid-response");
        Thread.sleep(500);

        call(HttpMethod.POST, "/api/auctions/" + auction.getId() + "/bids", "alice", Map.of("amount", 150));
        Map<String, Object> event = room.poll(5, TimeUnit.SECONDS);
        assertThat(event).containsEntry("type", "BID_UPDATE").containsEntry("currentPrice", 150.0);
        assertThat((Map<?, ?>) event.get("bid")).extracting("bidderName").isEqualTo("alice");

        bob.send("/app/bid", Map.of("auctionId", auction.getId(), "amount", 200));
        assertThat(bobReplies.poll(5, TimeUnit.SECONDS)).containsEntry("success", true);
        assertThat(room.poll(5, TimeUnit.SECONDS)).containsEntry("currentPrice", 200.0);
        assertThat(aliceNotices.poll(5, TimeUnit.SECONDS)).containsEntry("type", "OUTBID");
    }
}
