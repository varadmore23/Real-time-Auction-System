package com.auction.system.service;

import com.auction.system.rmi.CoordinatorService;
import com.auction.system.model.Auction;
import com.auction.system.model.Bid;
import com.auction.system.model.User;
import com.auction.system.model.FailedBid;
import com.auction.system.model.BidAlert;
import com.auction.system.repository.AuctionRepository;
import com.auction.system.repository.BidRepository;
import com.auction.system.repository.UserRepository;
import com.auction.system.repository.FailedBidRepository;
import com.auction.system.repository.BidAlertRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

/**
 * Service for managing auctions and bids
 */
@Service
public class AuctionService {
    
    private static final Logger logger = LoggerFactory.getLogger(AuctionService.class);
    
    @Autowired
    private AuctionRepository auctionRepository;
    
    @Autowired
    private BidRepository bidRepository;
    
    @Autowired
    private UserRepository userRepository;
    
    @Autowired
    private FailedBidRepository failedBidRepository;
    
    @Autowired
    private BidAlertRepository bidAlertRepository;
    
    @Autowired
    private RedisTemplate<String, Object> redisTemplate;
    
    @Autowired
    private DistributedCoordinatorService coordinatorService;
    
    @Autowired
    private com.auction.system.websocket.AuctionWebSocketHandler webSocketHandler;
    
    @Autowired
    private com.auction.system.service.ImageAnalysisService imageAnalysisService;
    
    @Autowired
    private com.auction.system.service.WalletService walletService;
    
    @Autowired
    private UserRepository adminUserRepository;
    
    private static final String BID_LOCK_PREFIX = "bid_lock:";
    private static final String AUCTION_CACHE_PREFIX = "auction:";
    private static final int LOCK_TIMEOUT = 30; // seconds
    
    /**
     * Create a new auction
     */
    @Transactional
    public Auction createAuction(Auction auction) {
        try {
            // Check if seller is admin - prevent admin from creating auctions
            User seller = userRepository.findById(auction.getSellerId()).orElse(null);
            if (seller != null && "admin".equalsIgnoreCase(seller.getUsername())) {
                throw new RuntimeException("Admin cannot create auctions");
            }
            
            // Check if seller is banned or suspended
            if (seller != null && !seller.canPerformActions()) {
                String reason = "BANNED".equals(seller.getStatus()) ? "User is banned" : "User is suspended";
                throw new RuntimeException(reason);
            }
            
            auction.setId(UUID.randomUUID());
            auction.setCreatedAt(LocalDateTime.now());
            auction.setUpdatedAt(LocalDateTime.now());
            
            // Set initial status to PENDING - listing fee will be charged when admin approves
            auction.setStatus("PENDING");
            auction.setImageValidationStatus("pending");
            
            Auction savedAuction = auctionRepository.save(auction);
            
            // Trigger image analysis asynchronously if image URL exists
            if (savedAuction.getImageUrl() != null && !savedAuction.getImageUrl().isEmpty()) {
                imageAnalysisService.analyzeAuctionImage(savedAuction.getId());
            } else {
                // No image: auto-approve (for backward compatibility)
                savedAuction.setImageValidationStatus("approved");
                savedAuction.setStatus("ACTIVE");
                auctionRepository.save(savedAuction);
            }
            
            // Cache the auction
            cacheAuction(savedAuction);
            
            // Replicate to other servers
            replicateAuctionCreation(savedAuction);
            
            logger.info("Created auction: {}", savedAuction.getId());
            return savedAuction;
            
        } catch (Exception e) {
            logger.error("Failed to create auction", e);
            throw new RuntimeException("Failed to create auction: " + e.getMessage(), e);
        }
    }
    
