package com.auction.system.service;

import com.auction.system.dto.BidWithBidderName;
import com.auction.system.exception.ApiException;
import com.auction.system.exception.BidRejectedException;
import com.auction.system.exception.InsufficientFundsException;
import com.auction.system.model.Auction;
import com.auction.system.model.Bid;
import com.auction.system.model.BidAlert;
import com.auction.system.model.FailedBid;
import com.auction.system.model.User;
import com.auction.system.realtime.RealtimeBroadcaster;
import com.auction.system.repository.AuctionRepository;
import com.auction.system.repository.BidAlertRepository;
import com.auction.system.repository.BidRepository;
import com.auction.system.repository.FailedBidRepository;
import com.auction.system.repository.UserRepository;
import com.auction.system.rmi.CoordinatorService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Sort;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;
import java.util.stream.Collectors;

/**
 * Service for managing auctions and bids.
 *
 * Every change to an auction happens in one short transaction that holds the auction's
 * row lock, so the three nodes cannot accept conflicting bids or settle an auction twice.
 * Notifications, replication and bookkeeping run after that transaction commits.
 */
@Service
public class AuctionService {
    
    private static final Logger logger = LoggerFactory.getLogger(AuctionService.class);
    
    private static final String BID_LOCK_PREFIX = "bid_lock:";
    private static final String AUCTION_CACHE_PREFIX = "auction:";
    private static final Duration LOCK_TTL = Duration.ofSeconds(30);
    private static final long LOCK_WAIT_MS = 2000;
    private static final BigDecimal MAX_INCREMENT = new BigDecimal("1000");
    
    /** Delete the lock only if it is still ours; it may have expired and been taken by another node. */
    private static final DefaultRedisScript<Long> RELEASE_LOCK = new DefaultRedisScript<>(
            "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
            Long.class);
    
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
    private StringRedisTemplate stringRedisTemplate;
    
    @Autowired
    private DistributedCoordinatorService coordinatorService;
    
    @Autowired
    private LamportClockService lamportClockService;
    
    @Autowired
    private RealtimeBroadcaster broadcaster;
    
    @Autowired
    private ImageAnalysisService imageAnalysisService;
    
    @Autowired
    private WalletService walletService;
    
    @Autowired
    private UserMessageService userMessageService;
    
    private TransactionTemplate transactions;
    
    @Autowired
    void setTransactionManager(PlatformTransactionManager transactionManager) {
        this.transactions = new TransactionTemplate(transactionManager);
    }
    
    // ========== LISTING ==========
    
    /**
     * Create a new auction. It stays PENDING until its image is approved and the listing fee is paid.
     */
    public Auction createAuction(Auction auction) {
        User seller = userRepository.findById(auction.getSellerId())
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Seller not found"));
        if (seller.isAdmin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Admin cannot create auctions");
        }
        if (!seller.canPerformActions()) {
            throw new ApiException(HttpStatus.FORBIDDEN, blockedReason(seller));
        }
        
        LocalDateTime now = LocalDateTime.now();
        auction.setId(UUID.randomUUID());
        auction.setCreatedAt(now);
        auction.setUpdatedAt(now);
        auction.setStatus("PENDING");
        auction.setImageValidationStatus("pending");
        // Saved (and committed) before the analysis starts, which reads it from another thread
        Auction saved = auctionRepository.save(auction);
        
        cacheAuction(saved);
        replicateAuctionCreation(saved);
        logger.info("Created auction: {}", saved.getId());
        
        imageAnalysisService.analyzeAuctionImage(saved.getId());
        return saved;
    }
    
