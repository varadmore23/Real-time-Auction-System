package com.auction.system.controller;

import com.auction.system.service.ImageAnalysisService;
import com.auction.system.auth.AuthUser;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

@RestController
@RequestMapping("/api/image-analysis")
@CrossOrigin(origins = "*")
public class ImageAnalysisController {

    private static final Logger logger = LoggerFactory.getLogger(ImageAnalysisController.class);

    @Autowired
    private ImageAnalysisService imageAnalysisService;

    /**
     * Run image analysis on an auction
     * POST /api/image-analysis/run
     */
    @PostMapping("/run")
    public ResponseEntity<Map<String, Object>> runImageAnalysis(AuthUser me, @RequestBody Map<String, String> request) {
        me.requireAdmin();
        try {
            String auctionIdStr = request.get("auctionId");
            if (auctionIdStr == null) {
                Map<String, Object> error = new HashMap<>();
                error.put("success", false);
                error.put("message", "auctionId is required");
                return ResponseEntity.badRequest().body(error);
            }

            UUID auctionId = UUID.fromString(auctionIdStr);
            
            // Run analysis asynchronously
            CompletableFuture<Map<String, Object>> future = imageAnalysisService.analyzeAuctionImage(auctionId);
            
            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("message", "Image analysis started");
            response.put("auctionId", auctionIdStr);
            
            // Optionally wait for result (for testing)
            if (request.containsKey("wait") && "true".equals(request.get("wait"))) {
                Map<String, Object> result = future.get();
                response.put("result", result);
            }
            
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            logger.error("Failed to run image analysis", e);
            Map<String, Object> error = new HashMap<>();
            error.put("success", false);
            error.put("message", e.getMessage());
            return ResponseEntity.badRequest().body(error);
        }
    }
}


