package com.auction.system.controller;

import com.auction.system.model.User;
import com.auction.system.service.UserService;
import com.auction.system.service.UserMessageService;
import com.auction.system.service.FirebaseAuthService;
import com.auction.system.dto.UserRegistrationRequest;
import com.auction.system.dto.UserLoginRequest;
import com.auction.system.dto.UserResponse;
import com.auction.system.dto.FirebaseRegistrationRequest;
import com.auction.system.dto.FirebaseLoginRequest;
import com.auction.system.dto.UsernameCheckRequest;
import com.google.firebase.auth.FirebaseAuthException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.HashMap;
import java.util.stream.Collectors;

/**
 * REST Controller for user operations
 */
@RestController
@RequestMapping("/api/users")
@CrossOrigin(origins = "*")
public class UserController {
    
    private static final Logger logger = LoggerFactory.getLogger(UserController.class);
    
    @Autowired
    private UserService userService;
    
    @Autowired
    private UserMessageService messageService;
    
    @Autowired
    private FirebaseAuthService firebaseAuthService;
    
    // ========== FIREBASE AUTHENTICATION ENDPOINTS ==========
    
    /**
     * Register a new user via Firebase
     * IMPORTANT: Password is NOT stored - Firebase handles authentication
     */
    @PostMapping("/firebase/register")
    public ResponseEntity<?> registerFirebaseUser(@Valid @RequestBody FirebaseRegistrationRequest request) {
        try {
            logger.info("Firebase registration attempt for username: {}", request.getUsername());
            
            User user = userService.registerFirebaseUser(
                request.getFirebaseUid(),
                request.getEmail(),
                request.getUsername()
            );
            
            UserResponse response = new UserResponse(user);
            logger.info("Firebase user registered successfully: {} (UID: {})", 
                       user.getUsername(), request.getFirebaseUid());
            return ResponseEntity.ok(response);
            
        } catch (RuntimeException e) {
            logger.error("Failed to register Firebase user: {}", request.getUsername(), e);
            return ResponseEntity.badRequest().body(Map.of(
                "error", "Registration failed",
                "message", e.getMessage()
            ));
        } catch (Exception e) {
            logger.error("Unexpected error during Firebase registration: {}", request.getUsername(), e);
            return ResponseEntity.status(500).body(Map.of(
                "error", "Registration failed",
                "message", "An unexpected error occurred. Please try again."
            ));
        }
    }
    
    /**
     * Login user via Firebase token
     * Auto-syncs Firebase users to Postgres if they don't exist
     */
    @PostMapping("/firebase/login")
    public ResponseEntity<?> loginFirebaseUser(@Valid @RequestBody FirebaseLoginRequest request) {
        try {
            // Verify Firebase token and get user info
            String firebaseUid = firebaseAuthService.getUidFromToken(request.getIdToken());
            String email = firebaseAuthService.getEmailFromToken(request.getIdToken());
            logger.info("Firebase login attempt for UID: {} (email: {})", firebaseUid, email);
            
            // Get user from database by Firebase UID
            User user = userService.getUserByFirebaseUid(firebaseUid);
            
            if (user == null) {
                // User exists in Firebase but not in Postgres - auto-sync
                logger.info("Auto-syncing Firebase user to Postgres: {} ({})", email, firebaseUid);
                
                // Check if user exists by email (legacy user or Google user)
                User existingUserByEmail = userService.getUserByEmail(email);
                if (existingUserByEmail != null) {
                    // Update existing user with Firebase UID
                    existingUserByEmail.setFirebaseUid(firebaseUid);
                    user = userService.updateUser(existingUserByEmail);
                    logger.info("Updated existing user with Firebase UID: {}", email);
                } else {
                    // New user - return 404 to trigger registration flow
                    logger.warn("Firebase login failed: User not found for UID: {}", firebaseUid);
                    return ResponseEntity.status(404).body(Map.of(
                        "error", "UserNotFound",
                        "message", "User account not found. Please register first.",
                        "email", email
                    ));
                }
            }
            
            UserResponse response = new UserResponse(user);
            logger.info("Firebase user logged in successfully: {} (ID: {})", user.getUsername(), user.getId());
            return ResponseEntity.ok(response);
            
        } catch (FirebaseAuthException e) {
            logger.error("Firebase token verification failed", e);
            return ResponseEntity.status(401).body(Map.of(
                "error", "Invalid token",
                "message", "Authentication failed. Please log in again."
            ));
        } catch (Exception e) {
            logger.error("Failed to login Firebase user", e);
            return ResponseEntity.status(500).body(Map.of(
                "error", "Login failed",
                "message", "An error occurred during login. Please try again."
            ));
        }
    }
    