    /**
     * Put a pending auction live and charge its listing fee, together or not at all.
     *
     * @param reviewerId the admin who approved it, or null for the automatic image check
     * @throws InsufficientFundsException when the seller cannot pay; the auction stays pending
     */
    public Auction approveListing(UUID auctionId, UUID reviewerId, String notes) {
        User admin = userRepository.findByUsername(User.ADMIN_USERNAME)
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "There is no admin account to receive the listing fee"));
        
        Auction approved = modify(auctionId, auction -> {
            if ("PENDING".equals(auction.getStatus())) {
                if (!auction.getEndTime().isAfter(LocalDateTime.now())) {
                    throw new ApiException(HttpStatus.CONFLICT, "This auction's end time has already passed, so it cannot go live");
                }
                walletService.deductListingFee(auction.getSellerId(), auction.getStartingPrice(), auctionId, admin.getId());
                auction.setStatus("ACTIVE");
            }
            auction.setImageValidationStatus("approved");
            auction.setValidatedAt(LocalDateTime.now());
            auction.setValidatedByAdminId(reviewerId);
            if (notes != null && !notes.isBlank()) {
                auction.setImageValidationNotes(notes);
            }
        });
        
        message(approved.getSellerId(), reviewerId, approved.getId(), "IMAGE_APPROVED",
                "Your auction is live", "\"" + approved.getTitle() + "\" passed review and is now open for bids.", "ACCEPTED");
        return approved;
    }
    
    /**
     * Change an auction while holding its lock, then tell everyone watching.
     */
    public Auction modify(UUID auctionId, Consumer<Auction> change) {
        Auction updated = transactions.execute(status -> {
            Auction auction = lock(auctionId);
            change.accept(auction);
            auction.setUpdatedAt(LocalDateTime.now());
            return auctionRepository.save(auction);
        });
        announceUpdate(updated);
        return updated;
    }
    
    // ========== BIDDING ==========
    
    /**
     * Place a bid
     */
    public Bid placeBid(String auctionId, String bidderId, BigDecimal requestedAmount, int logicalTimestamp) {
        UUID auctionUuid = parseId(auctionId, "Auction not found");
        UUID bidderUuid = parseId(bidderId, "Bidder not found");
        BigDecimal amount = requestedAmount.setScale(2, RoundingMode.HALF_UP);
        
        String lockKey = BID_LOCK_PREFIX + auctionUuid;
        String lockToken = acquireLock(lockKey);
        AcceptedBid accepted;
        try {
            accepted = transactions.execute(status -> acceptBid(auctionUuid, bidderUuid, amount, logicalTimestamp));
        } catch (BidRejectedException e) {
            // The transaction is over, so this record survives its rollback
            recordFailedBid(auctionUuid, bidderUuid, amount, e, logicalTimestamp);
            throw e;
        } finally {
            releaseLock(lockKey, lockToken);
        }
        
        Bid bid = accepted.bid();
        logger.info("Bid {} of {} accepted on auction {}", bid.getId(), amount, auctionUuid);
        
        cacheAuction(accepted.auction());
        replicateBidCreation(bid);
        broadcaster.auctionEvent("BID_UPDATE", auctionUuid, logicalTimestamp, Map.of(
                "bid", toResponse(bid, accepted.bidderName()),
                "currentPrice", amount,
                "auctionTitle", accepted.auction().getTitle()));
        if (accepted.previousLeader() != null && !accepted.previousLeader().equals(bidderUuid)) {
            broadcaster.toUser(accepted.previousLeader(), Map.of(
                    "type", "OUTBID",
                    "auctionId", auctionUuid.toString(),
                    "auctionTitle", accepted.auction().getTitle(),
                    "currentPrice", amount,
                    "message", "You've been outbid on " + accepted.auction().getTitle()));
        }
        checkSuspiciousBidActivity(auctionUuid, bidderUuid, amount, accepted.previousPrice());
        return bid;
    }
    
    private record AcceptedBid(Bid bid, Auction auction, String bidderName, BigDecimal previousPrice, UUID previousLeader) {
    }
    
    /** Checks every rule and stores the bid. Runs inside a transaction holding the auction's lock. */
    private AcceptedBid acceptBid(UUID auctionId, UUID bidderId, BigDecimal amount, int logicalTimestamp) {
        Auction auction = auctionRepository.findByIdForUpdate(auctionId)
                .orElseThrow(() -> new BidRejectedException("VALIDATION_ERROR", "Auction not found"));
        
        // Auction Safety Lock: no bidding while an auction is flagged and its seller is unverified
        if (Boolean.TRUE.equals(auction.getIsFlagged())) {
            boolean verified = userRepository.findById(auction.getSellerId())
                    .map(seller -> Boolean.TRUE.equals(seller.getIsVerifiedSeller())).orElse(false);
            if (!verified) {
                throw new BidRejectedException("AUCTION_SAFETY_LOCK",
                        "This auction has been flagged and the seller is unverified. Bidding is paused for safety.");
            }
        }
        if (auction.isLocked()) {
            throw new BidRejectedException("AUCTION_LOCKED", "This auction is very busy. Try again in a few seconds.");
        }
        if ("rejected".equals(auction.getImageValidationStatus())) {
            throw new BidRejectedException("IMAGE_REJECTED", "This auction's image was rejected, so bidding is closed.");
        }
        if ("PENDING".equals(auction.getStatus())) {
            throw new BidRejectedException("IMAGE_PENDING", "This auction is still under review. Bidding opens once it is approved.");
        }
        if (!"ACTIVE".equals(auction.getStatus()) || !LocalDateTime.now().isBefore(auction.getEndTime())) {
            throw new BidRejectedException("AUCTION_ENDED", "This auction has ended");
        }
        
        User bidder = userRepository.findById(bidderId)
                .orElseThrow(() -> new BidRejectedException("USER_NOT_FOUND", "Bidder not found"));
        if (!bidder.canPerformActions()) {
            throw new BidRejectedException("USER_SUSPENDED", blockedReason(bidder));
        }
        if (bidder.isAdmin()) {
            throw new BidRejectedException("ADMIN_BID", "Admin cannot place bids on auctions");
        }
        if (bidderId.equals(auction.getSellerId())) {
            throw new BidRejectedException("CREATOR_BID", "You cannot bid on your own auction");
        }
        
        BigDecimal currentPrice = auction.getCurrentPrice();
        if (amount.compareTo(currentPrice) <= 0) {
            throw new BidRejectedException("VALIDATION_ERROR", "Bid must be higher than the current price of ₹" + currentPrice);
        }
        BigDecimal highestAllowed = currentPrice.add(MAX_INCREMENT);
        if (amount.compareTo(highestAllowed) > 0) {
            throw new BidRejectedException("VALIDATION_ERROR",
                    "Bid cannot be more than ₹1000 above the current price (₹" + highestAllowed + " at most)");
        }
        
        BigDecimal available = walletService.lockAvailableBalance(
                bidderId, auctionRepository.sumLeadingBids(bidderId, auctionId));
        if (available.compareTo(amount) < 0) {
            throw new BidRejectedException("INSUFFICIENT_FUNDS",
                    "You have ₹" + available.max(BigDecimal.ZERO) + " available after your other leading bids. Add funds to bid ₹" + amount + ".");
        }
        
        UUID previousLeader = bidRepository.findFirstByAuctionIdOrderByAmountDesc(auctionId)
                .map(Bid::getBidderId).orElse(null);
        
        Bid bid = new Bid();
        bid.setId(UUID.randomUUID());
        bid.setAuctionId(auctionId);
        bid.setBidderId(bidderId);
        bid.setAmount(amount);
        bid.setTimestamp(LocalDateTime.now());
        bid.setLogicalTimestamp(logicalTimestamp);
        bid.setServerId(coordinatorService.getServerId());
        Bid saved = bidRepository.save(bid);
        
        auction.setCurrentPrice(amount);
        auction.setUpdatedAt(LocalDateTime.now());
        auctionRepository.save(auction);
        return new AcceptedBid(saved, auction, bidder.getUsername(), currentPrice, previousLeader);
    }
    
    private void recordFailedBid(UUID auctionId, UUID bidderId, BigDecimal amount, BidRejectedException reason, int logicalTimestamp) {
        try {
            FailedBid failedBid = new FailedBid();
            // The columns are foreign keys, so an unknown id is left out
            failedBid.setAuctionId(auctionRepository.existsById(auctionId) ? auctionId : null);
            failedBid.setBidderId(userRepository.existsById(bidderId) ? bidderId : null);
            failedBid.setAmount(amount);
            failedBid.setErrorMessage(reason.getMessage());
            failedBid.setErrorType(reason.getType());
            failedBid.setServerId(coordinatorService.getServerId());
            failedBid.setLogicalTimestamp(logicalTimestamp);
            failedBidRepository.save(failedBid);
        } catch (Exception e) {
            logger.error("Could not record the failed bid", e);
        }
    }
    
    /**
     * Raise alerts for admins. Runs after the bid is stored and never affects it.
     */
    private void checkSuspiciousBidActivity(UUID auctionId, UUID bidderId, BigDecimal amount, BigDecimal previousPrice) {
        try {
            // Includes the bid that was just placed
            List<Bid> recent = new ArrayList<>(bidRepository.findByAuctionIdAndBidderIdAndTimestampAfter(
                    auctionId, bidderId, LocalDateTime.now().minusMinutes(5)));
            recent.sort(Comparator.comparing(Bid::getAmount));
            
            if (recent.size() > 5) {
                createBidAlert(auctionId, bidderId, "RAPID_BIDDING", BidAlert.Severity.MEDIUM,
                        "Placed " + recent.size() + " bids in the last 5 minutes");
            }
            
            if (previousPrice.signum() > 0) {
                BigDecimal increase = amount.subtract(previousPrice)
                        .multiply(new BigDecimal("100"))
                        .divide(previousPrice, 0, RoundingMode.HALF_UP);
                if (increase.compareTo(new BigDecimal("50")) > 0) {
                    createBidAlert(auctionId, bidderId, "LARGE_FLUCTUATION", BidAlert.Severity.HIGH,
                            "Raised the price by " + increase + "% in one bid");
                }
            }
            
            if (recent.size() >= 4) {
                BigDecimal step = recent.get(1).getAmount().subtract(recent.get(0).getAmount());
                boolean sameStep = true;
                for (int i = 2; i < recent.size() && sameStep; i++) {
                    sameStep = recent.get(i).getAmount().subtract(recent.get(i - 1).getAmount()).compareTo(step) == 0;
                }
                if (sameStep) {
                    createBidAlert(auctionId, bidderId, "AUTO_BIDDING", BidAlert.Severity.MEDIUM,
                            "Bids keep rising by exactly ₹" + step + ", which may be automated");
                }
            }
        } catch (Exception e) {
            logger.error("Failed to check suspicious bid activity", e);
        }
    }
    
    private void createBidAlert(UUID auctionId, UUID bidderId, String type, BidAlert.Severity severity, String text) {
        BidAlert alert = new BidAlert();
        alert.setAuctionId(auctionId);
        alert.setBidderId(bidderId);
        alert.setAlertType(type);
        alert.setSeverity(severity);
        alert.setMessage(text);
        bidAlertRepository.save(alert);
        logger.warn("Bid alert: {} - {} ({})", type, text, severity);
    }
    
    // ========== READING ==========
    
    /**
     * Get auction by ID, or null when there is none
     */
    public Auction getAuction(String auctionId) {
        try {
            return auctionRepository.findById(UUID.fromString(auctionId)).orElse(null);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
    
    public List<Auction> getAllAuctions() {
        return auctionRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt"));
    }
    
    /**
     * Auctions open for bids, ending soonest first. Reading never changes anything:
     * finished auctions are settled by {@link #settleExpiredAuctions()}.
     */
    public List<Auction> getActiveAuctions() {
        return auctionRepository.findActiveAuctions(LocalDateTime.now());
    }
    
    public List<Auction> getAuctionsBySeller(String sellerId) {
        return auctionRepository.findBySellerId(parseId(sellerId, "Seller not found"));
    }
    
    public List<Bid> getBidsForAuction(String auctionId) {
        return bidRepository.findByAuctionIdOrderByTimestampDesc(parseId(auctionId, "Auction not found"));
    }
    
    public List<BidWithBidderName> getBidsWithBidderNames(String auctionId) {
        return withBidderNames(getBidsForAuction(auctionId));
    }
    
    public List<BidWithBidderName> getRecentBids() {
        return withBidderNames(bidRepository.findTop30ByOrderByTimestampDesc());
    }
    
    private List<BidWithBidderName> withBidderNames(List<Bid> bids) {
        Set<UUID> bidderIds = bids.stream().map(Bid::getBidderId).collect(Collectors.toSet());
        Map<UUID, String> names = userRepository.findAllById(bidderIds).stream()
                .collect(Collectors.toMap(User::getId, User::getUsername));
        return bids.stream().map(bid -> toResponse(bid, names.getOrDefault(bid.getBidderId(), "Unknown"))).toList();
    }
    
    private BidWithBidderName toResponse(Bid bid, String bidderName) {
        return new BidWithBidderName(bid.getId(), bid.getAuctionId(), bid.getBidderId(), bidderName,
                bid.getAmount(), bid.getTimestamp(), bid.getLogicalTimestamp(), bid.getServerId());
    }
    
    public int getTotalBidsCount() {
        return (int) bidRepository.count();
    }
    
    // ========== ENDING ==========
    
    /**
     * End an auction now, whatever its deadline. Ending one that already ended changes nothing.
     */
    public Auction endAuctionEarly(String auctionId) {
        return settle(parseId(auctionId, "Auction not found"), true);
    }
    
    /**
     * Settle auctions whose time is up. Every node runs this; the row lock makes sure
     * only one of them settles each auction.
     */
    @Scheduled(fixedDelay = 2000)
    public void settleExpiredAuctions() {
        List<UUID> expired;
        try {
            expired = auctionRepository.findExpiredAuctionIds(LocalDateTime.now());
        } catch (Exception e) {
            logger.error("Could not look for expired auctions", e);
            return;
        }
        for (UUID auctionId : expired) {
            try {
                settle(auctionId, false);
            } catch (Exception e) {
                logger.error("Could not settle auction {}, will retry", auctionId, e);
            }
        }
    }
    
    private record Settlement(Auction auction, boolean changed, boolean paid) {
    }
    
    private Auction settle(UUID auctionId, boolean early) {
        Settlement result = transactions.execute(status -> {
            Auction auction = lock(auctionId);
            LocalDateTime now = LocalDateTime.now();
            if (!"ACTIVE".equals(auction.getStatus()) || (!early && now.isBefore(auction.getEndTime()))) {
                return new Settlement(auction, false, false);
            }
            auction.setStatus("ENDED");
            auction.setUpdatedAt(now);
            if (now.isBefore(auction.getEndTime())) {
                auction.setEndTime(now);
            }
            
            boolean paid = false;
            Bid winningBid = bidRepository.findFirstByAuctionIdOrderByAmountDesc(auctionId).orElse(null);
            if (winningBid != null) {
                UUID winnerId = winningBid.getBidderId();
                auction.setWinnerId(winnerId);
                auction.setWinnerName(userRepository.findById(winnerId).map(User::getUsername).orElse("Unknown user"));
                User admin = userRepository.findByUsername(User.ADMIN_USERNAME).orElse(null);
                if (admin == null) {
                    logger.error("Auction {} has a winner but there is no admin account, so no payment was taken", auctionId);
                } else {
                    paid = walletService.settleAuction(
                            winnerId, auction.getSellerId(), winningBid.getAmount(), auctionId, admin.getId());
                }
            }
            return new Settlement(auctionRepository.save(auction), true, paid);
        });
        
        Auction auction = result.auction();
        if (result.changed()) {
            logger.info("Auction {} ended, winner: {}", auctionId, auction.getWinnerName());
            announceUpdate(auction);
            tellParticipants(auction, result.paid());
        }
        return auction;
    }
    
    private void tellParticipants(Auction auction, boolean paid) {
        String title = "\"" + auction.getTitle() + "\"";
        if (auction.getWinnerId() == null) {
            message(auction.getSellerId(), null, auction.getId(), "AUCTION_UNSOLD",
                    "Your auction ended without bids", title + " closed with no bids.", "REVIEWED");
            return;
        }
        String price = "₹" + auction.getCurrentPrice();
        message(auction.getWinnerId(), null, auction.getId(), "AUCTION_WON", "You won " + title,
                paid ? "You won " + title + " for " + price + ". The amount was paid from your wallet."
                     : "You won " + title + " for " + price + ", but the payment could not be taken from your wallet. "
                        + "Add funds and contact the admin to complete it.",
                paid ? "ACCEPTED" : "PENDING");
        message(auction.getSellerId(), null, auction.getId(), "AUCTION_SOLD", "Your auction sold",
                title + " sold to " + auction.getWinnerName() + " for " + price
                        + (paid ? ". The payout, less the 2.5% fee, is in your wallet." : ". Payment from the buyer is still outstanding."),
                paid ? "ACCEPTED" : "PENDING");
        broadcaster.toUser(auction.getWinnerId(), Map.of(
                "type", "AUCTION_WON",
                "auctionId", auction.getId().toString(),
                "auctionTitle", auction.getTitle(),
                "finalBidAmount", auction.getCurrentPrice(),
                "message", "You won " + auction.getTitle() + " for " + price));
    }
    
    // ========== SHARED HELPERS ==========
    
    private Auction lock(UUID auctionId) {
        return auctionRepository.findByIdForUpdate(auctionId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Auction not found"));
    }
    
    private void announceUpdate(Auction auction) {
        cacheAuction(auction);
        replicateAuctionUpdate(auction);
        broadcaster.auctionEvent("AUCTION_UPDATE", auction.getId(), lamportClockService.incrementAndGet(),
                Map.of("auction", auction));
    }
    
    /** Leave a message in the user's inbox and let any open tab know. Never fails the caller. */
    private void message(UUID userId, UUID adminId, UUID auctionId, String type, String subject, String content, String status) {
        try {
            userMessageService.createMessage(userId, adminId, null, auctionId, type, subject, content, status);
            broadcaster.toUser(userId, Map.of("type", "MESSAGE", "auctionId", auctionId.toString(), "message", subject));
        } catch (Exception e) {
            logger.warn("Could not leave message for user {}: {}", userId, e.getMessage());
        }
    }
    
    private String blockedReason(User user) {
        return "BANNED".equals(user.getStatus()) ? "Your account is banned" : "Your account is suspended";
    }
    
    private UUID parseId(String id, String messageIfInvalid) {
        try {
            return UUID.fromString(id);
        } catch (IllegalArgumentException | NullPointerException e) {
            throw new ApiException(HttpStatus.NOT_FOUND, messageIfInvalid);
        }
    }
    
    /**
     * Queue bidders for one auction across nodes. This only smooths out contention: the
     * database row lock is what guarantees correctness, so bidding still works without Redis.
     *
     * @return the token needed to release the lock, or null if it was not taken
     */
    private String acquireLock(String lockKey) {
        String token = UUID.randomUUID().toString();
        long giveUpAt = System.currentTimeMillis() + LOCK_WAIT_MS;
        try {
            while (System.currentTimeMillis() < giveUpAt) {
                if (Boolean.TRUE.equals(stringRedisTemplate.opsForValue().setIfAbsent(lockKey, token, LOCK_TTL))) {
                    return token;
                }
                Thread.sleep(25);
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (Exception e) {
            logger.warn("Redis lock unavailable, relying on the database lock: {}", e.getMessage());
        }
        return null;
    }
    
    private void releaseLock(String lockKey, String token) {
        if (token == null) {
            return;
        }
        try {
            stringRedisTemplate.execute(RELEASE_LOCK, List.of(lockKey), token);
        } catch (Exception e) {
            logger.warn("Could not release {}, it expires by itself: {}", lockKey, e.getMessage());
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
    
    private void cacheAuction(Auction auction) {
        try {
            String cacheKey = AUCTION_CACHE_PREFIX + auction.getId();
            redisTemplate.opsForValue().set(cacheKey, auction, 300, TimeUnit.SECONDS); // 5 minutes cache
        } catch (Exception e) {
            logger.warn("Failed to cache auction {}: {}", auction.getId(), e.getMessage());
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
                Map.of("id", bid.getId(), "auctionId", bid.getAuctionId(), "bidderId", bid.getBidderId(), "amount", bid.getAmount()),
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
     * Delete a flagged auction and its bids for good (admin only)
     */
    public void forceDeleteAuction(String auctionId) {
        UUID id = parseId(auctionId, "Auction not found");
        transactions.executeWithoutResult(status -> {
            Auction auction = lock(id);
            if (!Boolean.TRUE.equals(auction.getIsFlagged())) {
                throw new ApiException(HttpStatus.CONFLICT, "Only flagged auctions can be deleted");
            }
            bidRepository.deleteAll(bidRepository.findByAuctionIdOrderByTimestampDesc(id));
            bidRepository.flush();
            auctionRepository.delete(auction);
        });
        try {
            redisTemplate.delete(AUCTION_CACHE_PREFIX + id);
        } catch (Exception e) {
            logger.warn("Failed to remove auction from cache: {}", e.getMessage());
        }
        broadcaster.auctionEvent("AUCTION_DELETED", id, lamportClockService.incrementAndGet(), Map.of());
        logger.info("Deleted flagged auction: {}", id);
    }
    
    // Getters for accessing coordinator service properties
    public int getLogicalClock() {
        return coordinatorService.getLogicalClock();
    }
}