    /**
     * Place a bid with distributed locking
     */
    @Transactional
    public Bid placeBid(String auctionId, String bidderId, BigDecimal amount, int logicalTimestamp) {
        String lockKey = BID_LOCK_PREFIX + auctionId;
        RuntimeException error = null;
        
        try {
            // Try to acquire distributed lock (non-blocking, Redis optional)
            acquireLock(lockKey);
            
            // Validate auction
            Auction auction = getAuction(auctionId);
            if (auction == null) {
                error = new RuntimeException("Auction not found: " + auctionId);
                trackFailedBid(auctionId, bidderId, amount, "Auction not found", "VALIDATION_ERROR", logicalTimestamp);
                throw error;
            }
            
            // Auction Safety Lock: Block bidding if auction is flagged AND seller is unverified
            if (auction.getIsFlagged() != null && auction.getIsFlagged()) {
                User seller = userRepository.findById(auction.getSellerId()).orElse(null);
                if (seller != null && (seller.getIsVerifiedSeller() == null || !seller.getIsVerifiedSeller())) {
                    String safetyMessage = "This auction has been flagged and the seller is unverified. Bidding is temporarily disabled for safety.";
                    error = new RuntimeException(safetyMessage);
                    trackFailedBid(auctionId, bidderId, amount, safetyMessage, "AUCTION_SAFETY_LOCK", logicalTimestamp);
                    throw error;
                }
            }
            
            // Check if auction is locked (high load protection)
            if (auction.isLocked()) {
                error = new RuntimeException("Auction is temporarily locked due to high load. Please try again in a few seconds.");
                trackFailedBid(auctionId, bidderId, amount, error.getMessage(), "AUCTION_LOCKED", logicalTimestamp);
                throw error;
            }
            
            if (!"ACTIVE".equals(auction.getStatus())) {
                error = new RuntimeException("Auction is not active: " + auctionId);
                trackFailedBid(auctionId, bidderId, amount, error.getMessage(), "AUCTION_INACTIVE", logicalTimestamp);
                throw error;
            }
            
            // Block bidding on auctions with rejected images
            if ("rejected".equals(auction.getImageValidationStatus())) {
                error = new RuntimeException("This auction's image has been rejected. Bidding is disabled.");
                trackFailedBid(auctionId, bidderId, amount, error.getMessage(), "IMAGE_REJECTED", logicalTimestamp);
                throw error;
            }
            
            // Block bidding on auctions with pending image validation (unless auto-approved)
            if ("pending".equals(auction.getImageValidationStatus()) && !auction.isImageApproved()) {
                error = new RuntimeException("This auction's image is under review. Bidding will be enabled after approval.");
                trackFailedBid(auctionId, bidderId, amount, error.getMessage(), "IMAGE_PENDING", logicalTimestamp);
                throw error;
            }
            
            if (LocalDateTime.now().isAfter(auction.getEndTime())) {
                error = new RuntimeException("Auction has ended: " + auctionId);
                trackFailedBid(auctionId, bidderId, amount, error.getMessage(), "AUCTION_ENDED", logicalTimestamp);
                throw error;
            }
            
            // Validate bidder
            UUID bidderUUID = UUID.fromString(bidderId);
            User bidder = userRepository.findById(bidderUUID).orElse(null);
            if (bidder == null) {
                error = new RuntimeException("Bidder not found: " + bidderId);
                trackFailedBid(auctionId, bidderId, amount, error.getMessage(), "USER_NOT_FOUND", logicalTimestamp);
                throw error;
            }
            
            // Check if user is banned or suspended
            if (!bidder.canPerformActions()) {
                String reason = "BANNED".equals(bidder.getStatus()) ? "User is banned" : "User is suspended";
                error = new RuntimeException(reason);
                trackFailedBid(auctionId, bidderId, amount, reason, "USER_SUSPENDED", logicalTimestamp);
                throw error;
            }
            
            // Check if bidder is admin (prevent admin from bidding)
            if ("admin".equalsIgnoreCase(bidder.getUsername())) {
                error = new RuntimeException("Admin cannot place bids on auctions");
                trackFailedBid(auctionId, bidderId, amount, "Admin cannot bid", "ADMIN_BID", logicalTimestamp);
                throw error;
            }
            
            // Validate bidder is not the auction creator
            if (bidderUUID.equals(auction.getSellerId())) {
                error = new RuntimeException("Auction creator cannot bid on their own auction");
                trackFailedBid(auctionId, bidderId, amount, error.getMessage(), "CREATOR_BID", logicalTimestamp);
                throw error;
            }
            
            // Validate bid amount
            if (amount.compareTo(auction.getCurrentPrice()) <= 0) {
                error = new RuntimeException("Bid amount must be higher than current price");
                trackFailedBid(auctionId, bidderId, amount, error.getMessage(), "VALIDATION_ERROR", logicalTimestamp);
                throw error;
            }
            
            // Validate bid amount doesn't exceed maximum increment (1000)
            BigDecimal maxAllowedBid = auction.getCurrentPrice().add(new BigDecimal("1000"));
            if (amount.compareTo(maxAllowedBid) > 0) {
                error = new RuntimeException("Bid amount cannot exceed $" + maxAllowedBid + " (maximum increment of $1000)");
                trackFailedBid(auctionId, bidderId, amount, error.getMessage(), "VALIDATION_ERROR", logicalTimestamp);
                throw error;
            }
            
            // Check for suspicious bid patterns before placing bid
            checkSuspiciousBidActivity(auctionId, bidderId, amount, auction.getCurrentPrice());
            
            // Create bid
            Bid bid = new Bid();
            bid.setId(UUID.randomUUID());
            bid.setAuctionId(UUID.fromString(auctionId));
            bid.setBidderId(bidderUUID);
            bid.setAmount(amount);
            bid.setTimestamp(LocalDateTime.now());
            bid.setLogicalTimestamp(logicalTimestamp);
            bid.setServerId(coordinatorService.getServerId());
            
            // Save bid
            Bid savedBid = bidRepository.save(bid);
            
            // Update auction current price
            auction.setCurrentPrice(amount);
            auction.setUpdatedAt(LocalDateTime.now());
            auctionRepository.save(auction);
            
            // Update cache (optional, non-blocking)
            try {
                cacheAuction(auction);
            } catch (Exception e) {
                logger.warn("Failed to cache auction, continuing: {}", e.getMessage());
            }
            
            // Replicate bid to other servers
            replicateBidCreation(savedBid);
            
            logger.info("Placed bid: {} on auction: {} for amount: {} by bidder: {}", 
                       savedBid.getId(), auctionId, amount, bidderId);
            
            return savedBid;
            
        } catch (RuntimeException e) {
            // Re-throw if it's our tracked error
            if (error != null && error == e) {
                throw e;
            }
            // Otherwise track and re-throw
            trackFailedBid(auctionId, bidderId, amount, e.getMessage(), "SYSTEM_ERROR", logicalTimestamp);
            throw e;
        } finally {
            // Release lock
            releaseLock(lockKey);
        }
    }
    