    /**
     * Get email by username (for username-based Firebase login)
     */
    @PostMapping("/username/email")
    public ResponseEntity<?> getEmailByUsername(@RequestBody UsernameCheckRequest request) {
        try {
            String email = userService.getEmailByUsername(request.getUsername());
            
            if (email == null) {
                return ResponseEntity.status(404).body(Map.of(
                    "error", "User not found",
                    "message", "Username does not exist"
                ));
            }
            
            return ResponseEntity.ok(Map.of("email", email));
            
        } catch (Exception e) {
            logger.error("Failed to get email for username: {}", request.getUsername(), e);
            return ResponseEntity.status(500).body(Map.of(
                "error", "Lookup failed",
                "message", "Failed to retrieve email"
            ));
        }
    }
    
    /**
     * Check if username is available
     */
    @GetMapping("/check/username/{username}")
    public ResponseEntity<?> checkUsernameAvailability(@PathVariable String username) {
        try {
            boolean available = userService.isUsernameAvailable(username);
            return ResponseEntity.ok(Map.of("available", available));
        } catch (Exception e) {
            logger.error("Failed to check username availability: {}", username, e);
            return ResponseEntity.status(500).body(Map.of("available", false));
        }
    }
    
    /**
     * TEMPORARY: Sync admin user with Firebase UID
     * This endpoint allows updating existing admin user with Firebase UID
     */
    @PostMapping("/admin/sync-firebase")
    public ResponseEntity<?> syncAdminFirebase(@Valid @RequestBody FirebaseRegistrationRequest request) {
        try {
            logger.info("Admin Firebase sync attempt for: {}", request.getUsername());
            
            // Only allow for admin user
            if (!"admin".equals(request.getUsername()) || !"varadmore7337@gmail.com".equals(request.getEmail())) {
                return ResponseEntity.status(403).body(Map.of(
                    "error", "Forbidden",
                    "message", "This endpoint is only for admin user"
                ));
            }
            
            // Get existing admin user
            User adminUser = userService.getUserByEmail(request.getEmail());
            if (adminUser == null) {
                return ResponseEntity.status(404).body(Map.of(
                    "error", "User not found",
                    "message", "Admin user not found in database"
                ));
            }
            
            // Update Firebase UID
            adminUser.setFirebaseUid(request.getFirebaseUid());
            User updatedUser = userService.updateUser(adminUser);
            
            UserResponse response = new UserResponse(updatedUser);
            logger.info("Admin Firebase UID synced successfully: {}", request.getFirebaseUid());
            return ResponseEntity.ok(response);
            
        } catch (Exception e) {
            logger.error("Failed to sync admin Firebase UID", e);
            return ResponseEntity.status(500).body(Map.of(
                "error", "Sync failed",
                "message", "Failed to sync admin user: " + e.getMessage()
            ));
        }
    }
    
    /**
     * Check if email is available
     */
    @GetMapping("/check/email/{email}")
    public ResponseEntity<?> checkEmailAvailability(@PathVariable String email) {
        try {
            boolean available = userService.isEmailAvailable(email);
            return ResponseEntity.ok(Map.of("available", available));
        } catch (Exception e) {
            logger.error("Failed to check email availability: {}", email, e);
            return ResponseEntity.status(500).body(Map.of("available", false));
        }
    }
    
    // ========== EXISTING ENDPOINTS (LEGACY - kept for backward compatibility) ==========
    
    /**
     * Register a new user
     */
    @PostMapping("/register")
    public ResponseEntity<UserResponse> registerUser(@Valid @RequestBody UserRegistrationRequest request) {
        try {
            User user = userService.registerUser(
                request.getUsername(),
                request.getEmail(),
                request.getPassword()
            );
            
            UserResponse response = new UserResponse(user);
            logger.info("User registered successfully: {}", user.getUsername());
            return ResponseEntity.ok(response);
            
        } catch (Exception e) {
            logger.error("Failed to register user: {}", request.getUsername(), e);
            return ResponseEntity.badRequest().build();
        }
    }
    
