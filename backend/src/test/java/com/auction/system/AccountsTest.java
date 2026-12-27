package com.auction.system;

import com.auction.system.model.Auction;
import com.auction.system.model.User;
import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class AccountsTest extends IntegrationTest {

    private ResponseEntity<JsonNode> signUp(String token, String username, boolean autoRename) {
        return call(HttpMethod.POST, "/api/users/firebase/register", null,
                Map.of("idToken", token, "username", username, "autoRename", autoRename));
    }

    private ResponseEntity<JsonNode> signIn(String token) {
        return call(HttpMethod.POST, "/api/users/firebase/login", null, Map.of("idToken", token));
    }

    @Test
    void signingUpThenIn() {
        assertThat(signIn("test:alice").getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(signUp("unverified:alice", "alice", false).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(signIn("unverified:alice").getStatusCode()).as("address not verified yet").isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(signIn("test:alice").getBody().get("username").asText()).isEqualTo("alice");
    }

    @Test
    void nobodyCanClaimAnotherPersonsAddressOrTheAdminName() {
        register("alice");
        assertThat(signUp("unverified:alice", "mallory", false).getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(signUp("test:mallory", "Admin", false).getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(signUp("test:mallory", "alice", false).getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(signUp("forged", "mallory", false).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(signUp("test:mallory", "alice", true).getBody().get("username").asText()).startsWith("alice_");
    }

    @Test
    void theConfiguredAddressBecomesAdmin() {
        assertThat(admin.isAdmin()).isTrue();
        assertThat(signIn("test:boss").getBody().get("role").asText()).isEqualTo("ADMIN");
    }

    @Test
    void adminPagesAreForAdmins() {
        register("alice");
        for (String path : List.of("status", "users", "wallet/all", "wallet/transactions/all", "verifications", "reports",
                "failed-bids", "bid-alerts", "recent-bids", "image-verifications", "load-distribution",
                "replication-lag", "clock-sync", "election/status")) {
            assertThat(call(HttpMethod.GET, "/api/admin/" + path, null, null).getStatusCode()).as(path).isEqualTo(HttpStatus.UNAUTHORIZED);
            assertThat(call(HttpMethod.GET, "/api/admin/" + path, "alice", null).getStatusCode()).as(path).isEqualTo(HttpStatus.FORBIDDEN);
            assertThat(call(HttpMethod.GET, "/api/admin/" + path, "boss", null).getStatusCode()).as(path).isEqualTo(HttpStatus.OK);
        }
    }

    @Test
    void peopleOnlySeeAndChangeTheirOwnAccount() {
        User alice = registerWithFunds("alice", "100");
        register("bob");
        String base = "/api/users/" + alice.getId();

        for (String path : List.of(base + "/bids", base + "/messages", base + "/won-auctions", base + "/messages/unread-count",
                "/api/wallet/balance/" + alice.getId(), "/api/wallet/transactions/" + alice.getId())) {
            assertThat(call(HttpMethod.GET, path, "bob", null).getStatusCode()).as(path).isEqualTo(HttpStatus.FORBIDDEN);
            assertThat(call(HttpMethod.GET, path, "alice", null).getStatusCode()).as(path).isEqualTo(HttpStatus.OK);
        }
        assertThat(call(HttpMethod.PUT, base, "bob", Map.of("username", "hacked")).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(call(HttpMethod.GET, "/api/users", "bob", null).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);

        JsonNode asBob = call(HttpMethod.GET, base, "bob", null).getBody();
        assertThat(asBob.get("username").asText()).isEqualTo("alice");
        assertThat(asBob.hasNonNull("email")).isFalse();
        assertThat(call(HttpMethod.GET, base, "alice", null).getBody().get("email").asText()).isEqualTo("alice@example.com");
    }

    @Test
    void renamingYourself() {
        User alice = register("alice");
        register("bob");
        String path = "/api/users/" + alice.getId();
        assertThat(call(HttpMethod.PUT, path, "alice", Map.of("username", "alice_k")).getBody().get("username").asText()).isEqualTo("alice_k");
        assertThat(call(HttpMethod.PUT, path, "alice", Map.of("username", "bob")).getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(call(HttpMethod.PUT, path, "alice", Map.of("username", "ADMIN")).getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(call(HttpMethod.PUT, path, "alice", Map.of("username", "x")).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void approvingAListingChargesTheFeeOrLeavesItPending() {
        User seller = register("seller");
        Auction auction = saveAuction(seller, "1000", "PENDING", LocalDateTime.now().plusHours(1));
        String approve = "/api/admin/image-verifications/" + auction.getId() + "/approve";

        ResponseEntity<JsonNode> broke = call(HttpMethod.POST, approve, "boss", Map.of());
        assertThat(broke.getBody().get("error").asText()).isEqualTo("INSUFFICIENT_FUNDS_FOR_LISTING_FEE");
        assertThat(auctionRepository.findById(auction.getId()).orElseThrow().getStatus()).isEqualTo("PENDING");

        call(HttpMethod.POST, "/api/wallet/add-funds/" + seller.getId(), "seller", Map.of("amount", 5000));
        assertThat(call(HttpMethod.POST, approve, "boss", Map.of()).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(auctionRepository.findById(auction.getId()).orElseThrow().getStatus()).isEqualTo("ACTIVE");
        assertThat(balanceOf(seller)).isLessThan(new java.math.BigDecimal("5000"));
    }

    @Test
    void listingAnAuctionRejectingItAndReportingOne() {
        User seller = registerWithFunds("seller", "5000");
        register("alice");
        String endTime = LocalDateTime.now().plusHours(2) + "Z";
        JsonNode created = call(HttpMethod.POST, "/api/auctions", "seller",
                Map.of("title", "Typewriter", "description", "Remington", "startingPrice", 500, "endTime", endTime)).getBody();
        assertThat(created.get("status").asText()).isEqualTo("PENDING");
        assertThat(created.get("sellerId").asText()).isEqualTo(seller.getId().toString());

        var past = call(HttpMethod.POST, "/api/auctions", "seller",
                Map.of("title", "Typewriter", "startingPrice", 500, "endTime", "2020-01-01T00:00:00Z"));
        assertThat(past.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(past.getBody().get("message").asText()).contains("future");

        String id = created.get("id").asText();
        var report = call(HttpMethod.POST, "/api/auctions/" + id + "/report?reason=Looks%20fake", "alice", null);
        assertThat(report.getStatusCode()).isEqualTo(HttpStatus.OK);
        JsonNode reports = call(HttpMethod.GET, "/api/admin/reports", "boss", null).getBody();
        assertThat(reports.get(0).get("reporterUsername").asText()).isEqualTo("alice");
        assertThat(call(HttpMethod.POST, "/api/admin/reports/" + reports.get(0).get("id").asText() + "/review", "boss",
                Map.of("status", "reviewed", "adminNotes", "Confirmed")).getStatusCode()).isEqualTo(HttpStatus.OK);

        assertThat(call(HttpMethod.POST, "/api/admin/image-verifications/" + id + "/reject", "boss",
                Map.of("notes", "Blurry")).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(call(HttpMethod.GET, "/api/auctions/" + id, null, null).getBody().get("status").asText()).isEqualTo("INACTIVE");
        assertThat(call(HttpMethod.POST, "/api/auctions", "seller",
                Map.of("title", "Again", "startingPrice", 500, "endTime", endTime)).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(call(HttpMethod.DELETE, "/api/admin/auctions/" + id + "/force-delete", "boss", null).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(call(HttpMethod.GET, "/api/auctions/" + id, null, null).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void walletTopUpsAreBounded() {
        User alice = register("alice");
        String path = "/api/wallet/add-funds/" + alice.getId();
        assertThat(call(HttpMethod.POST, path, "alice", Map.of("amount", -5)).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(call(HttpMethod.POST, path, "alice", Map.of()).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(call(HttpMethod.POST, path, "alice", Map.of("amount", 250)).getBody().get("balance").decimalValue()).isEqualByComparingTo("250");
    }
}