    /**
     * Track failed bid attempt
     */
    private void trackFailedBid(String auctionId, String bidderId, BigDecimal amount, 
                               String errorMessage, String errorType, int logicalTimestamp) {
        try {
            FailedBid failedBid = new FailedBid();
            failedBid.setAuctionId(auctionId != null ? UUID.fromString(auctionId) : null);
            failedBid.setBidderId(bidderId != null ? UUID.fromString(bidderId) : null);
            failedBid.setAmount(amount);
            failedBid.setErrorMessage(errorMessage);
            failedBid.setErrorType(errorType);
            failedBid.setServerId(coordinatorService.getServerId());
            failedBid.setLogicalTimestamp(logicalTimestamp);
            failedBidRepository.save(failedBid);
            logger.debug("Tracked failed bid: {} - {}", errorType, errorMessage);
        } catch (Exception e) {
            logger.error("Failed to track failed bid", e);
        }
    }
    
    /**
     * Check for suspicious bid activity and create alerts
     */
    private void checkSuspiciousBidActivity(String auctionId, String bidderId, BigDecimal amount, BigDecimal currentPrice) {
        try {
            UUID bidderUUID = UUID.fromString(bidderId);
            LocalDateTime recentTime = LocalDateTime.now().minusMinutes(5);
            
            // Get recent bids by this bidder on this auction
            List<Bid> recentBids = bidRepository.findByAuctionIdAndBidderIdAndTimestampAfter(
                UUID.fromString(auctionId), bidderUUID, recentTime);
            
            // Check for rapid bidding (more than 5 bids in 5 minutes)
            if (recentBids.size() >= 5) {
                createBidAlert(auctionId, bidderId, "RAPID_BIDDING", BidAlert.Severity.MEDIUM,
                    "User has placed " + (recentBids.size() + 1) + " bids in the last 5 minutes");
            }
            
            // Check for large bid fluctuation (more than 50% increase)
            if (currentPrice.compareTo(BigDecimal.ZERO) > 0) {
                BigDecimal percentageIncrease = amount.subtract(currentPrice)
                    .divide(currentPrice, 2, java.math.RoundingMode.HALF_UP)
                    .multiply(new BigDecimal("100"));
                
                if (percentageIncrease.compareTo(new BigDecimal("50")) > 0) {
                    createBidAlert(auctionId, bidderId, "LARGE_FLUCTUATION", BidAlert.Severity.HIGH,
                        "Bid amount increased by " + percentageIncrease + "% from current price");
                }
            }
            
            // Check for auto-bidding pattern (bids at exact increments)
            if (recentBids.size() >= 3) {
                boolean isAutoBidding = true;
                BigDecimal firstIncrement = recentBids.get(0).getAmount().subtract(currentPrice);
                for (int i = 1; i < recentBids.size(); i++) {
                    BigDecimal increment = recentBids.get(i).getAmount().subtract(recentBids.get(i-1).getAmount());
                    if (!increment.equals(firstIncrement)) {
                        isAutoBidding = false;
                        break;
                    }
                }
                
                if (isAutoBidding) {
                    createBidAlert(auctionId, bidderId, "AUTO_BIDDING", BidAlert.Severity.MEDIUM,
                        "Detected potential auto-bidding pattern: consistent bid increments");
                }
            }
            
        } catch (Exception e) {
            logger.error("Failed to check suspicious bid activity", e);
        }
    }
    
