package com.auction.system.controller;

import com.auction.system.model.Auction;
import com.auction.system.model.Bid;
import com.auction.system.service.AuctionService;
import com.auction.system.service.DistributedCoordinatorService;
import com.auction.system.service.LamportClockService;
import com.auction.system.service.AuctionReportService;
import com.auction.system.dto.BidRequest;
import com.auction.system.dto.AuctionRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.hibernate.exception.DataException;

/**
 * REST Controller for auction operations
 */
@RestController
@RequestMapping("/api/auctions")
@CrossOrigin(origins = "*")
public class AuctionController {
    
    private static final Logger logger = LoggerFactory.getLogger(AuctionController.class);
    
    @Autowired
    private AuctionService auctionService;
    
    @Autowired
    private LamportClockService lamportClockService;
    
    @Autowired
    private DistributedCoordinatorService coordinatorService;
    
    @Autowired
    private AuctionReportService reportService;
    
    /**
     * Get all auctions
     */
    @GetMapping
    public ResponseEntity<List<Auction>> getAllAuctions() {
        try {
            List<Auction> auctions = auctionService.getAllAuctions();
            return ResponseEntity.ok(auctions);
        } catch (Exception e) {
            logger.error("Failed to get all auctions", e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Get all active auctions
     */
    @GetMapping("/active")
    public ResponseEntity<List<Auction>> getActiveAuctions() {
        try {
            List<Auction> auctions = auctionService.getActiveAuctions();
            return ResponseEntity.ok(auctions);
        } catch (Exception e) {
            logger.error("Failed to get active auctions", e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Get auctions by seller
     */
    @GetMapping("/seller/{sellerId}")
    public ResponseEntity<List<Auction>> getAuctionsBySeller(@PathVariable String sellerId) {
        try {
            List<Auction> auctions = auctionService.getAuctionsBySeller(sellerId);
            return ResponseEntity.ok(auctions);
        } catch (Exception e) {
            logger.error("Failed to get auctions by seller: {}", sellerId, e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    
    /**
     * Create a new auction
     */
    @PostMapping
    public ResponseEntity<?> createAuction(@Valid @RequestBody AuctionRequest request) {
        try {
            // Validate price range (max 99,999,999.99 for DECIMAL(10,2))
            if (request.getStartingPrice() != null) {
                BigDecimal maxPrice = new BigDecimal("99999999.99");
                if (request.getStartingPrice().compareTo(maxPrice) > 0) {
                    Map<String, Object> error = new HashMap<>();
                    error.put("error", "Starting price cannot exceed 99,999,999.99");
                    error.put("message", "The maximum allowed price is 99,999,999.99");
                    return ResponseEntity.badRequest().body(error);
                }
            }
            
            int timestamp = lamportClockService.incrementAndGet();
            
            Auction auction = new Auction();
            auction.setTitle(request.getTitle());
            auction.setDescription(request.getDescription());
            auction.setStartingPrice(request.getStartingPrice());
            auction.setCurrentPrice(request.getStartingPrice());
            auction.setEndTime(request.getEndTime());
            auction.setSellerId(UUID.fromString(request.getSellerId()));
            auction.setImageUrl(request.getImageUrl());
            
            Auction createdAuction = auctionService.createAuction(auction);
            
            logger.info("Created auction {} at timestamp {}", createdAuction.getId(), timestamp);
            return ResponseEntity.ok(createdAuction);
            
        } catch (org.hibernate.exception.DataException e) {
            // Handle database constraint violations
            Map<String, Object> error = new HashMap<>();
            if (e.getMessage() != null && e.getMessage().contains("numeric field overflow")) {
                error.put("error", "Price too large");
                error.put("message", "Starting price cannot exceed 99,999,999.99");
            } else {
                error.put("error", "Database error");
                error.put("message", e.getMessage());
            }
            return ResponseEntity.badRequest().body(error);
        } catch (Exception e) {
            logger.error("Failed to create auction", e);
            Map<String, Object> error = new HashMap<>();
            error.put("error", "Failed to create auction");
            error.put("message", e.getMessage());
            return ResponseEntity.internalServerError().body(error);
        }
    }
    
    /**
     * Place a bid on an auction
     */
    @PostMapping("/{auctionId}/bids")
    public ResponseEntity<?> placeBid(@PathVariable String auctionId, 
                                       @Valid @RequestBody BidRequest request) {
        try {
            int timestamp = lamportClockService.incrementAndGet();
            
            Bid bid = auctionService.placeBid(
                auctionId,
                request.getBidderId(),
                request.getAmount(),
                timestamp
            );
            
            logger.info("Placed bid {} on auction {} at timestamp {}", 
                       bid.getId(), auctionId, timestamp);
            
            return ResponseEntity.ok(bid);
            
        } catch (RuntimeException e) {
            logger.error("Failed to place bid on auction: {}", auctionId, e);
            Map<String, Object> error = new HashMap<>();
            error.put("error", "Bid failed");
            error.put("message", e.getMessage());
            return ResponseEntity.badRequest().body(error);
        } catch (Exception e) {
            logger.error("Failed to place bid on auction: {}", auctionId, e);
            Map<String, Object> error = new HashMap<>();
            error.put("error", "Bid failed");
            error.put("message", "An unexpected error occurred. Please try again.");
            return ResponseEntity.badRequest().body(error);
        }
    }
    
    /**
     * Get bids for an auction with bidder names
     */
    @GetMapping("/{auctionId}/bids")
    public ResponseEntity<List<com.auction.system.dto.BidWithBidderName>> getBidsForAuction(@PathVariable String auctionId) {
        try {
            List<com.auction.system.dto.BidWithBidderName> bids = auctionService.getBidsWithBidderNames(auctionId);
            return ResponseEntity.ok(bids);
        } catch (Exception e) {
            logger.error("Failed to get bids for auction: {}", auctionId, e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * End an auction
     */
    @PostMapping("/{auctionId}/end")
    public ResponseEntity<Auction> endAuction(@PathVariable String auctionId) {
        try {
            int timestamp = lamportClockService.incrementAndGet();
            
            Auction auction = auctionService.endAuction(auctionId);
            
            logger.info("Ended auction {} at timestamp {}", auctionId, timestamp);
            return ResponseEntity.ok(auction);
            
        } catch (Exception e) {
            logger.error("Failed to end auction: {}", auctionId, e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Report an auction
     * POST /api/auctions/{auctionId}/report
     */
    @PostMapping("/{auctionId}/report")
    public ResponseEntity<?> reportAuction(
            @PathVariable String auctionId,
            @RequestParam("reportedByUserId") String reportedByUserId,
            @RequestParam("reason") String reason,
            @RequestParam(value = "evidence", required = false) MultipartFile evidence) {
        try {
            UUID auctionIdUUID = UUID.fromString(auctionId);
            UUID reportedByUserIdUUID = UUID.fromString(reportedByUserId);
            
            com.auction.system.model.AuctionReport report = reportService.createReport(
                auctionIdUUID, 
                reportedByUserIdUUID, 
                reason, 
                evidence
            );
            
            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("message", "Auction reported successfully");
            response.put("reportId", report.getId().toString());
            
            logger.info("Auction {} reported by user {}", auctionId, reportedByUserId);
            return ResponseEntity.ok(response);
            
        } catch (RuntimeException e) {
            logger.error("Failed to report auction: {}", auctionId, e);
            Map<String, Object> error = new HashMap<>();
            error.put("success", false);
            error.put("message", e.getMessage());
            return ResponseEntity.badRequest().body(error);
        } catch (Exception e) {
            logger.error("Failed to report auction: {}", auctionId, e);
            Map<String, Object> error = new HashMap<>();
            error.put("success", false);
            error.put("message", "An unexpected error occurred. Please try again.");
            return ResponseEntity.internalServerError().body(error);
        }
    }
    
    /**
     * Get server status including logical clock
     */
    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> getServerStatus() {
        try {
            Map<String, Object> status = new HashMap<>();
            status.put("logicalClock", lamportClockService.getCurrentTime());
            status.put("timestamp", System.currentTimeMillis());
            status.put("serverHealthy", true);
            status.put("serverId", coordinatorService.getServerId());
            status.put("isCoordinator", coordinatorService.isCoordinator());
            status.put("coordinatorId", coordinatorService.getCoordinatorId());
            
            return ResponseEntity.ok(status);
        } catch (Exception e) {
            logger.error("Failed to get server status", e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Debug endpoint to test auction retrieval
     */
    @GetMapping("/debug/{auctionId}")
    public ResponseEntity<Map<String, Object>> debugAuction(@PathVariable String auctionId) {
        try {
            logger.info("Debug: Getting auction with ID: {}", auctionId);
            
            // Try to get auction
            Auction auction = auctionService.getAuction(auctionId);
            
            Map<String, Object> debug = Map.of(
                "auctionId", auctionId,
                "auctionFound", auction != null,
                "auctionTitle", auction != null ? auction.getTitle() : "null",
                "timestamp", System.currentTimeMillis()
            );
            
            return ResponseEntity.ok(debug);
        } catch (Exception e) {
            logger.error("Debug failed for auction: {}", auctionId, e);
            return ResponseEntity.ok(Map.of(
                "auctionId", auctionId,
                "error", e.getMessage(),
                "timestamp", System.currentTimeMillis()
            ));
        }
    }
    
    /**
     * Debug endpoint to list all auctions
     */
    @GetMapping("/debug/all")
    public ResponseEntity<Map<String, Object>> debugAllAuctions() {
        try {
            List<Auction> auctions = auctionService.getAllAuctions();
            
            Map<String, Object> debug = Map.of(
                "totalAuctions", auctions.size(),
                "auctions", auctions.stream().map(a -> Map.of(
                    "id", a.getId().toString(),
                    "title", a.getTitle(),
                    "status", a.getStatus()
                )).collect(java.util.stream.Collectors.toList()),
                "timestamp", System.currentTimeMillis()
            );
            
            return ResponseEntity.ok(debug);
        } catch (Exception e) {
            logger.error("Debug failed for all auctions", e);
            return ResponseEntity.ok(Map.of(
                "error", e.getMessage(),
                "timestamp", System.currentTimeMillis()
            ));
        }
    }
    
    /**
     * Get auction by ID - This must be last to avoid route conflicts
     */
    @GetMapping("/{auctionId}")
    public ResponseEntity<Auction> getAuction(@PathVariable String auctionId) {
        try {
            logger.info("Getting auction with ID: {}", auctionId);
            Auction auction = auctionService.getAuction(auctionId);
            if (auction == null) {
                logger.warn("Auction not found: {}", auctionId);
                return ResponseEntity.notFound().build();
            }
            logger.info("Found auction: {}", auction.getTitle());
            return ResponseEntity.ok(auction);
        } catch (Exception e) {
            logger.error("Failed to get auction: {}", auctionId, e);
            return ResponseEntity.internalServerError().build();
        }
    }
}