    /**
     * Login user
     */
    @PostMapping("/login")
    public ResponseEntity<?> loginUser(@Valid @RequestBody UserLoginRequest request) {
        try {
            logger.info("Login attempt for username: {}", request.getUsername());
            User user = userService.loginUser(request.getUsername(), request.getPassword());
            
            if (user == null) {
                logger.warn("Login failed: Invalid credentials for username: {}", request.getUsername());
                return ResponseEntity.status(401).body(Map.of(
                    "error", "Invalid username or password",
                    "message", "The credentials you entered are incorrect"
                ));
            }
            
            UserResponse response = new UserResponse(user);
            logger.info("User logged in successfully: {} (ID: {})", user.getUsername(), user.getId());
            return ResponseEntity.ok(response);
            
        } catch (Exception e) {
            logger.error("Failed to login user: {}", request.getUsername(), e);
            return ResponseEntity.status(401).body(Map.of(
                "error", "Login failed",
                "message", "An error occurred during login. Please try again."
            ));
        }
    }
    
    /**
     * Get user by ID
     */
    @GetMapping("/{userId}")
    public ResponseEntity<UserResponse> getUser(@PathVariable String userId) {
        try {
            User user = userService.getUserById(userId);
            if (user == null) {
                return ResponseEntity.notFound().build();
            }
            
            UserResponse response = new UserResponse(user);
            return ResponseEntity.ok(response);
            
        } catch (Exception e) {
            logger.error("Failed to get user: {}", userId, e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Get user by username
     */
    @GetMapping("/username/{username}")
    public ResponseEntity<UserResponse> getUserByUsername(@PathVariable String username) {
        try {
            User user = userService.getUserByUsername(username);
            if (user == null) {
                return ResponseEntity.notFound().build();
            }
            
            UserResponse response = new UserResponse(user);
            return ResponseEntity.ok(response);
            
        } catch (Exception e) {
            logger.error("Failed to get user by username: {}", username, e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Get all users
     */
    @GetMapping
    public ResponseEntity<List<UserResponse>> getAllUsers() {
        try {
            List<User> users = userService.getAllUsers();
            List<UserResponse> responses = users.stream()
                .map(UserResponse::new)
                .collect(Collectors.toList());
            
            return ResponseEntity.ok(responses);
            
        } catch (Exception e) {
            logger.error("Failed to get all users", e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Update user profile
     */
    @PutMapping("/{userId}")
    public ResponseEntity<UserResponse> updateUser(@PathVariable String userId, 
                                                  @Valid @RequestBody UserRegistrationRequest request) {
        try {
            User user = userService.updateUser(userId, request.getUsername(), request.getEmail());
            if (user == null) {
                return ResponseEntity.notFound().build();
            }
            
            UserResponse response = new UserResponse(user);
            logger.info("User updated successfully: {}", user.getUsername());
            return ResponseEntity.ok(response);
            
        } catch (Exception e) {
            logger.error("Failed to update user: {}", userId, e);
            return ResponseEntity.badRequest().build();
        }
    }
    
    /**
     * Update user profile image
     */
    @PutMapping("/{userId}/profile-image")
    public ResponseEntity<UserResponse> updateProfileImage(@PathVariable String userId, 
                                                          @RequestBody Map<String, String> request) {
        try {
            String imageUrl = request.get("imageUrl");
            User user = userService.updateProfileImage(userId, imageUrl);
            if (user == null) {
                return ResponseEntity.notFound().build();
            }
            
            UserResponse response = new UserResponse(user);
            logger.info("Profile image updated for user: {}", user.getUsername());
            return ResponseEntity.ok(response);
            
        } catch (Exception e) {
            logger.error("Failed to update profile image: {}", userId, e);
            return ResponseEntity.badRequest().build();
        }
    }
    
    /**
     * Delete user
     */
    @DeleteMapping("/{userId}")
    public ResponseEntity<Void> deleteUser(@PathVariable String userId) {
        try {
            boolean deleted = userService.deleteUser(userId);
            if (!deleted) {
                return ResponseEntity.notFound().build();
            }
            
            logger.info("User deleted successfully: {}", userId);
            return ResponseEntity.ok().build();
            
        } catch (Exception e) {
            logger.error("Failed to delete user: {}", userId, e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Get user's auctions
     */
    @GetMapping("/{userId}/auctions")
    public ResponseEntity<List<Object>> getUserAuctions(@PathVariable String userId) {
        try {
            List<Object> auctions = userService.getUserAuctions(userId);
            return ResponseEntity.ok(auctions);
            
        } catch (Exception e) {
            logger.error("Failed to get user auctions: {}", userId, e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Get user's bids
     */
    @GetMapping("/{userId}/bids")
    public ResponseEntity<List<Object>> getUserBids(@PathVariable String userId) {
        try {
            List<Object> bids = userService.getUserBids(userId);
            return ResponseEntity.ok(bids);
            
        } catch (Exception e) {
            logger.error("Failed to get user bids: {}", userId, e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Get auctions won by user
     */
    @GetMapping("/{userId}/won-auctions")
    public ResponseEntity<List<Object>> getWonAuctions(@PathVariable String userId) {
        try {
            List<Object> wonAuctions = userService.getWonAuctions(userId);
            return ResponseEntity.ok(wonAuctions);
            
        } catch (Exception e) {
            logger.error("Failed to get won auctions: {}", userId, e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Get user messages
     * GET /api/users/{userId}/messages
     */
    @GetMapping("/{userId}/messages")
    public ResponseEntity<List<Map<String, Object>>> getUserMessages(@PathVariable String userId) {
        try {
            UUID userIdUUID = UUID.fromString(userId);
            List<com.auction.system.model.UserMessage> messages = messageService.getUserMessages(userIdUUID);
            
            List<Map<String, Object>> messageList = messages.stream().map(msg -> {
                Map<String, Object> msgMap = new HashMap<>();
                msgMap.put("id", msg.getId().toString());
                msgMap.put("userId", msg.getUserId().toString());
                msgMap.put("adminId", msg.getAdminId() != null ? msg.getAdminId().toString() : null);
                msgMap.put("reportId", msg.getReportId() != null ? msg.getReportId().toString() : null);
                msgMap.put("auctionId", msg.getAuctionId() != null ? msg.getAuctionId().toString() : null);
                msgMap.put("messageType", msg.getMessageType());
                msgMap.put("subject", msg.getSubject());
                msgMap.put("content", msg.getContent());
                msgMap.put("status", msg.getStatus());
                msgMap.put("read", msg.getRead());
                msgMap.put("readAt", msg.getReadAt());
                msgMap.put("createdAt", msg.getCreatedAt());
                return msgMap;
            }).collect(Collectors.toList());
            
            return ResponseEntity.ok(messageList);
        } catch (Exception e) {
            logger.error("Failed to get user messages: {}", userId, e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Mark message as read
     * PUT /api/users/{userId}/messages/{messageId}/read
     */
    @PutMapping("/{userId}/messages/{messageId}/read")
    public ResponseEntity<Map<String, Object>> markMessageAsRead(
            @PathVariable String userId,
            @PathVariable String messageId) {
        try {
            UUID messageIdUUID = UUID.fromString(messageId);
            com.auction.system.model.UserMessage message = messageService.markAsRead(messageIdUUID);
            
            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("message", "Message marked as read");
            response.put("messageId", message.getId().toString());
            
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            logger.error("Failed to mark message as read: {}", messageId, e);
            Map<String, Object> error = new HashMap<>();
            error.put("success", false);
            error.put("message", e.getMessage());
            return ResponseEntity.badRequest().body(error);
        }
    }
    
    /**
     * Get unread message count
     * GET /api/users/{userId}/messages/unread-count
     */
    @GetMapping("/{userId}/messages/unread-count")
    public ResponseEntity<Map<String, Object>> getUnreadCount(@PathVariable String userId) {
        try {
            UUID userIdUUID = UUID.fromString(userId);
            long count = messageService.getUnreadCount(userIdUUID);
            
            Map<String, Object> response = new HashMap<>();
            response.put("unreadCount", count);
            
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            logger.error("Failed to get unread count: {}", userId, e);
            return ResponseEntity.internalServerError().build();
        }
    }
}