    /**
     * Create a bid alert
     */
    private void createBidAlert(String auctionId, String bidderId, String alertType, 
                               BidAlert.Severity severity, String message) {
        try {
            BidAlert alert = new BidAlert();
            alert.setAuctionId(UUID.fromString(auctionId));
            alert.setBidderId(UUID.fromString(bidderId));
            alert.setAlertType(alertType);
            alert.setSeverity(severity);
            alert.setMessage(message);
            bidAlertRepository.save(alert);
            logger.warn("Bid alert created: {} - {} ({})", alertType, message, severity);
        } catch (Exception e) {
            logger.error("Failed to create bid alert", e);
        }
    }
    
    /**
     * Lock auction for high load protection (10 seconds)
     */
    @Transactional
    public void lockAuctionForHighLoad(String auctionId) {
        try {
            Auction auction = auctionRepository.findById(UUID.fromString(auctionId)).orElse(null);
            if (auction != null && auction.getStatus().equals("ACTIVE")) {
                auction.setLockedUntil(LocalDateTime.now().plusSeconds(10));
                auctionRepository.save(auction);
                logger.info("Locked auction {} for high load protection", auctionId);
            }
        } catch (Exception e) {
            logger.error("Failed to lock auction for high load", e);
        }
    }
    
    /**
     * Get auction by ID (with cache fallback)
     */
    public Auction getAuction(String auctionId) {
        try {
            logger.info("Getting auction with ID: {}", auctionId);
            
            // Load directly from database (Redis temporarily disabled)
            logger.info("Loading auction from database: {}", auctionId);
            Auction auction = auctionRepository.findById(UUID.fromString(auctionId)).orElse(null);
            if (auction != null) {
                logger.info("Found auction in database: {}", auctionId);
            } else {
                logger.warn("Auction not found in database: {}", auctionId);
            }
            
            return auction;
            
        } catch (Exception e) {
            logger.error("Failed to get auction: {}", auctionId, e);
            return null;
        }
    }
    
    /**
     * Get all auctions - automatically check and update expired auctions
     */
    public List<Auction> getAllAuctions() {
        try {
            List<Auction> auctions = auctionRepository.findAll();
            LocalDateTime now = LocalDateTime.now();
            
            // Check and update expired auctions
            boolean updated = false;
            for (Auction auction : auctions) {
                if ("ACTIVE".equals(auction.getStatus()) && now.isAfter(auction.getEndTime())) {
                    logger.info("Auto-updating expired auction status: {}", auction.getId());
                    auction.setStatus("ENDED");
                    auction.setUpdatedAt(now);
                    declareWinner(auction);
                    updated = true;
                }
            }
            
            // Save updates if any
            if (updated) {
                auctionRepository.saveAll(auctions);
            }
            
            return auctions;
        } catch (Exception e) {
            logger.error("Failed to get all auctions", e);
            return List.of();
        }
    }
    
    /**
     * Get active auctions - filters out expired auctions
     */
    public List<Auction> getActiveAuctions() {
        try {
            List<Auction> activeAuctions = auctionRepository.findByStatus("ACTIVE");
            LocalDateTime now = LocalDateTime.now();
            
            // Filter and update expired auctions
            List<Auction> trulyActive = new ArrayList<>();
            boolean updated = false;
            
            for (Auction auction : activeAuctions) {
                if (now.isAfter(auction.getEndTime())) {
                    // Auto-end expired auction
                    logger.info("Auto-ending expired auction: {}", auction.getId());
                    auction.setStatus("ENDED");
                    auction.setUpdatedAt(now);
                    declareWinner(auction);
                    updated = true;
                } else {
                    trulyActive.add(auction);
                }
            }
            
            // Save updated auctions
            if (updated) {
                auctionRepository.saveAll(activeAuctions);
            }
            
            return trulyActive;
        } catch (Exception e) {
            logger.error("Failed to get active auctions", e);
            return List.of();
        }
    }
    
    /**
     * Admin function to end an auction early
     */
    @Transactional
    public Auction endAuctionEarly(String auctionId) {
        try {
            logger.info("Ending auction early: {}", auctionId);
            
            Auction auction = auctionRepository.findById(UUID.fromString(auctionId)).orElse(null);
            if (auction == null) {
                logger.error("Auction not found: {}", auctionId);
                throw new RuntimeException("Auction not found: " + auctionId);
            }
            
            if (!"ACTIVE".equals(auction.getStatus())) {
                // Allow ending even if already ended (for confirmation)
                logger.info("Auction status is {}: {}", auction.getStatus(), auctionId);
            }
            
            // Update auction status to ENDED
            auction.setStatus("ENDED");
            auction.setEndTime(LocalDateTime.now());
            auction.setUpdatedAt(LocalDateTime.now());
            
            // Declare winner
            declareWinner(auction);
            
            Auction savedAuction = auctionRepository.save(auction);
            
            // Update cache
            try {
                cacheAuction(savedAuction);
            } catch (Exception e) {
                logger.warn("Failed to cache auction after ending, continuing: {}", e.getMessage());
            }
            
            // Replicate the update to other servers
            replicateAuctionUpdate(savedAuction);
            
            logger.info("Successfully ended auction: {} - Winner: {}", auctionId, savedAuction.getWinnerName());
            return savedAuction;
            
        } catch (Exception e) {
            logger.error("Failed to end auction early: {}", auctionId, e);
            throw new RuntimeException("Failed to end auction: " + e.getMessage(), e);
        }
    }
    
