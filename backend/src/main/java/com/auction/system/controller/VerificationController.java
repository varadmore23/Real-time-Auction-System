package com.auction.system.controller;

import com.auction.system.model.User;
import com.auction.system.service.VerificationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/verify")
@CrossOrigin(origins = "*")
public class VerificationController {
    
    private static final Logger logger = LoggerFactory.getLogger(VerificationController.class);
    
    @Autowired
    private VerificationService verificationService;
    
    /**
     * Upload verification documents
     * POST /api/verify/upload-documents
     */
    @PostMapping("/upload-documents")
    public ResponseEntity<Map<String, Object>> uploadDocuments(
            @RequestParam("userId") String userIdStr,
            @RequestParam("idFront") MultipartFile idFront,
            @RequestParam(value = "idBack", required = false) MultipartFile idBack,
            @RequestParam("selfie") MultipartFile selfie) {
        
        try {
            UUID userId = UUID.fromString(userIdStr);
            
            User user = verificationService.uploadDocuments(userId, idFront, idBack, selfie);
            
            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("message", "Documents uploaded successfully. Verification pending.");
            response.put("verificationStatus", user.getVerificationStatus());
            
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            logger.error("Failed to upload documents", e);
            Map<String, Object> error = new HashMap<>();
            error.put("success", false);
            error.put("message", e.getMessage());
            return ResponseEntity.badRequest().body(error);
        }
    }
    
    /**
     * Get current user's verification status
     * GET /api/verify/status/:userId
     */
    @GetMapping("/status/{userId}")
    public ResponseEntity<Map<String, Object>> getVerificationStatus(@PathVariable String userId) {
        try {
            UUID userIdUUID = UUID.fromString(userId);
            // This will be handled by UserController or we can add it here
            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            logger.error("Failed to get verification status", e);
            Map<String, Object> error = new HashMap<>();
            error.put("success", false);
            error.put("message", e.getMessage());
            return ResponseEntity.badRequest().body(error);
        }
    }
}

