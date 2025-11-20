package com.auction.system.service;

import com.auction.system.model.User;
import com.auction.system.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class UserManagementService {
    
    private static final Logger logger = LoggerFactory.getLogger(UserManagementService.class);
    
    @Autowired
    private UserRepository userRepository;
    
    /**
     * Get user by ID
     */
    public User getUserById(String userId) {
        try {
            return userRepository.findById(UUID.fromString(userId)).orElse(null);
        } catch (Exception e) {
            logger.error("Failed to get user: {}", userId, e);
            return null;
        }
    }
    
    /**
     * Suspend a user for a specified duration
     */
    @Transactional
    public User suspendUser(String userId, int hours, String reason) {
        try {
            User user = userRepository.findById(UUID.fromString(userId)).orElse(null);
            if (user == null) {
                throw new RuntimeException("User not found: " + userId);
            }
            
            // Don't change status to ACTIVE - keep existing status
            // Suspension is tracked via suspendedUntil field
            user.setSuspendedUntil(LocalDateTime.now().plusHours(hours));
            user.setSuspensionReason(reason);
            user.setUpdatedAt(LocalDateTime.now());
            
            User savedUser = userRepository.save(user);
            logger.info("Suspended user {} for {} hours. Reason: {} (Status: {})", 
                       userId, hours, reason, savedUser.getStatus());
            return savedUser;
            
        } catch (Exception e) {
            logger.error("Failed to suspend user: {}", userId, e);
            throw new RuntimeException("Failed to suspend user: " + e.getMessage(), e);
        }
    }
    
    /**
     * Ban a user permanently
     */
    @Transactional
    public User banUser(String userId, String reason) {
        try {
            User user = userRepository.findById(UUID.fromString(userId)).orElse(null);
            if (user == null) {
                throw new RuntimeException("User not found: " + userId);
            }
            
            user.setStatus("BANNED");
            user.setBannedAt(LocalDateTime.now());
            user.setSuspensionReason(reason);
            user.setSuspendedUntil(null); // Clear suspension if any
            user.setUpdatedAt(LocalDateTime.now());
            
            User savedUser = userRepository.save(user);
            logger.info("Banned user {}. Reason: {}", userId, reason);
            return savedUser;
            
        } catch (Exception e) {
            logger.error("Failed to ban user: {}", userId, e);
            throw new RuntimeException("Failed to ban user", e);
        }
    }
    
    /**
     * Unban a user
     */
    @Transactional
    public User unbanUser(String userId) {
        try {
            User user = userRepository.findById(UUID.fromString(userId)).orElse(null);
            if (user == null) {
                throw new RuntimeException("User not found: " + userId);
            }
            
            user.setStatus("ACTIVE");
            user.setBannedAt(null);
            user.setSuspensionReason(null);
            user.setSuspendedUntil(null);
            user.setUpdatedAt(LocalDateTime.now());
            
            User savedUser = userRepository.save(user);
            logger.info("Unbanned user {}", userId);
            return savedUser;
            
        } catch (Exception e) {
            logger.error("Failed to unban user: {}", userId, e);
            throw new RuntimeException("Failed to unban user", e);
        }
    }
    
    /**
     * Reactivate a suspended user (remove suspension)
     */
    @Transactional
    public User reactivateUser(String userId) {
        try {
            User user = userRepository.findById(UUID.fromString(userId)).orElse(null);
            if (user == null) {
                throw new RuntimeException("User not found: " + userId);
            }
            
            user.setSuspendedUntil(null);
            user.setSuspensionReason(null);
            user.setUpdatedAt(LocalDateTime.now());
            
            User savedUser = userRepository.save(user);
            logger.info("Reactivated user {}", userId);
            return savedUser;
            
        } catch (Exception e) {
            logger.error("Failed to reactivate user: {}", userId, e);
            throw new RuntimeException("Failed to reactivate user", e);
        }
    }
    
    /**
     * Auto-reactivate expired suspensions (runs every hour)
     */
    @Scheduled(fixedRate = 3600000) // Every hour
    @Transactional
    public void autoReactivateExpiredSuspensions() {
        try {
            List<User> suspendedUsers = userRepository.findAll().stream()
                .filter(user -> user.getSuspendedUntil() != null 
                    && LocalDateTime.now().isAfter(user.getSuspendedUntil()))
                .toList();
            
            for (User user : suspendedUsers) {
                user.setSuspendedUntil(null);
                user.setSuspensionReason(null);
                user.setUpdatedAt(LocalDateTime.now());
                userRepository.save(user);
                logger.info("Auto-reactivated expired suspension for user {}", user.getId());
            }
            
            if (!suspendedUsers.isEmpty()) {
                logger.info("Auto-reactivated {} expired suspensions", suspendedUsers.size());
            }
            
        } catch (Exception e) {
            logger.error("Failed to auto-reactivate expired suspensions", e);
        }
    }
}

