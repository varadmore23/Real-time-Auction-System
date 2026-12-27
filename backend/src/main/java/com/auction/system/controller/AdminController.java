package com.auction.system.controller;

import com.auction.system.rmi.CoordinatorService;
import com.auction.system.service.DistributedCoordinatorService;
import com.auction.system.service.LamportClockService;
import com.auction.system.service.AuctionService;
import com.auction.system.websocket.AuctionWebSocketHandler;
import com.auction.system.auth.AuthUser;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CompletableFuture;

/**
 * Admin controller for system monitoring and management
 */
@RestController
@RequestMapping("/api/admin")
@CrossOrigin(origins = "*")
public class AdminController {
    
    private static final Logger logger = LoggerFactory.getLogger(AdminController.class);
    
    @Autowired
    private DistributedCoordinatorService coordinatorService;
    
    @Autowired
    private LamportClockService lamportClockService;
    
    @Autowired
    private AuctionService auctionService;
    
    @Autowired
    private AuctionWebSocketHandler webSocketHandler;
    
    @Autowired
    private com.auction.system.realtime.RealtimeBroadcaster broadcaster;
    
    @Autowired
    private com.auction.system.service.UserManagementService userManagementService;
    
    @Autowired
    private com.auction.system.repository.FailedBidRepository failedBidRepository;
    
    @Autowired
    private com.auction.system.repository.BidAlertRepository bidAlertRepository;
    
    @Autowired
    private com.auction.system.repository.UserRepository userRepository;
    
    @Autowired
    private com.auction.system.repository.ServerHealthMetricRepository serverHealthMetricRepository;
    
    @Autowired
    private com.auction.system.service.VerificationService verificationService;
    
    @Autowired
    private com.auction.system.service.AuctionReportService auctionReportService;
    
    @Autowired
    private com.auction.system.service.UserMessageService userMessageService;
    
    @Autowired
    private com.auction.system.service.ImageAnalysisService imageAnalysisService;
    
    @Autowired
    private com.auction.system.service.WalletService walletService;
    