    /**
     * Get auctions by seller
     */
    public List<Auction> getAuctionsBySeller(String sellerId) {
        try {
            return auctionRepository.findBySellerId(UUID.fromString(sellerId));
        } catch (Exception e) {
            logger.error("Failed to get auctions by seller: {}", sellerId, e);
            return List.of();
        }
    }
    
    /**
     * Get bids for an auction
     */
    public List<Bid> getBidsForAuction(String auctionId) {
        try {
            return bidRepository.findByAuctionIdOrderByTimestampDesc(UUID.fromString(auctionId));
        } catch (Exception e) {
            logger.error("Failed to get bids for auction: {}", auctionId, e);
            return List.of();
        }
    }
    
    /**
     * Get bids for auction with bidder names
     */
    public List<com.auction.system.dto.BidWithBidderName> getBidsWithBidderNames(String auctionId) {
        try {
            List<Bid> bids = bidRepository.findByAuctionIdOrderByTimestampDesc(UUID.fromString(auctionId));
            List<com.auction.system.dto.BidWithBidderName> result = new ArrayList<>();
            
            for (Bid bid : bids) {
                String bidderName = "Unknown";
                try {
                    if (bid.getBidderId() != null) {
                        User bidder = userRepository.findById(bid.getBidderId()).orElse(null);
                        if (bidder != null) {
                            bidderName = bidder.getUsername();
                            logger.debug("Found bidder name: {} for bidderId: {}", bidderName, bid.getBidderId());
                        } else {
                            logger.warn("Bidder not found for bidderId: {} in bid: {}", bid.getBidderId(), bid.getId());
                        }
                    } else {
                        logger.warn("Bid has null bidderId: {}", bid.getId());
                    }
                } catch (Exception e) {
                    logger.error("Failed to fetch bidder name for bid {} with bidderId: {}", 
                               bid.getId(), bid.getBidderId(), e);
                }
                
                com.auction.system.dto.BidWithBidderName bidWithName = new com.auction.system.dto.BidWithBidderName(
                    bid.getId(),
                    bid.getAuctionId(),
                    bid.getBidderId(),
                    bidderName,
                    bid.getAmount(),
                    bid.getTimestamp(),
                    bid.getLogicalTimestamp(),
                    bid.getServerId()
                );
                result.add(bidWithName);
            }
            
            logger.info("Retrieved {} bids with bidder names for auction: {}", result.size(), auctionId);
            return result;
        } catch (Exception e) {
            logger.error("Failed to get bids with bidder names for auction: {}", auctionId, e);
            return List.of();
        }
    }
    
    /**
     * Get total bids count
     */
    public int getTotalBidsCount() {
        try {
            return (int) bidRepository.count();
        } catch (Exception e) {
            logger.error("Failed to get total bids count", e);
            return 0;
        }
    }
    
    /**
     * End an auction
     */
    @Transactional
    public Auction endAuction(String auctionId) {
        try {
            Auction auction = getAuction(auctionId);
            if (auction == null) {
                throw new RuntimeException("Auction not found: " + auctionId);
            }
            
            auction.setStatus("ENDED");
            auction.setUpdatedAt(LocalDateTime.now());
            
            Auction savedAuction = auctionRepository.save(auction);
            cacheAuction(savedAuction);
            
            // Replicate auction end
            replicateAuctionUpdate(savedAuction);
            
            logger.info("Ended auction: {}", auctionId);
            return savedAuction;
            
        } catch (Exception e) {
            logger.error("Failed to end auction: {}", auctionId, e);
            throw new RuntimeException("Failed to end auction", e);
        }
    }
    
    /**
     * Execute operation for Two-Phase Commit
     */
    public void executeInsert(CoordinatorService.Operation operation) {
        try {
            String table = operation.getTable();
            Map<String, Object> data = operation.getData();
            
            switch (table.toLowerCase()) {
                case "bids":
                    executeBidInsert(data);
                    break;
                case "auctions":
                    executeAuctionInsert(data);
                    break;
                default:
                    logger.warn("Unknown table for insert: {}", table);
            }
            
        } catch (Exception e) {
            logger.error("Failed to execute insert operation", e);
            throw new RuntimeException("Insert operation failed", e);
        }
    }
    
