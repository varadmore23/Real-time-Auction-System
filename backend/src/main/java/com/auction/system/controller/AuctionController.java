package com.auction.system.controller;

import com.auction.system.model.Auction;
import com.auction.system.service.AuctionService;
import com.auction.system.service.DistributedCoordinatorService;
import com.auction.system.service.LamportClockService;
import com.auction.system.service.AuctionReportService;
import com.auction.system.auth.AuthUser;
import com.auction.system.dto.BidRequest;
import com.auction.system.dto.BidWithBidderName;
import com.auction.system.exception.BidRejectedException;
import com.auction.system.dto.AuctionRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import jakarta.validation.Valid;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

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
    public List<Auction> getAllAuctions() {
        return auctionService.getAllAuctions();
    }
    
    /**
     * Get all active auctions
     */
    @GetMapping("/active")
    public List<Auction> getActiveAuctions() {
        return auctionService.getActiveAuctions();
    }
    
    /**
     * Get auctions by seller
     */
    @GetMapping("/seller/{sellerId}")
    public List<Auction> getAuctionsBySeller(@PathVariable String sellerId) {
        return auctionService.getAuctionsBySeller(sellerId);
    }
    
    /**
     * Create a new auction
     */
    @PostMapping
    public Auction createAuction(AuthUser me, @Valid @RequestBody AuctionRequest request) {
        lamportClockService.incrementAndGet();
        
        Auction auction = new Auction();
        auction.setTitle(request.getTitle().trim());
        auction.setDescription(request.getDescription() == null ? "" : request.getDescription().trim());
        auction.setStartingPrice(request.getStartingPrice());
        auction.setCurrentPrice(request.getStartingPrice());
        auction.setEndTime(request.getEndTime());
        auction.setSellerId(me.id());
        auction.setImageUrl(request.getImageUrl());
        return auctionService.createAuction(auction);
    }
    
    /**
     * Place a bid on an auction. The bidder is always the signed-in user.
     */
    @PostMapping("/{auctionId}/bids")
    public ResponseEntity<?> placeBid(AuthUser me, @PathVariable String auctionId,
                                      @Valid @RequestBody BidRequest request) {
        int timestamp = lamportClockService.incrementAndGet();
        try {
            return ResponseEntity.ok(auctionService.placeBid(
                    auctionId, me.id().toString(), request.getAmount(), timestamp));
        } catch (BidRejectedException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getType(), "message", e.getMessage()));
        }
    }
    
    /**
     * Get bids for an auction with bidder names
     */
    @GetMapping("/{auctionId}/bids")
    public List<BidWithBidderName> getBidsForAuction(@PathVariable String auctionId) {
        return auctionService.getBidsWithBidderNames(auctionId);
    }
    
    /**
     * End an auction
     */
    @PostMapping("/{auctionId}/end")
    public Auction endAuction(AuthUser me, @PathVariable String auctionId) {
        me.requireAdmin();
        return auctionService.endAuctionEarly(auctionId);
    }
    
    /**
     * Report an auction
     * POST /api/auctions/{auctionId}/report
     */
    @PostMapping("/{auctionId}/report")
    public ResponseEntity<?> reportAuction(
            AuthUser me,
            @PathVariable String auctionId,
            @RequestParam("reason") String reason,
            @RequestParam(value = "evidence", required = false) MultipartFile evidence) {
        try {
            UUID auctionIdUUID = UUID.fromString(auctionId);
            
            com.auction.system.model.AuctionReport report = reportService.createReport(
                auctionIdUUID, 
                me.id(), 
                reason, 
                evidence
            );
            
            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("message", "Auction reported successfully");
            response.put("reportId", report.getId().toString());
            
            logger.info("Auction {} reported by user {}", auctionId, me.id());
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
     * Get auction by ID
     */
    @GetMapping("/{auctionId}")
    public ResponseEntity<Auction> getAuction(@PathVariable String auctionId) {
        Auction auction = auctionService.getAuction(auctionId);
        return auction == null ? ResponseEntity.notFound().build() : ResponseEntity.ok(auction);
    }
}
