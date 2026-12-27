package com.auction.system;

import com.auction.system.model.Auction;
import com.auction.system.model.User;
import com.auction.system.service.AuctionService;
import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;

class BiddingTest extends IntegrationTest {

    @Autowired AuctionService auctionService;

    private ResponseEntity<JsonNode> bid(String as, Auction auction, Object amount) {
        return call(HttpMethod.POST, "/api/auctions/" + auction.getId() + "/bids", as, Map.of("amount", amount));
    }

    @Test
    void theBidderIsTheSignedInUserWhateverTheBodySays() {
        User seller = register("seller");
        User alice = registerWithFunds("alice", "5000");
        User bob = registerWithFunds("bob", "5000");
        Auction auction = liveAuction(seller, "100");

        var response = call(HttpMethod.POST, "/api/auctions/" + auction.getId() + "/bids", "alice",
                Map.of("amount", 150, "bidderId", bob.getId()));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody().get("bidderId").asText()).isEqualTo(alice.getId().toString());
        assertThat(auctionService.getAuction(auction.getId().toString()).getCurrentPrice()).isEqualByComparingTo("150");
    }

    @Test
    void anonymousBidsAreRefused() {
        Auction auction = liveAuction(register("seller"), "100");
        assertThat(bid(null, auction, 150).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void rejectedBidsExplainWhyAndAreKeptForTheAdmin() {
        User seller = registerWithFunds("seller", "5000");
        registerWithFunds("alice", "300");
        Auction auction = liveAuction(seller, "100");

        assertThat(bid("alice", auction, 100).getBody().get("message").asText()).contains("higher than the current price");
        assertThat(bid("alice", auction, 1101).getBody().get("message").asText()).contains("₹1000");
        assertThat(bid("seller", auction, 150).getBody().get("message").asText()).contains("your own auction");
        assertThat(bid("alice", auction, 301).getBody().get("error").asText()).isEqualTo("INSUFFICIENT_FUNDS");
        assertThat(bid("boss", auction, 150).getBody().get("message").asText()).contains("Admin cannot");

        assertThat(jdbc.queryForObject("SELECT count(*) FROM failed_bids", Integer.class)).isEqualTo(5);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM bids", Integer.class)).isZero();
    }

    @Test
    void moneyBehindOneLeadingBidCannotBackAnother() {
        User seller = register("seller");
        registerWithFunds("alice", "500");
        Auction first = liveAuction(seller, "100");
        Auction second = liveAuction(seller, "100");

        assertThat(bid("alice", first, 400).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(bid("alice", second, 200).getBody().get("error").asText()).isEqualTo("INSUFFICIENT_FUNDS");
        assertThat(bid("alice", first, 450).getStatusCode()).as("raising your own bid").isEqualTo(HttpStatus.OK);
    }

    @Test
    void simultaneousEqualBidsProduceExactlyOneWinner() throws Exception {
        Auction auction = liveAuction(register("seller"), "100");
        IntStream.range(0, 8).forEach(i -> registerWithFunds("bidder" + i, "1000"));

        ExecutorService pool = Executors.newFixedThreadPool(8);
        List<Callable<HttpStatus>> bids = IntStream.range(0, 8)
                .<Callable<HttpStatus>>mapToObj(i -> () ->
                        HttpStatus.valueOf(bid("bidder" + i, auction, 200).getStatusCode().value()))
                .toList();
        long accepted = 0;
        for (var result : pool.invokeAll(bids)) {
            accepted += result.get() == HttpStatus.OK ? 1 : 0;
        }
        pool.shutdown();

        assertThat(accepted).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM bids", Integer.class)).isEqualTo(1);
    }

    @Test
    void settlingPaysOnceEvenWhenSeveralNodesTryTogether() throws Exception {
        User seller = register("seller");
        User alice = registerWithFunds("alice", "5000");
        BigDecimal adminBefore = balanceOf(admin);
        Auction auction = liveAuction(seller, "100");
        bid("alice", auction, 1000);

        ExecutorService pool = Executors.newFixedThreadPool(6);
        pool.invokeAll(IntStream.range(0, 6)
                .<Callable<Object>>mapToObj(i -> () -> auctionService.endAuctionEarly(auction.getId().toString()))
                .toList()).forEach(future -> {
                    try {
                        future.get();
                    } catch (Exception e) {
                        throw new AssertionError(e);
                    }
                });
        pool.shutdown();

        assertThat(balanceOf(alice)).isEqualByComparingTo("4000");
        assertThat(balanceOf(seller)).isEqualByComparingTo("975");
        assertThat(balanceOf(admin).subtract(adminBefore)).isEqualByComparingTo("25");
        Auction ended = auctionService.getAuction(auction.getId().toString());
        assertThat(ended.getStatus()).isEqualTo("ENDED");
        assertThat(ended.getWinnerName()).isEqualTo("alice");
        assertThat(jdbc.queryForList("SELECT message_type FROM user_messages", String.class))
                .containsExactlyInAnyOrder("AUCTION_WON", "AUCTION_SOLD");
    }

    @Test
    void expiredAuctionsAreSettledWithoutAnyoneAsking() throws Exception {
        Auction auction = saveAuction(register("seller"), "100", "ACTIVE", LocalDateTime.now().plusSeconds(1));
        for (int i = 0; i < 40 && !"ENDED".equals(auctionService.getAuction(auction.getId().toString()).getStatus()); i++) {
            Thread.sleep(250);
        }
        assertThat(auctionService.getAuction(auction.getId().toString()).getStatus()).isEqualTo("ENDED");
        registerWithFunds("alice", "1000");
        assertThat(bid("alice", auction, 150).getBody().get("error").asText()).isEqualTo("AUCTION_ENDED");
    }

    @Test
    void timesAreSentWithTheirZone() {
        Auction auction = liveAuction(register("seller"), "100");
        JsonNode json = call(HttpMethod.GET, "/api/auctions/" + auction.getId(), null, null).getBody();
        assertThat(json.get("endTime").asText()).endsWith("Z");
        assertThat(json.get("sellerName").asText()).isEqualTo("seller");
    }
}