    /**
     * Execute update operation for Two-Phase Commit
     */
    public void executeUpdate(CoordinatorService.Operation operation) {
        try {
            String table = operation.getTable();
            String recordId = operation.getRecordId();
            Map<String, Object> data = operation.getData();
            
            switch (table.toLowerCase()) {
                case "auctions":
                    executeAuctionUpdate(recordId, data);
                    break;
                case "bids":
                    executeBidUpdate(recordId, data);
                    break;
                default:
                    logger.warn("Unknown table for update: {}", table);
            }
            
        } catch (Exception e) {
            logger.error("Failed to execute update operation", e);
            throw new RuntimeException("Update operation failed", e);
        }
    }
    
    /**
     * Execute delete operation for Two-Phase Commit
     */
    public void executeDelete(CoordinatorService.Operation operation) {
        try {
            String table = operation.getTable();
            String recordId = operation.getRecordId();
            
            switch (table.toLowerCase()) {
                case "bids":
                    executeBidDelete(recordId);
                    break;
                case "auctions":
                    executeAuctionDelete(recordId);
                    break;
                default:
                    logger.warn("Unknown table for delete: {}", table);
            }
            
        } catch (Exception e) {
            logger.error("Failed to execute delete operation", e);
            throw new RuntimeException("Delete operation failed", e);
        }
    }
    
    private boolean acquireLock(String lockKey) {
        try {
            Boolean result = redisTemplate.opsForValue().setIfAbsent(lockKey, "locked", LOCK_TIMEOUT, TimeUnit.SECONDS);
            return Boolean.TRUE.equals(result);
        } catch (Exception e) {
            logger.error("Failed to acquire lock: {}", lockKey, e);
            return false;
        }
    }
    
    private void releaseLock(String lockKey) {
        try {
            redisTemplate.delete(lockKey);
        } catch (Exception e) {
            logger.error("Failed to release lock: {}", lockKey, e);
        }
    }
    
    /**
     * Declare winner for an auction
     */
    private void declareWinner(Auction auction) {
        try {
            // Find the highest bid for this auction
            List<Bid> bids = bidRepository.findByAuctionIdOrderByAmountDesc(auction.getId());
            
            if (bids != null && !bids.isEmpty()) {
                Bid winningBid = bids.get(0);
                auction.setWinnerId(winningBid.getBidderId());
                
                // Get winner name from User table
                try {
                    UUID winnerId = winningBid.getBidderId();
                    User winner = userRepository.findById(winnerId).orElse(null);
                    if (winner != null) {
                        auction.setWinnerName(winner.getUsername());
                        logger.info("Auction {} won by user {} ({})", auction.getId(), winner.getUsername(), winnerId);
                        
                        // Process auction payment (2.5% to admin, rest to seller)
                        try {
                            User adminUser = userRepository.findByUsername("admin").orElse(null);
                            if (adminUser == null) {
                                List<User> allUsers = userRepository.findAll();
                                adminUser = allUsers.stream()
                                    .filter(u -> "admin".equalsIgnoreCase(u.getUsername()))
                                    .findFirst()
                                    .orElse(null);
                            }
                            
                            if (adminUser != null) {
                                walletService.processAuctionPayment(
                                    winnerId,
                                    auction.getSellerId(),
                                    winningBid.getAmount(),
                                    auction.getId(),
                                    adminUser.getId()
                                );
                                logger.info("Processed payment for auction {}", auction.getId());
                            } else {
                                logger.warn("Admin user not found for payment processing");
                            }
                        } catch (Exception e) {
                            logger.error("Failed to process auction payment for auction {}", auction.getId(), e);
                            // Don't fail the entire winner declaration if payment fails
                        }
                    } else {
                        auction.setWinnerName("Unknown User");
                        logger.warn("Winner user not found for auction {}", auction.getId());
                    }
                } catch (Exception e) {
                    auction.setWinnerName("Unknown User");
                    logger.error("Failed to fetch winner name", e);
                }
            } else {
                logger.info("No bids for auction {}, no winner declared", auction.getId());
                auction.setWinnerId(null);
                auction.setWinnerName(null);
            }
        } catch (Exception e) {
            logger.error("Failed to declare winner for auction {}", auction.getId(), e);
        }
    }
    
