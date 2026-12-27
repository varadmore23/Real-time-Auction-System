package com.auction.system.service;

import com.auction.system.auth.VerifiedIdentity;
import com.auction.system.exception.ApiException;
import com.auction.system.model.Auction;
import com.auction.system.model.Bid;
import com.auction.system.model.User;
import com.auction.system.repository.AuctionRepository;
import com.auction.system.repository.BidRepository;
import com.auction.system.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Service for managing users. Passwords never reach this application; Firebase keeps them.
 */
@Service
public class UserService {

    private static final Logger logger = LoggerFactory.getLogger(UserService.class);

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AuctionRepository auctionRepository;

    @Autowired
    private BidRepository bidRepository;

    @Value("${app.admin.email:}")
    private String adminEmail;

    // ========== SIGNING IN ==========

    /**
     * Create an account for a Firebase identity, or return the one it already has.
     */
    @Transactional
    public User registerFirebaseUser(VerifiedIdentity identity, String requestedUsername, boolean autoRename) {
        User known = userRepository.findByFirebaseUid(identity.uid()).orElse(null);
        if (known != null) {
            return known;
        }
        User sameEmail = userRepository.findByEmail(identity.email()).orElse(null);
        if (sameEmail != null) {
            // Only someone who proved they own the address may take over the account behind it
            if (!identity.emailVerified()) {
                throw new ApiException(HttpStatus.CONFLICT,
                        "This email already has an account. Verify the address, then sign in.");
            }
            return link(sameEmail, identity);
        }

        String username = autoRename ? freeUsername(requestedUsername) : requestedUsername.trim();
        requireValidUsername(username);
        if (!isUsernameAvailable(username)) {
            throw new ApiException(HttpStatus.CONFLICT, "That username is taken. Try another one.");
        }

        User user = new User();
        user.setFirebaseUid(identity.uid());
        user.setUsername(username);
        user.setEmail(identity.email());
        user.setCreatedAt(LocalDateTime.now());
        user.setUpdatedAt(LocalDateTime.now());
        try {
            User saved = userRepository.saveAndFlush(user);
            logger.info("Registered user {}", saved.getId());
            return saved;
        } catch (DataIntegrityViolationException e) {
            throw new ApiException(HttpStatus.CONFLICT, "That username or email is taken. Try another one.");
        }
    }

    /**
     * Find the account for a verified identity, or null if there is none yet.
     */
    @Transactional
    public User signIn(VerifiedIdentity identity) {
        User user = userRepository.findByFirebaseUid(identity.uid())
                .orElseGet(() -> userRepository.findByEmail(identity.email())
                        .map(existing -> link(existing, identity))
                        .orElse(null));
        boolean isConfiguredAdmin = !adminEmail.isBlank() && adminEmail.equalsIgnoreCase(identity.email());
        if (isConfiguredAdmin && (user == null || !user.isAdmin())
                && userRepository.findByUsername(User.ADMIN_USERNAME).isEmpty()) {
            if (user == null) {
                user = new User();
                user.setFirebaseUid(identity.uid());
                user.setEmail(identity.email());
                user.setCreatedAt(LocalDateTime.now());
            }
            user.setUsername(User.ADMIN_USERNAME);
            user.setUpdatedAt(LocalDateTime.now());
            user = userRepository.save(user);
            logger.info("Account {} is now the admin", user.getId());
        }
        return user;
    }

    private User link(User user, VerifiedIdentity identity) {
        user.setFirebaseUid(identity.uid());
        user.setUpdatedAt(LocalDateTime.now());
        logger.info("Linked account {} to its Firebase identity", user.getId());
        return userRepository.save(user);
    }

    private String freeUsername(String suggestion) {
        String base = suggestion == null ? "" : suggestion.trim().replaceAll("\\s+", "_").replaceAll("[^A-Za-z0-9_.-]", "");
        if (base.length() < 3) {
            base = "bidder";
        }
        base = base.substring(0, Math.min(base.length(), 40));
        String candidate = base;
        while (!isUsernameAvailable(candidate)) {
            candidate = base + "_" + ThreadLocalRandom.current().nextInt(1000, 1_000_000);
        }
        return candidate;
    }

