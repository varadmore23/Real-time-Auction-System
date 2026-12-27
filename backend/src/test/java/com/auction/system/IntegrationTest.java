package com.auction.system;

import com.auction.system.auth.TokenVerifier;
import com.auction.system.model.Auction;
import com.auction.system.model.User;
import com.auction.system.repository.AuctionRepository;
import com.auction.system.repository.UserRepository;
import com.auction.system.service.UserService;
import com.auction.system.service.WalletService;
import com.fasterxml.jackson.databind.JsonNode;
import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.LocalDateTime;
import java.util.UUID;

/** Boots the real application against a real PostgreSQL that was set up by database/init.sql. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import(IntegrationTest.FakeSignIn.class)
public abstract class IntegrationTest {

    private static final EmbeddedPostgres POSTGRES = startPostgres();

    private static EmbeddedPostgres startPostgres() {
        try {
            EmbeddedPostgres postgres = EmbeddedPostgres.start();
            try (Connection connection = postgres.getPostgresDatabase().getConnection();
                 Statement statement = connection.createStatement()) {
                statement.execute(Files.readString(Path.of("../database/init.sql")));
            }
            return postgres;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        } catch (SQLException e) {
            throw new IllegalStateException("database/init.sql does not run", e);
        }
    }

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> POSTGRES.getJdbcUrl("postgres", "postgres"));
        registry.add("spring.datasource.username", () -> "postgres");
        registry.add("spring.datasource.password", () -> "");
    }

    @TestConfiguration
    static class FakeSignIn {
        @Bean
        @Primary
        TokenVerifier fakeTokenVerifier() {
            return new FakeTokenVerifier();
        }
    }

    @Autowired protected TestRestTemplate http;
    @Autowired protected JdbcTemplate jdbc;
    @Autowired protected UserService userService;
    @Autowired protected UserRepository userRepository;
    @Autowired protected AuctionRepository auctionRepository;
    @Autowired protected WalletService walletService;

    protected User admin;

    @BeforeEach
    void cleanDatabase() throws Exception {
        jdbc.execute("TRUNCATE users, auctions, bids, server_state, transaction_log, "
                + "replication_log, wallet, wallet_transactions, user_messages, failed_bids, bid_alerts, auction_reports, server_health_metrics CASCADE");
        admin = userService.signIn(new FakeTokenVerifier().verify("test:boss"));
    }

    protected User register(String name) {
        try {
            return userService.registerFirebaseUser(new FakeTokenVerifier().verify("test:" + name), name, false);
        } catch (TokenVerifier.InvalidTokenException e) {
            throw new IllegalStateException(e);
        }
    }

    protected User registerWithFunds(String name, String amount) {
        User user = register(name);
        walletService.addFunds(user.getId(), new BigDecimal(amount));
        return user;
    }

    protected Auction liveAuction(User seller, String price) {
        return saveAuction(seller, price, "ACTIVE", LocalDateTime.now().plusHours(1));
    }

    protected Auction saveAuction(User seller, String price, String status, LocalDateTime endTime) {
        Auction auction = new Auction();
        auction.setId(UUID.randomUUID());
        auction.setTitle("Brass gramophone");
        auction.setDescription("Works");
        auction.setStartingPrice(new BigDecimal(price));
        auction.setCurrentPrice(new BigDecimal(price));
        auction.setEndTime(endTime);
        auction.setSellerId(seller.getId());
        auction.setStatus(status);
        auction.setImageValidationStatus("PENDING".equals(status) ? "pending" : "approved");
        auction.setCreatedAt(LocalDateTime.now());
        auction.setUpdatedAt(LocalDateTime.now());
        return auctionRepository.save(auction);
    }

    protected BigDecimal balanceOf(User user) {
        return walletService.getWalletBalance(user.getId()).getBalance();
    }

    /** @param as the name used with {@link #register}, or null to call anonymously */
    protected ResponseEntity<JsonNode> call(HttpMethod method, String path, String as, Object body) {
        HttpHeaders headers = new HttpHeaders();
        if (as != null) {
            headers.setBearerAuth("test:" + as);
        }
        // The default client cannot read a 401 answer to a POST
        http.getRestTemplate().setRequestFactory(new JdkClientHttpRequestFactory());
        return http.exchange(path, method, new HttpEntity<>(body, headers), JsonNode.class);
    }
}