    /**
     * Scheduled task to auto-end expired auctions and declare winners
     */
    @org.springframework.scheduling.annotation.Scheduled(fixedRate = 60000) // Run every minute
    public void autoEndExpiredAuctions() {
        try {
            List<Auction> activeAuctions = auctionRepository.findByStatus("ACTIVE");
            LocalDateTime now = LocalDateTime.now();
            
            for (Auction auction : activeAuctions) {
                if (now.isAfter(auction.getEndTime())) {
                    logger.info("Auto-ending expired auction: {}", auction.getId());
                    auction.setStatus("ENDED");
                    auction.setUpdatedAt(now);
                    
                    // Declare winner
                    declareWinner(auction);
                    
                    Auction savedAuction = auctionRepository.save(auction);
                    
                    // Update cache
                    try {
                        cacheAuction(savedAuction);
                    } catch (Exception e) {
                        logger.warn("Failed to cache ended auction", e);
                    }
                    
                    // Replicate update
                    replicateAuctionUpdate(savedAuction);
                    
                    // Send winner notification if there's a winner
                    if (savedAuction.getWinnerId() != null) {
                        sendWinnerNotification(savedAuction);
                    }
                }
            }
        } catch (Exception e) {
            logger.error("Failed to auto-end expired auctions", e);
        }
    }
    
    /**
     * Send winner notification (called from multiple places)
     */
    private void sendWinnerNotification(Auction auction) {
        try {
            if (auction.getWinnerId() == null) {
                return;
            }
            
            Map<String, Object> notification = new HashMap<>();
            notification.put("type", "AUCTION_WON");
            notification.put("auctionId", auction.getId().toString());
            notification.put("auctionTitle", auction.getTitle());
            notification.put("finalBidAmount", auction.getCurrentPrice());
            notification.put("endTime", auction.getEndTime());
            notification.put("message", "Congratulations! You won the auction: " + auction.getTitle());
            notification.put("timestamp", System.currentTimeMillis());
            
            webSocketHandler.sendToUser(auction.getWinnerId().toString(), notification);
            
            logger.info("Winner notification sent to user {} for auction {}", 
                       auction.getWinnerId(), auction.getId());
        } catch (Exception e) {
            logger.error("Failed to send winner notification", e);
        }
    }
    
    private void cacheAuction(Auction auction) {
        try {
            String cacheKey = AUCTION_CACHE_PREFIX + auction.getId();
            redisTemplate.opsForValue().set(cacheKey, auction, 300, TimeUnit.SECONDS); // 5 minutes cache
        } catch (Exception e) {
            logger.error("Failed to cache auction: {}", auction.getId(), e);
        }
    }
    
    private void replicateAuctionCreation(Auction auction) {
        try {
            CoordinatorService.ReplicationRequest request = new CoordinatorService.ReplicationRequest(
                UUID.randomUUID().toString(),
                "CREATE",
                "auctions",
                auction.getId().toString(),
                Map.of("id", auction.getId(), "title", auction.getTitle(), "currentPrice", auction.getCurrentPrice()),
                coordinatorService.getLogicalClock()
            );
            
            // Send to all peers
            for (Map.Entry<Integer, CoordinatorService> entry : coordinatorService.getPeerServices().entrySet()) {
                try {
                    entry.getValue().replicateData(request);
                } catch (Exception e) {
                    logger.warn("Failed to replicate auction creation to server {}", entry.getKey());
                }
            }
            
        } catch (Exception e) {
            logger.error("Failed to replicate auction creation", e);
        }
    }
    
    private void replicateBidCreation(Bid bid) {
        try {
            CoordinatorService.ReplicationRequest request = new CoordinatorService.ReplicationRequest(
                UUID.randomUUID().toString(),
                "CREATE",
                "bids",
                bid.getId().toString(),
                Map.of("id", bid.getId(), "auctionId", bid.getAuctionId(), "amount", bid.getAmount()),
                coordinatorService.getLogicalClock()
            );
            
            // Send to all peers
            for (Map.Entry<Integer, CoordinatorService> entry : coordinatorService.getPeerServices().entrySet()) {
                try {
                    entry.getValue().replicateData(request);
                } catch (Exception e) {
                    logger.warn("Failed to replicate bid creation to server {}", entry.getKey());
                }
            }
            
        } catch (Exception e) {
            logger.error("Failed to replicate bid creation", e);
        }
    }
    
    private void replicateAuctionUpdate(Auction auction) {
        try {
            Map<String, Object> data = new HashMap<>();
            data.put("status", auction.getStatus());
            data.put("currentPrice", auction.getCurrentPrice());
            if (auction.getWinnerId() != null) {
                data.put("winnerId", auction.getWinnerId());
            }
            if (auction.getWinnerName() != null) {
                data.put("winnerName", auction.getWinnerName());
            }
            
            CoordinatorService.ReplicationRequest request = new CoordinatorService.ReplicationRequest(
                UUID.randomUUID().toString(),
                "UPDATE",
                "auctions",
                auction.getId().toString(),
                data,
                coordinatorService.getLogicalClock()
            );
            
            // Send to all peers
            for (Map.Entry<Integer, CoordinatorService> entry : coordinatorService.getPeerServices().entrySet()) {
                try {
                    entry.getValue().replicateData(request);
                } catch (Exception e) {
                    logger.warn("Failed to replicate auction update to server {}", entry.getKey());
                }
            }
            
        } catch (Exception e) {
            logger.error("Failed to replicate auction update", e);
        }
    }
    
