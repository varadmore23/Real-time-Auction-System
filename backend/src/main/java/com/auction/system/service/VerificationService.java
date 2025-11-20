package com.auction.system.service;

import com.auction.system.model.User;
import com.auction.system.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class VerificationService {
    
    private static final Logger logger = LoggerFactory.getLogger(VerificationService.class);
    
    @Autowired
    private UserRepository userRepository;
    
    @Autowired
    private FileStorageService fileStorageService;
    
    private static final long MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
    private static final List<String> ALLOWED_EXTENSIONS = List.of("jpg", "jpeg", "png", "pdf");
    
    /**
     * Upload verification documents for a user
     */
    @Transactional
    public User uploadDocuments(UUID userId, MultipartFile idFront, MultipartFile idBack, MultipartFile selfie) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new RuntimeException("User not found"));
        
        // Check if user is already verified - cannot modify after verification
        if ("verified".equals(user.getVerificationStatus())) {
            throw new RuntimeException("Cannot modify documents after verification. Contact admin for changes.");
        }
        
        // Validate files
        validateFile(idFront, "ID Front");
        if (idBack != null && !idBack.isEmpty()) {
            validateFile(idBack, "ID Back");
        }
        validateFile(selfie, "Selfie");
        
        try {
            // Store files
            String idFrontFileName = fileStorageService.storeFile(idFront);
            String idFrontUrl = "/uploads/" + idFrontFileName;
            
            String idBackUrl = null;
            if (idBack != null && !idBack.isEmpty()) {
                String idBackFileName = fileStorageService.storeFile(idBack);
                idBackUrl = "/uploads/" + idBackFileName;
            }
            
            String selfieFileName = fileStorageService.storeFile(selfie);
            String selfieUrl = "/uploads/" + selfieFileName;
            
            // Update user
            user.setIdFrontUrl(idFrontUrl);
            user.setIdBackUrl(idBackUrl);
            user.setSelfieWithIdUrl(selfieUrl);
            user.setVerificationStatus("pending");
            user.setVerificationNotes(null); // Clear previous rejection notes
            
            User savedUser = userRepository.save(user);
            logger.info("Verification documents uploaded for user: {}", userId);
            
            return savedUser;
        } catch (Exception e) {
            logger.error("Failed to upload verification documents", e);
            throw new RuntimeException("Failed to upload documents: " + e.getMessage());
        }
    }
    
    /**
     * Get all pending verifications
     */
    public List<User> getPendingVerifications() {
        return userRepository.findAll().stream()
            .filter(user -> "pending".equals(user.getVerificationStatus()))
            .collect(Collectors.toList());
    }
    
    /**
     * Get all verifications (pending, verified, rejected)
     */
    public List<User> getAllVerifications() {
        return userRepository.findAll().stream()
            .filter(user -> user.getVerificationStatus() != null && 
                   !user.getVerificationStatus().isEmpty())
            .collect(Collectors.toList());
    }
    
    /**
     * Verify or reject a user's documents
     */
    @Transactional
    public User verifyUser(UUID userId, UUID adminId, String status, String notes) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new RuntimeException("User not found"));
        
        // Prevent admin from verifying themselves
        if (userId.equals(adminId)) {
            throw new RuntimeException("Admin cannot verify themselves");
        }
        
        // Check if admin exists
        User admin = userRepository.findById(adminId)
            .orElseThrow(() -> new RuntimeException("Admin not found"));
        
        // Check if admin is actually an admin
        if (!"ADMIN".equals(admin.getStatus()) && !admin.getUsername().equals("admin")) {
            // Try to check role from username or other method
            // For now, we'll allow if username is "admin"
            if (!admin.getUsername().equals("admin")) {
                throw new RuntimeException("Only admins can verify users");
            }
        }
        
        if ("verified".equals(status)) {
            user.setIsVerifiedSeller(true);
            user.setVerificationStatus("verified");
            user.setVerifiedAt(LocalDateTime.now());
            user.setVerifiedByAdminId(adminId);
            user.setVerificationNotes(notes);
            logger.info("User {} verified by admin {}", userId, adminId);
        } else if ("rejected".equals(status)) {
            user.setIsVerifiedSeller(false);
            user.setVerificationStatus("rejected");
            user.setVerifiedAt(null);
            user.setVerifiedByAdminId(adminId);
            user.setVerificationNotes(notes);
            logger.info("User {} verification rejected by admin {}: {}", userId, adminId, notes);
        } else {
            throw new RuntimeException("Invalid status. Must be 'verified' or 'rejected'");
        }
        
        return userRepository.save(user);
    }
    
    /**
     * Validate file
     */
    private void validateFile(MultipartFile file, String fileType) {
        if (file == null || file.isEmpty()) {
            throw new RuntimeException(fileType + " is required");
        }
        
        if (file.getSize() > MAX_FILE_SIZE) {
            throw new RuntimeException(fileType + " size exceeds 5MB limit");
        }
        
        String fileName = file.getOriginalFilename();
        if (fileName == null) {
            throw new RuntimeException(fileType + " filename is invalid");
        }
        
        String extension = fileName.substring(fileName.lastIndexOf('.') + 1).toLowerCase();
        if (!ALLOWED_EXTENSIONS.contains(extension)) {
            throw new RuntimeException(fileType + " must be JPG, PNG, or PDF");
        }
    }
}