    private void requireValidUsername(String username) {
        if (!username.matches("[A-Za-z0-9_. -]{3,50}")) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Use 3 to 50 letters, numbers, spaces, dots, dashes or underscores for the username");
        }
    }

    public boolean isUsernameAvailable(String username) {
        // "admin" carries privileges and is only given out through ADMIN_EMAIL
        return !User.ADMIN_USERNAME.equalsIgnoreCase(username.trim()) && !userRepository.existsByUsername(username);
    }

    // ========== LOOKUPS ==========

    public User getUserByEmail(String email) {
        return userRepository.findByEmail(email).orElse(null);
    }

    public User getUserById(String userId) {
        try {
            return userRepository.findById(UUID.fromString(userId)).orElse(null);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    public User getUserByUsername(String username) {
        return username == null ? null : userRepository.findByUsername(username).orElse(null);
    }

    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    // ========== CHANGES ==========

    @Transactional
    public User updateUsername(String userId, String newUsername) {
        User user = require(userId);
        String username = newUsername.trim();
        if (!username.equals(user.getUsername())) {
            if (user.isAdmin()) {
                throw new ApiException(HttpStatus.CONFLICT, "The admin account cannot be renamed");
            }
            requireValidUsername(username);
            if (!isUsernameAvailable(username)) {
                throw new ApiException(HttpStatus.CONFLICT, "That username is taken. Try another one.");
            }
            user.setUsername(username);
            user.setUpdatedAt(LocalDateTime.now());
        }
        return userRepository.save(user);
    }

    @Transactional
    public User updateProfileImage(String userId, String imageUrl) {
        User user = require(userId);
        user.setProfileImageUrl(imageUrl);
        user.setUpdatedAt(LocalDateTime.now());
        return userRepository.save(user);
    }

    public boolean deleteUser(String userId) {
        User user = getUserById(userId);
        if (user == null) {
            return false;
        }
        if (user.isAdmin()) {
            throw new ApiException(HttpStatus.CONFLICT, "The admin account cannot be deleted");
        }
        try {
            userRepository.delete(user);
            return true;
        } catch (DataIntegrityViolationException e) {
            throw new ApiException(HttpStatus.CONFLICT, "This person has auctions or bids on record. Ban the account instead.");
        }
    }

    private User require(String userId) {
        User user = getUserById(userId);
        if (user == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "User not found");
        }
        return user;
    }

    // ========== ACTIVITY ==========

    public List<Auction> getUserAuctions(String userId) {
        return auctionRepository.findBySellerId(require(userId).getId());
    }

    public List<Auction> getWonAuctions(String userId) {
        return auctionRepository.findByWinnerId(require(userId).getId());
    }

    /** The user's bids, newest first, each with the auction details needed to show it. */
    public List<Map<String, Object>> getUserBids(String userId) {
        List<Bid> bids = bidRepository.findByBidderIdOrderByTimestampDesc(require(userId).getId());
        Map<UUID, Auction> auctions = auctionRepository.findAllById(
                        bids.stream().map(Bid::getAuctionId).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(Auction::getId, Function.identity()));

        return bids.stream().map(bid -> {
            Map<String, Object> row = new HashMap<>();
            row.put("id", bid.getId());
            row.put("auctionId", bid.getAuctionId());
            row.put("amount", bid.getAmount());
            row.put("timestamp", bid.getTimestamp());
            row.put("logicalTimestamp", bid.getLogicalTimestamp());
            row.put("serverId", bid.getServerId());
            Auction auction = auctions.get(bid.getAuctionId());
            if (auction != null) {
                row.put("auctionTitle", auction.getTitle());
                row.put("auctionStatus", auction.getStatus());
                row.put("auctionImageUrl", auction.getImageUrl());
                row.put("auctionEndTime", auction.getEndTime());
                row.put("currentPrice", auction.getCurrentPrice());
                // Bids only ever go up, so the one matching the price is in front
                row.put("leading", auction.getCurrentPrice().compareTo(bid.getAmount()) == 0);
            }
            return row;
        }).toList();
    }
}