    private void executeBidInsert(Map<String, Object> data) {
        Bid bid = new Bid();
        bid.setId(UUID.fromString(data.get("id").toString()));
        bid.setAuctionId(UUID.fromString(data.get("auctionId").toString()));
        bid.setBidderId(UUID.fromString(data.get("bidderId").toString()));
        bid.setAmount(new BigDecimal(data.get("amount").toString()));
        bid.setTimestamp((LocalDateTime) data.get("timestamp"));
        bid.setLogicalTimestamp((Integer) data.get("logicalTimestamp"));
        bid.setServerId((Integer) data.get("serverId"));
        
        bidRepository.save(bid);
    }
    
    private void executeAuctionInsert(Map<String, Object> data) {
        Auction auction = new Auction();
        auction.setId(UUID.fromString(data.get("id").toString()));
        auction.setTitle(data.get("title").toString());
        auction.setDescription(data.get("description").toString());
        auction.setStartingPrice(new BigDecimal(data.get("startingPrice").toString()));
        auction.setCurrentPrice(new BigDecimal(data.get("currentPrice").toString()));
        auction.setEndTime((LocalDateTime) data.get("endTime"));
        auction.setSellerId(UUID.fromString(data.get("sellerId").toString()));
        auction.setStatus(data.get("status").toString());
        auction.setCreatedAt((LocalDateTime) data.get("createdAt"));
        auction.setUpdatedAt((LocalDateTime) data.get("updatedAt"));
        
        auctionRepository.save(auction);
    }
    
    private void executeAuctionUpdate(String recordId, Map<String, Object> data) {
        Auction auction = auctionRepository.findById(UUID.fromString(recordId)).orElse(null);
        if (auction != null) {
            if (data.containsKey("status")) {
                auction.setStatus(data.get("status").toString());
            }
            if (data.containsKey("currentPrice")) {
                auction.setCurrentPrice(new BigDecimal(data.get("currentPrice").toString()));
            }
            if (data.containsKey("winnerId")) {
                auction.setWinnerId(UUID.fromString(data.get("winnerId").toString()));
            }
            if (data.containsKey("winnerName")) {
                auction.setWinnerName(data.get("winnerName").toString());
            }
            auction.setUpdatedAt(LocalDateTime.now());
            auctionRepository.save(auction);
        }
    }
    
    private void executeBidUpdate(String recordId, Map<String, Object> data) {
        // Bid updates are typically not allowed, but implementation provided for completeness
        logger.warn("Bid update requested for record {}: {}", recordId, data);
    }
    
    private void executeBidDelete(String recordId) {
        bidRepository.deleteById(UUID.fromString(recordId));
    }
    
    private void executeAuctionDelete(String recordId) {
        auctionRepository.deleteById(UUID.fromString(recordId));
    }
    
    /**
     * Update an existing auction
     */
    @Transactional
    public Auction updateAuction(Auction auction) {
        try {
            auction.setUpdatedAt(LocalDateTime.now());
            Auction updated = auctionRepository.save(auction);
            cacheAuction(updated);
            logger.info("Updated auction: {}", auction.getId());
            return updated;
        } catch (Exception e) {
            logger.error("Failed to update auction: {}", auction.getId(), e);
            throw new RuntimeException("Failed to update auction: " + e.getMessage(), e);
        }
    }
    
    /**
     * Force delete a flagged auction (admin only)
     */
    @Transactional
    public void forceDeleteAuction(String auctionId) {
        try {
            UUID auctionUUID = UUID.fromString(auctionId);
            Auction auction = auctionRepository.findById(auctionUUID)
                .orElseThrow(() -> new RuntimeException("Auction not found: " + auctionId));
            
            if (!auction.getIsFlagged()) {
                throw new RuntimeException("Only flagged auctions can be force deleted");
            }
            
            // Delete all bids for this auction
            List<Bid> bids = bidRepository.findByAuctionIdOrderByTimestampDesc(auctionUUID);
            bidRepository.deleteAll(bids);
            
            // Delete the auction
            auctionRepository.delete(auction);
            
            // Remove from cache
            try {
                redisTemplate.delete(AUCTION_CACHE_PREFIX + auctionId);
            } catch (Exception e) {
                logger.warn("Failed to remove auction from cache", e);
            }
            
            logger.info("Force deleted flagged auction: {}", auctionId);
        } catch (Exception e) {
            logger.error("Failed to force delete auction: {}", auctionId, e);
            throw new RuntimeException("Failed to force delete auction: " + e.getMessage(), e);
        }
    }
    
    // Getters for accessing coordinator service properties
    public int getLogicalClock() {
        return coordinatorService.getLogicalClock();
    }
}