    /**
     * Get comprehensive system status
     */
    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> getSystemStatus() {
        try {
            Map<String, Object> status = new HashMap<>();
            
            // Local server info
            int localServerId = coordinatorService.getServerId();
            status.put("serverId", localServerId);
            status.put("isCoordinator", coordinatorService.isCoordinator());
            status.put("coordinatorId", coordinatorService.getCoordinatorId());
            status.put("logicalClock", lamportClockService.getCurrentTime());
            status.put("uptime", System.currentTimeMillis() - coordinatorService.getStartTime());
            
            // All servers status (including local)
            List<CoordinatorService.ServerStatus> allServers = new ArrayList<>();
            
            // Track which servers we've accounted for
            Set<Integer> accountedServers = new HashSet<>();
            
            // Add local server status
            CoordinatorService.ServerStatus localStatus = new CoordinatorService.ServerStatus(
                localServerId,
                coordinatorService.isCoordinator(),
                lamportClockService.getCurrentTime(),
                true, // local server is always healthy
                System.currentTimeMillis() - coordinatorService.getStartTime(),
                (Integer) webSocketHandler.getStatistics().getOrDefault("activeConnections", 0)
            );
            allServers.add(localStatus);
            accountedServers.add(localServerId);
            
            // Add peer servers status
            Map<Integer, CoordinatorService.ServerStatus> peerStatus = new HashMap<>();
            for (Map.Entry<Integer, CoordinatorService> entry : coordinatorService.getPeerServices().entrySet()) {
                try {
                    CoordinatorService.ServerStatus serverStatus = entry.getValue().getServerStatus();
                    allServers.add(serverStatus);
                    peerStatus.put(entry.getKey(), serverStatus);
                    accountedServers.add(entry.getKey());
                } catch (Exception e) {
                    logger.warn("Failed to get status from peer server {}", entry.getKey());
                    CoordinatorService.ServerStatus offlineStatus = createOfflineStatus(entry.getKey());
                    allServers.add(offlineStatus);
                    peerStatus.put(entry.getKey(), offlineStatus);
                    accountedServers.add(entry.getKey());
                }
            }
            
            // Add offline status for all known servers (1, 2, 3) that aren't accounted for
            for (int serverId = 1; serverId <= 3; serverId++) {
                if (!accountedServers.contains(serverId)) {
                    CoordinatorService.ServerStatus offlineStatus = createOfflineStatus(serverId);
                    allServers.add(offlineStatus);
                    peerStatus.put(serverId, offlineStatus);
                }
            }
            
            status.put("servers", allServers); // Add servers array for frontend
            status.put("peerServers", peerStatus); // Keep for backward compatibility
            
            // Auction statistics
            status.put("activeAuctions", auctionService.getActiveAuctions().size());
            status.put("totalBids", getTotalBidsCount());
            
            // WebSocket statistics
            status.put("webSocketStats", webSocketHandler.getStatistics());
            
            // Clock synchronization info
            status.put("clockSync", getClockSyncInfo());
            
            return ResponseEntity.ok(status);
            
        } catch (Exception e) {
            logger.error("Failed to get system status", e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Get total bids count
     */
    private int getTotalBidsCount() {
        try {
            return auctionService.getTotalBidsCount();
        } catch (Exception e) {
            logger.error("Failed to get total bids count", e);
            return 0;
        }
    }
    
    /**
     * Get clock synchronization info
     */
    private Map<String, Object> getClockSyncInfo() {
        Map<String, Object> clockSync = new HashMap<>();
        clockSync.put("localClock", lamportClockService.getCurrentTime());
        clockSync.put("localTime", System.currentTimeMillis());
        return clockSync;
    }
    
    /**
     * Create offline status for peer server
     */
    private CoordinatorService.ServerStatus createOfflineStatus(int serverId) {
        return new CoordinatorService.ServerStatus(
            serverId, false, 0, false, 0, 0
        );
    }
    
    /**
     * Get detailed clock synchronization information
     */
    @GetMapping("/clock-sync")
    public ResponseEntity<Map<String, Object>> getClockSyncStatus() {
        try {
            Map<String, Object> clockSync = new HashMap<>();
            
            // Local clock info
            clockSync.put("localClock", lamportClockService.getCurrentTime());
            clockSync.put("localTime", System.currentTimeMillis());
            
            // Peer clock values
            Map<Integer, Integer> peerClocks = lamportClockService.getPeerClocks();
            clockSync.put("peerClocks", peerClocks);
            
            // Calculate clock drift
            Map<Integer, Integer> clockDrifts = new HashMap<>();
            int localClock = lamportClockService.getCurrentTime();
            for (Map.Entry<Integer, Integer> entry : peerClocks.entrySet()) {
                clockDrifts.put(entry.getKey(), entry.getValue() - localClock);
            }
            clockSync.put("clockDrifts", clockDrifts);
            
            // Synchronization history
            clockSync.put("lastSyncTime", System.currentTimeMillis());
            clockSync.put("syncStatus", "SYNCHRONIZED");
            
            return ResponseEntity.ok(clockSync);
            
        } catch (Exception e) {
            logger.error("Failed to get clock sync status", e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Get replication lag metrics
     */
    @GetMapping("/replication-lag")
    public ResponseEntity<Map<String, Object>> getReplicationLag() {
        try {
            Map<String, Object> replicationLag = new HashMap<>();
            
            // Calculate replication lag for each peer
            Map<Integer, Long> peerLag = new HashMap<>();
            for (Map.Entry<Integer, CoordinatorService> entry : coordinatorService.getPeerServices().entrySet()) {
                try {
                    long startTime = System.currentTimeMillis();
                    entry.getValue().heartbeat(coordinatorService.getServerId());
                    long responseTime = System.currentTimeMillis() - startTime;
                    peerLag.put(entry.getKey(), responseTime);
                } catch (Exception e) {
                    peerLag.put(entry.getKey(), -1L); // Indicates unreachable
                }
            }
            
            replicationLag.put("peerLag", peerLag);
            replicationLag.put("averageLag", calculateAverageLag(peerLag));
            replicationLag.put("maxLag", calculateMaxLag(peerLag));
            replicationLag.put("timestamp", System.currentTimeMillis());
            
            return ResponseEntity.ok(replicationLag);
            
        } catch (Exception e) {
            logger.error("Failed to get replication lag", e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Get load distribution metrics
     */
    @GetMapping("/load-distribution")
    public ResponseEntity<Map<String, Object>> getLoadDistribution() {
        try {
            Map<String, Object> loadDistribution = new HashMap<>();
            
            // Get load metrics from all servers
            Map<Integer, Map<String, Object>> serverLoad = new HashMap<>();
            
            // Local server load
            serverLoad.put(coordinatorService.getServerId(), getLocalLoadMetrics());
            
            // Peer server load
            for (Map.Entry<Integer, CoordinatorService> entry : coordinatorService.getPeerServices().entrySet()) {
                try {
                    CoordinatorService.ServerStatus status = entry.getValue().getServerStatus();
                    Map<String, Object> peerLoad = new HashMap<>();
                    peerLoad.put("activeConnections", status.getActiveConnections());
                    peerLoad.put("uptime", status.getUptime());
                    peerLoad.put("isHealthy", status.isHealthy());
                    serverLoad.put(entry.getKey(), peerLoad);
                } catch (Exception e) {
                    serverLoad.put(entry.getKey(), createOfflineLoadMetrics(entry.getKey()));
                }
            }
            
            loadDistribution.put("serverLoad", serverLoad);
            loadDistribution.put("totalConnections", calculateTotalConnections(serverLoad));
            loadDistribution.put("loadBalanceScore", calculateLoadBalanceScore(serverLoad));
            loadDistribution.put("timestamp", System.currentTimeMillis());
            
            return ResponseEntity.ok(loadDistribution);
            
        } catch (Exception e) {
            logger.error("Failed to get load distribution", e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Trigger coordinator election
     */
    @PostMapping("/election/trigger")
    public ResponseEntity<Map<String, Object>> triggerElection() {
        try {
            Map<String, Object> result = new HashMap<>();
            
            if (coordinatorService.isCoordinator()) {
                // If current server is coordinator, initiate election
                coordinatorService.startBullyElection(coordinatorService.getServerId());
                result.put("message", "Bully election initiated");
            } else {
                // Send election request to coordinator
                coordinatorService.startBullyElection(coordinatorService.getServerId());
                result.put("message", "Election request sent");
            }
            
            result.put("timestamp", System.currentTimeMillis());
            result.put("initiator", coordinatorService.getServerId());
            
            return ResponseEntity.ok(result);
            
        } catch (Exception e) {
            logger.error("Failed to trigger election", e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Get election status
     */
    @GetMapping("/election/status")
    public ResponseEntity<Map<String, Object>> getElectionStatus() {
        try {
            Map<String, Object> electionStatus = new HashMap<>();
            electionStatus.put("currentCoordinator", coordinatorService.getCoordinatorId());
            electionStatus.put("isCoordinator", coordinatorService.isCoordinator());
            electionStatus.put("electionInProgress", coordinatorService.isElectionInProgress());
            electionStatus.put("serverId", coordinatorService.getServerId());
            electionStatus.put("timestamp", System.currentTimeMillis());
            
            return ResponseEntity.ok(electionStatus);
            
        } catch (Exception e) {
            logger.error("Failed to get election status", e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Admin endpoint to end an auction early
     */
    @PostMapping("/auctions/{auctionId}/end")
    public ResponseEntity<Map<String, Object>> endAuction(@PathVariable String auctionId) {
        try {
            logger.info("Admin request to end auction: {}", auctionId);
            
            // End the auction and declare winner
            com.auction.system.model.Auction endedAuction = auctionService.endAuctionEarly(auctionId);
            
            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("auctionId", auctionId);
            response.put("auction", endedAuction);
            response.put("message", "Auction ended successfully");
            response.put("winnerId", endedAuction.getWinnerId());
            response.put("winnerName", endedAuction.getWinnerName());
            response.put("timestamp", System.currentTimeMillis());
            
            return ResponseEntity.ok(response);
            
        } catch (Exception e) {
            logger.error("Failed to end auction: {}", auctionId, e);
            Map<String, Object> error = new HashMap<>();
            error.put("success", false);
            error.put("message", e.getMessage());
            return ResponseEntity.internalServerError().body(error);
        }
    }
    
    // Helper methods
    private Map<String, Object> createOfflineLoadMetrics(int serverId) {
        Map<String, Object> metrics = new HashMap<>();
        metrics.put("activeConnections", 0);
        metrics.put("uptime", 0);
        metrics.put("isHealthy", false);
        return metrics;
    }
    
    private Map<String, Object> getLocalLoadMetrics() {
        Map<String, Object> metrics = new HashMap<>();
        metrics.put("activeConnections", webSocketHandler.getStatistics().get("activeConnections"));
        metrics.put("uptime", System.currentTimeMillis() - coordinatorService.getStartTime());
        metrics.put("isHealthy", true);
        metrics.put("activeAuctions", auctionService.getActiveAuctions().size());
        return metrics;
    }
    
    private long calculateAverageLag(Map<Integer, Long> peerLag) {
        return peerLag.values().stream()
                .filter(lag -> lag >= 0)
                .mapToLong(Long::longValue)
                .sum() / Math.max(1, peerLag.size());
    }
    
    private long calculateMaxLag(Map<Integer, Long> peerLag) {
        return peerLag.values().stream()
                .filter(lag -> lag >= 0)
                .mapToLong(Long::longValue)
                .max()
                .orElse(0);
    }
    
    private int calculateTotalConnections(Map<Integer, Map<String, Object>> serverLoad) {
        return serverLoad.values().stream()
                .mapToInt(load -> (Integer) load.getOrDefault("activeConnections", 0))
                .sum();
    }
    
    private double calculateLoadBalanceScore(Map<Integer, Map<String, Object>> serverLoad) {
        // Simple load balance score based on connection distribution
        int totalConnections = calculateTotalConnections(serverLoad);
        if (totalConnections == 0) return 1.0;
        
        int serverCount = serverLoad.size();
        double expectedConnections = (double) totalConnections / serverCount;
        if (expectedConnections == 0) {
            return 1; // nothing connected, so nothing is out of balance
        }
        
        double variance = serverLoad.values().stream()
                .mapToDouble(load -> Math.pow((Integer) load.getOrDefault("activeConnections", 0) - expectedConnections, 2))
                .sum() / serverCount;
        
        // Convert variance to a score (0-1, where 1 is perfectly balanced)
        return Math.max(0, 1 - (variance / (expectedConnections * expectedConnections)));
    }
    
    /**
     * Get all users with optional status filter
     */
    @GetMapping("/users")
    public ResponseEntity<List<Map<String, Object>>> getUsers(
            @RequestParam(required = false) String status) {
        try {
            List<com.auction.system.model.User> users;
            if (status != null && !status.isEmpty()) {
                users = userRepository.findAll().stream()
                    .filter(u -> {
                        String userStatus = u.getStatus();
                        if (userStatus == null || userStatus.isEmpty()) {
                            userStatus = "ACTIVE"; // Default for users without status
                        }
                        return status.equalsIgnoreCase(userStatus);
                    })
                    .collect(java.util.stream.Collectors.toList());
            } else {
                users = userRepository.findAll();
            }
            
            List<Map<String, Object>> userList = users.stream().map(user -> {
                Map<String, Object> userMap = new HashMap<>();
                userMap.put("id", user.getId().toString());
                userMap.put("username", user.getUsername());
                userMap.put("email", user.getEmail());
                String userStatus = user.getStatus();
                if (userStatus == null || userStatus.isEmpty()) {
                    userStatus = "ACTIVE"; // Default status
                }
                userMap.put("status", userStatus);
                userMap.put("suspendedUntil", user.getSuspendedUntil());
                userMap.put("suspensionReason", user.getSuspensionReason());
                userMap.put("bannedAt", user.getBannedAt());
                userMap.put("createdAt", user.getCreatedAt());
                // Add verification fields
                userMap.put("isVerifiedSeller", user.getIsVerifiedSeller());
                userMap.put("verificationStatus", user.getVerificationStatus());
                return userMap;
            }).collect(java.util.stream.Collectors.toList());
            
            logger.info("Returning {} users (filtered by status: {})", userList.size(), status);
            return ResponseEntity.ok(userList);
        } catch (Exception e) {
            logger.error("Failed to get users", e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Suspend a user
     */
    @PostMapping("/users/{userId}/suspend")
    public ResponseEntity<Map<String, Object>> suspendUser(
            @PathVariable String userId,
            @RequestBody Map<String, Object> request) {
        try {
            int hours = request.containsKey("hours") ? 
                Integer.parseInt(request.get("hours").toString()) : 24;
            String reason = request.get("reason") != null ? 
                request.get("reason").toString() : "Administrative action";
            
            com.auction.system.model.User user = userManagementService.suspendUser(userId, hours, reason);
            
            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("user", user);
            response.put("message", "User suspended for " + hours + " hours");
            
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            logger.error("Failed to suspend user: {}", userId, e);
            Map<String, Object> error = new HashMap<>();
            error.put("success", false);
            error.put("message", e.getMessage());
            return ResponseEntity.badRequest().body(error);
        }
    }
    
    /**
     * Ban a user
     */
    @PostMapping("/users/{userId}/ban")
    public ResponseEntity<Map<String, Object>> banUser(
            @PathVariable String userId,
            @RequestBody Map<String, Object> request) {
        try {
            String reason = request.get("reason") != null ? 
                request.get("reason").toString() : "Administrative action";
            
            com.auction.system.model.User user = userManagementService.banUser(userId, reason);
            
            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("user", user);
            response.put("message", "User banned");
            
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            logger.error("Failed to ban user: {}", userId, e);
            Map<String, Object> error = new HashMap<>();
            error.put("success", false);
            error.put("message", e.getMessage());
            return ResponseEntity.badRequest().body(error);
        }
    }
    
    /**
     * Unban a user
     */
    @PostMapping("/users/{userId}/unban")
    public ResponseEntity<Map<String, Object>> unbanUser(@PathVariable String userId) {
        try {
            com.auction.system.model.User user = userManagementService.unbanUser(userId);
            
            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("user", user);
            response.put("message", "User unbanned");
            
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            logger.error("Failed to unban user: {}", userId, e);
            Map<String, Object> error = new HashMap<>();
            error.put("success", false);
            error.put("message", e.getMessage());
            return ResponseEntity.badRequest().body(error);
        }
    }
    
    /**
     * Get all verifications (pending, verified, rejected)
     */
    @GetMapping("/verifications")
    public ResponseEntity<List<Map<String, Object>>> getVerifications() {
        try {
            List<com.auction.system.model.User> verifications = verificationService.getAllVerifications();
            
            List<Map<String, Object>> verificationList = verifications.stream().map(user -> {
                Map<String, Object> verificationMap = new HashMap<>();
                verificationMap.put("userId", user.getId().toString());
                verificationMap.put("id", user.getId().toString()); // Keep for compatibility
                verificationMap.put("username", user.getUsername());
                verificationMap.put("email", user.getEmail());
                verificationMap.put("verificationStatus", user.getVerificationStatus());
                verificationMap.put("isVerifiedSeller", user.getIsVerifiedSeller());
                verificationMap.put("idFrontUrl", user.getIdFrontUrl());
                verificationMap.put("idBackUrl", user.getIdBackUrl());
                verificationMap.put("selfieWithIdUrl", user.getSelfieWithIdUrl());
                verificationMap.put("verificationNotes", user.getVerificationNotes());
                verificationMap.put("verifiedAt", user.getVerifiedAt());
                verificationMap.put("verifiedByAdminId", user.getVerifiedByAdminId());
                verificationMap.put("createdAt", user.getCreatedAt());
                return verificationMap;
            }).collect(java.util.stream.Collectors.toList());
            
            logger.info("Returning {} verifications", verificationList.size());
            return ResponseEntity.ok(verificationList);
        } catch (Exception e) {
            logger.error("Failed to get verifications", e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Verify or reject a user's documents
     * POST /api/admin/verify/:userId
     */
    @PostMapping("/verify/{userId}")
    public ResponseEntity<Map<String, Object>> verifyUser(
            AuthUser me,
            @PathVariable String userId,
            @RequestBody Map<String, Object> request) {
        try {
            String status = request.containsKey("status") ? 
                request.get("status").toString() : null;
            String notes = request.get("notes") != null ? 
                request.get("notes").toString() : "";
            
            if (status == null) {
                throw new RuntimeException("status is required");
            }
            
            java.util.UUID userIdUUID = java.util.UUID.fromString(userId);
            java.util.UUID adminIdUUID = me.id();
            
            com.auction.system.model.User user = verificationService.verifyUser(userIdUUID, adminIdUUID, status, notes);
            
            // Send WebSocket notification to user
            try {
                Map<String, Object> notification = new HashMap<>();
                if ("verified".equals(status)) {
                    notification.put("type", "VERIFICATION_APPROVED");
                    notification.put("message", "You are now a verified seller");
                } else {
                    notification.put("type", "VERIFICATION_REJECTED");
                    notification.put("message", "Verification rejected: " + notes + " — please re-upload documents.");
                }
                notification.put("userId", userId);
                broadcaster.toUser(userIdUUID, notification);
            } catch (Exception e) {
                logger.warn("Failed to send verification notification", e);
            }
            
            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("user", user);
            response.put("message", "Verification " + status + " successfully");
            
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            logger.error("Failed to verify user: {}", userId, e);
            Map<String, Object> error = new HashMap<>();
            error.put("success", false);
            error.put("message", e.getMessage());
            return ResponseEntity.badRequest().body(error);
        }
    }
    
    /**
     * Get all auction reports
     * GET /api/admin/reports
     */
    @GetMapping("/reports")
    public ResponseEntity<List<Map<String, Object>>> getReports(
            @RequestParam(required = false) String status) {
        try {
            List<com.auction.system.model.AuctionReport> reports;
            
            if (status != null && !status.isEmpty()) {
                reports = auctionReportService.getAllReports().stream()
                    .filter(r -> status.equalsIgnoreCase(r.getStatus()))
                    .collect(java.util.stream.Collectors.toList());
            } else {
                reports = auctionReportService.getAllReports();
            }
            
            List<Map<String, Object>> reportList = reports.stream().map(report -> {
                Map<String, Object> reportMap = new HashMap<>();
                reportMap.put("id", report.getId().toString());
                reportMap.put("auctionId", report.getAuctionId().toString());
                reportMap.put("reportedByUserId", report.getReportedByUserId().toString());
                reportMap.put("sellerId", report.getSellerId().toString());
                reportMap.put("reason", report.getReason());
                reportMap.put("evidenceUrl", report.getEvidenceUrl());
                reportMap.put("status", report.getStatus());
                reportMap.put("adminNotes", report.getAdminNotes());
                reportMap.put("reviewedByAdminId", report.getReviewedByAdminId() != null ? 
                    report.getReviewedByAdminId().toString() : null);
                reportMap.put("createdAt", report.getCreatedAt());
                reportMap.put("reviewedAt", report.getReviewedAt());
                
                // Get auction title
                try {
                    com.auction.system.model.Auction auction = auctionService.getAuction(
                        report.getAuctionId().toString());
                    reportMap.put("auctionTitle", auction != null ? auction.getTitle() : "Unknown");
                } catch (Exception e) {
                    reportMap.put("auctionTitle", "Unknown");
                }
                
                // Get reporter username
                try {
                    com.auction.system.model.User reporter = userRepository.findById(
                        report.getReportedByUserId()).orElse(null);
                    reportMap.put("reporterUsername", reporter != null ? reporter.getUsername() : "Unknown");
                } catch (Exception e) {
                    reportMap.put("reporterUsername", "Unknown");
                }
                
                // Get seller username
                try {
                    com.auction.system.model.User seller = userRepository.findById(
                        report.getSellerId()).orElse(null);
                    reportMap.put("sellerUsername", seller != null ? seller.getUsername() : "Unknown");
                } catch (Exception e) {
                    reportMap.put("sellerUsername", "Unknown");
                }
                
                return reportMap;
            }).collect(java.util.stream.Collectors.toList());
            
            logger.info("Returning {} reports", reportList.size());
            return ResponseEntity.ok(reportList);
        } catch (Exception e) {
            logger.error("Failed to get reports", e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Update report status (review/reject)
     * POST /api/admin/reports/{reportId}/review
     */
    @PostMapping("/reports/{reportId}/review")
    public ResponseEntity<Map<String, Object>> reviewReport(
            AuthUser me,
            @PathVariable String reportId,
            @RequestBody Map<String, Object> request) {
        try {
            String status = request.containsKey("status") ? 
                request.get("status").toString() : null;
            String adminNotes = request.get("adminNotes") != null ? 
                request.get("adminNotes").toString() : "";
            
            if (status == null) {
                throw new RuntimeException("status is required");
            }
            
            java.util.UUID reportIdUUID = java.util.UUID.fromString(reportId);
            java.util.UUID adminIdUUID = me.id();
            
            com.auction.system.model.AuctionReport report = auctionReportService.updateReportStatus(
                reportIdUUID, adminIdUUID, status, adminNotes);
            
            // If report is reviewed (accepted), flag the auction
            if ("reviewed".equals(status)) {
                try {
                    auctionService.modify(report.getAuctionId(), auction -> {
                        auction.setIsFlagged(true);
                        auction.setFlaggedReason(adminNotes);
                        auction.setFlaggedAt(java.time.LocalDateTime.now());
                        auction.setFlaggedByAdminId(adminIdUUID);
                    });
                } catch (Exception e) {
                    logger.error("Failed to flag auction after report review", e);
                }
            }
            
            // Send notification to user who reported
            try {
                Map<String, Object> notification = new HashMap<>();
                if ("reviewed".equals(status)) {
                    notification.put("type", "REPORT_ACCEPTED");
                    notification.put("message", "Your report has been reviewed and accepted. The auction has been flagged.");
                    notification.put("auctionId", report.getAuctionId().toString());
                } else {
                    notification.put("type", "REPORT_REJECTED");
                    notification.put("message", "Your report has been rejected: " + adminNotes);
                    notification.put("auctionId", report.getAuctionId().toString());
                }
                notification.put("reportId", reportId);
                notification.put("timestamp", System.currentTimeMillis());
                
                broadcaster.toUser(report.getReportedByUserId(), notification);
                logger.info("Notification sent to user {} about report review", report.getReportedByUserId());
            } catch (Exception e) {
                logger.warn("Failed to send notification to reporter", e);
            }
            
            // Create message entry in database for the user
            try {
                String messageType = "reviewed".equals(status) ? "REPORT_ACCEPTED" : "REPORT_REJECTED";
                String subject = "reviewed".equals(status) ? 
                    "Your Auction Report Has Been Reviewed" : 
                    "Your Auction Report Has Been Rejected";
                String content = "reviewed".equals(status) ? 
                    "Your report has been reviewed and accepted. The auction has been flagged." + 
                    (adminNotes != null && !adminNotes.isEmpty() ? "\n\nAdmin Notes: " + adminNotes : "") :
                    "Your report has been rejected.\n\nAdmin Notes: " + 
                    (adminNotes != null && !adminNotes.isEmpty() ? adminNotes : "No additional notes provided.");
                
                userMessageService.createMessage(
                    report.getReportedByUserId(),
                    adminIdUUID,
                    reportIdUUID,
                    report.getAuctionId(),
                    messageType,
                    subject,
                    content,
                    status.toUpperCase()
                );
                logger.info("Message created for user {} about report review", report.getReportedByUserId());
            } catch (Exception e) {
                logger.warn("Failed to create message for reporter", e);
            }
            
            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("message", "Report " + status + " successfully");
            response.put("report", report);
            
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            logger.error("Failed to review report: {}", reportId, e);
            Map<String, Object> error = new HashMap<>();
            error.put("success", false);
            error.put("message", e.getMessage());
            return ResponseEntity.badRequest().body(error);
        }
    }
    
    /**
     * Force delete a flagged auction
     * DELETE /api/admin/auctions/{auctionId}/force-delete
     */
    @DeleteMapping("/auctions/{auctionId}/force-delete")
    public Map<String, Object> forceDeleteAuction(@PathVariable String auctionId) {
        auctionService.forceDeleteAuction(auctionId);
        return Map.of("success", true, "message", "Flagged auction deleted successfully");
    }
    
    /**
     * Get failed bids
     */
    @GetMapping("/failed-bids")
    public ResponseEntity<List<com.auction.system.model.FailedBid>> getFailedBids(
            @RequestParam(required = false) String auctionId,
            @RequestParam(required = false) String bidderId) {
        try {
            List<com.auction.system.model.FailedBid> failedBids;
            
            if (auctionId != null) {
                failedBids = failedBidRepository.findByAuctionIdOrderByTimestampDesc(
                    java.util.UUID.fromString(auctionId));
            } else if (bidderId != null) {
                failedBids = failedBidRepository.findByBidderIdOrderByTimestampDesc(
                    java.util.UUID.fromString(bidderId));
            } else {
                failedBids = failedBidRepository.findAll();
            }
            
            return ResponseEntity.ok(failedBids);
        } catch (Exception e) {
            logger.error("Failed to get failed bids", e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Get bid alerts
     */
    @GetMapping("/bid-alerts")
    public ResponseEntity<List<Map<String, Object>>> getBidAlerts(
            @RequestParam(required = false) String severity,
            @RequestParam(required = false, defaultValue = "false") Boolean acknowledged) {
        try {
            List<com.auction.system.model.BidAlert> alerts = Boolean.TRUE.equals(acknowledged)
                ? bidAlertRepository.findAll()
                : bidAlertRepository.findByAcknowledgedFalseOrderByDetectedAtDesc();
            if (severity != null) {
                alerts = alerts.stream()
                    .filter(alert -> alert.getSeverity().name().equalsIgnoreCase(severity))
                    .collect(java.util.stream.Collectors.toList());
            }
            
            List<Map<String, Object>> alertList = alerts.stream().map(alert -> {
                Map<String, Object> alertMap = new HashMap<>();
                alertMap.put("id", alert.getId().toString());
                alertMap.put("auctionId", alert.getAuctionId() != null ? alert.getAuctionId().toString() : null);
                alertMap.put("bidderId", alert.getBidderId() != null ? alert.getBidderId().toString() : null);
                alertMap.put("alertType", alert.getAlertType());
                alertMap.put("severity", alert.getSeverity().toString());
                alertMap.put("message", alert.getMessage());
                alertMap.put("detectedAt", alert.getDetectedAt());
                alertMap.put("acknowledged", alert.getAcknowledged());
                return alertMap;
            }).collect(java.util.stream.Collectors.toList());
            
            return ResponseEntity.ok(alertList);
        } catch (Exception e) {
            logger.error("Failed to get bid alerts", e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Acknowledge a bid alert
     */
    @PostMapping("/bid-alerts/{alertId}/acknowledge")
    public ResponseEntity<Map<String, Object>> acknowledgeAlert(
            AuthUser me,
            @PathVariable String alertId) {
        try {
            com.auction.system.model.BidAlert alert = bidAlertRepository.findById(
                java.util.UUID.fromString(alertId)).orElse(null);
            
            if (alert == null) {
                Map<String, Object> error = new HashMap<>();
                error.put("success", false);
                error.put("message", "Alert not found");
                return ResponseEntity.notFound().build();
            }
            
            alert.setAcknowledged(true);
            alert.setAcknowledgedAt(java.time.LocalDateTime.now());
            alert.setAcknowledgedBy(me.id());
            bidAlertRepository.save(alert);
            
            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("message", "Alert acknowledged");
            
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            logger.error("Failed to acknowledge alert: {}", alertId, e);
            Map<String, Object> error = new HashMap<>();
            error.put("success", false);
            error.put("message", e.getMessage());
            return ResponseEntity.badRequest().body(error);
        }
    }
    
    /**
     * Confirm auction end (for expired auctions)
     */
    @PostMapping("/auctions/{auctionId}/confirm-end")
    public ResponseEntity<Map<String, Object>> confirmAuctionEnd(@PathVariable String auctionId) {
        try {
            logger.info("Confirming auction end: {}", auctionId);
            
            // End the auction and declare winner
            com.auction.system.model.Auction endedAuction = auctionService.endAuctionEarly(auctionId);
            
            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("auctionId", auctionId);
            response.put("auction", endedAuction);
            response.put("message", "Auction end confirmed and winner declared");
            response.put("winnerId", endedAuction.getWinnerId());
            response.put("winnerName", endedAuction.getWinnerName());
            
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            logger.error("Failed to confirm auction end: {}", auctionId, e);
            Map<String, Object> error = new HashMap<>();
            error.put("success", false);
            error.put("message", e.getMessage());
            return ResponseEntity.badRequest().body(error);
        }
    }
    
    /**
     * Latest bids across all auctions
     */
    @GetMapping("/recent-bids")
    public List<com.auction.system.dto.BidWithBidderName> getRecentBids() {
        return auctionService.getRecentBids();
    }
    
    /**
     * Get all image verifications
     * GET /api/admin/image-verifications
     */
    @GetMapping("/image-verifications")
    public ResponseEntity<List<Map<String, Object>>> getImageVerifications() {
        try {
            List<com.auction.system.model.Auction> auctions = imageAnalysisService.getAllImageVerifications();
            
            List<Map<String, Object>> result = new ArrayList<>();
            for (com.auction.system.model.Auction auction : auctions) {
                Map<String, Object> item = new HashMap<>();
                item.put("auctionId", auction.getId().toString());
                item.put("sellerId", auction.getSellerId().toString());
                item.put("imageUrl", auction.getImageUrl());
                item.put("title", auction.getTitle());
                item.put("fraudRiskScore", auction.getFraudRiskScore());
                item.put("isStockImage", auction.getIsStockImage());
                item.put("isDuplicate", auction.getIsDuplicate());
                item.put("imageValidationStatus", auction.getImageValidationStatus());
                item.put("validatedAt", auction.getValidatedAt());
                item.put("validatedByAdminId", auction.getValidatedByAdminId());
                item.put("imageValidationNotes", auction.getImageValidationNotes());
                
                // Parse reverse matches JSON
                try {
                    if (auction.getReverseMatches() != null && !auction.getReverseMatches().isEmpty()) {
                        com.fasterxml.jackson.databind.ObjectMapper mapper = new com.fasterxml.jackson.databind.ObjectMapper();
                        item.put("reverseMatches", mapper.readValue(auction.getReverseMatches(), List.class));
                    } else {
                        item.put("reverseMatches", new ArrayList<>());
                    }
                } catch (Exception e) {
                    logger.warn("Failed to parse reverse matches for auction {}", auction.getId(), e);
                    item.put("reverseMatches", new ArrayList<>());
                }
                
                // Get seller info
                try {
                    com.auction.system.model.User seller = userManagementService.getUserById(auction.getSellerId().toString());
                    if (seller != null) {
                        item.put("sellerUsername", seller.getUsername());
                        item.put("sellerEmail", seller.getEmail());
                    }
                } catch (Exception e) {
                    logger.warn("Failed to get seller info for auction {}", auction.getId(), e);
                }
                
                result.add(item);
            }
            
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            logger.error("Failed to get image verifications", e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Approve image verification
     * POST /api/admin/image-verifications/{auctionId}/approve
     */
    @PostMapping("/image-verifications/{auctionId}/approve")
    public ResponseEntity<Map<String, Object>> approveImageVerification(
            AuthUser me,
            @PathVariable java.util.UUID auctionId,
            @RequestBody(required = false) Map<String, String> request) {
        try {
            auctionService.approveListing(auctionId, me.id(), request == null ? null : request.get("notes"));
            return ResponseEntity.ok(Map.of(
                "success", true, "message", "Image verification approved", "auctionId", auctionId));
        } catch (com.auction.system.exception.InsufficientFundsException e) {
            return ResponseEntity.badRequest().body(Map.of(
                "success", false, "error", "INSUFFICIENT_FUNDS_FOR_LISTING_FEE", "message", e.getMessage()));
        }
    }
    
    /**
     * Reject image verification
     * POST /api/admin/image-verifications/{auctionId}/reject
     */
    @PostMapping("/image-verifications/{auctionId}/reject")
    public Map<String, Object> rejectImageVerification(
            AuthUser me,
            @PathVariable java.util.UUID auctionId,
            @RequestBody(required = false) Map<String, String> request) {
        String given = request == null ? null : request.get("notes");
        String notes = given == null || given.isBlank() ? "Image rejected by admin" : given.trim();
        
        com.auction.system.model.Auction auction = auctionService.modify(auctionId, a -> {
            if ("ENDED".equals(a.getStatus())) {
                throw new com.auction.system.exception.ApiException(
                    org.springframework.http.HttpStatus.CONFLICT, "This auction has already ended");
            }
            java.time.LocalDateTime now = java.time.LocalDateTime.now();
            a.setImageValidationStatus("rejected");
            a.setValidatedAt(now);
            a.setValidatedByAdminId(me.id());
            a.setImageValidationNotes(notes);
            a.setIsFlagged(true);
            a.setFlaggedReason("Image verification rejected: " + notes);
            a.setFlaggedAt(now);
            a.setFlaggedByAdminId(me.id());
            a.setStatus("INACTIVE");
        });
        
        imageAnalysisService.suspendSeller(auction.getSellerId(), 12);
        try {
            userMessageService.createMessage(auction.getSellerId(), me.id(), null, auctionId,
                "IMAGE_REJECTED", "Image rejected",
                "The image for \"" + auction.getTitle() + "\" was rejected: " + notes
                    + ". Your account is suspended for 12 hours.", "REJECTED");
            broadcaster.toUser(auction.getSellerId(), Map.of(
                "type", "IMAGE_REJECTED", "auctionId", auctionId.toString(),
                "message", "Your auction image was rejected: " + notes));
        } catch (Exception e) {
            logger.warn("Failed to notify seller about image rejection", e);
        }
        return Map.of("success", true, "message", "Image verification rejected", "auctionId", auctionId);
    }
    
    /**
     * Get all wallet transactions (Admin only)
     */
    @GetMapping("/wallet/transactions")
    public ResponseEntity<?> getAllWalletTransactions(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        try {
            org.springframework.data.domain.Pageable pageable = org.springframework.data.domain.PageRequest.of(page, size);
            org.springframework.data.domain.Page<com.auction.system.dto.WalletTransactionResponse> transactions = 
                walletService.getAllTransactionsPaginated(pageable);
            return ResponseEntity.ok(transactions);
        } catch (Exception e) {
            logger.error("Failed to get all wallet transactions", e);
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
    
    /**
     * Get all wallet transactions (non-paginated - Admin only)
     */
    @GetMapping("/wallet/transactions/all")
    public ResponseEntity<?> getAllWalletTransactionsNonPaginated() {
        try {
            List<com.auction.system.dto.WalletTransactionResponse> transactions = walletService.getAllTransactions();
            return ResponseEntity.ok(transactions);
        } catch (Exception e) {
            logger.error("Failed to get all wallet transactions", e);
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
    
    /**
     * Get all wallets (Admin only)
     */
    @GetMapping("/wallet/all")
    public ResponseEntity<?> getAllWallets() {
        try {
            List<com.auction.system.dto.WalletResponse> wallets = walletService.getAllWallets();
            return ResponseEntity.ok(wallets);
        } catch (Exception e) {
            logger.error("Failed to get all wallets", e);
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
    
    /**
     * Get transactions for specific user (Admin only)
     */
    @GetMapping("/wallet/user/{userId}/transactions")
    public ResponseEntity<?> getUserWalletTransactions(@PathVariable java.util.UUID userId) {
        try {
            List<com.auction.system.dto.WalletTransactionResponse> transactions = walletService.getTransactionsByUserId(userId);
            return ResponseEntity.ok(transactions);
        } catch (Exception e) {
            logger.error("Failed to get wallet transactions for user: {}", userId, e);
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
}
