package com.auction.system.controller;

import com.auction.system.auth.AuthUser;
import com.auction.system.auth.OptionalAuth;
import com.auction.system.auth.TokenVerifier;
import com.auction.system.auth.VerifiedIdentity;
import com.auction.system.dto.FirebaseLoginRequest;
import com.auction.system.dto.FirebaseRegistrationRequest;
import com.auction.system.dto.ProfileUpdateRequest;
import com.auction.system.dto.UserResponse;
import com.auction.system.dto.UsernameCheckRequest;
import com.auction.system.exception.ApiException;
import com.auction.system.model.Auction;
import com.auction.system.model.User;
import com.auction.system.model.UserMessage;
import com.auction.system.service.UserMessageService;
import com.auction.system.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * REST Controller for user operations
 */
@RestController
@RequestMapping("/api/users")
@CrossOrigin(origins = "*")
public class UserController {

    private final UserService userService;
    private final UserMessageService messageService;
    private final TokenVerifier tokenVerifier;

    public UserController(UserService userService, UserMessageService messageService, TokenVerifier tokenVerifier) {
        this.userService = userService;
        this.messageService = messageService;
        this.tokenVerifier = tokenVerifier;
    }

    // ========== SIGNING IN ==========

    /** Create the account for someone who just signed up with Firebase. */
    @PostMapping("/firebase/register")
    public UserResponse register(@Valid @RequestBody FirebaseRegistrationRequest request) {
        return new UserResponse(userService.registerFirebaseUser(
                identify(request.idToken()), request.username(), request.autoRename()));
    }

    /** Sign in. Answers 404 when the person has no account yet and should register first. */
    @PostMapping("/firebase/login")
    public ResponseEntity<?> login(@Valid @RequestBody FirebaseLoginRequest request) {
        VerifiedIdentity identity = identify(request.getIdToken());
        if (!identity.emailVerified()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Verify your email address before signing in");
        }
        User user = userService.signIn(identity);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of(
                    "error", "UserNotFound",
                    "message", "No account yet. Please register first."));
        }
        return ResponseEntity.ok(new UserResponse(user));
    }

    private VerifiedIdentity identify(String idToken) {
        try {
            return tokenVerifier.verify(idToken);
        } catch (TokenVerifier.InvalidTokenException e) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Your sign-in has expired. Please sign in again.");
        }
    }

    /** Lets people sign in with a username: Firebase itself only knows e-mail addresses. */
    @PostMapping("/username/email")
    public ResponseEntity<?> getEmailByUsername(@RequestBody UsernameCheckRequest request) {
        User user = userService.getUserByUsername(request.getUsername());
        return user == null
                ? ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", "Username does not exist"))
                : ResponseEntity.ok(Map.of("email", user.getEmail()));
    }

    @GetMapping("/check/username/{username}")
    public Map<String, Object> checkUsername(@PathVariable String username) {
        return Map.of("available", userService.isUsernameAvailable(username));
    }

    @GetMapping("/check/email/{email}")
    public Map<String, Object> checkEmail(@PathVariable String email) {
        return Map.of("available", userService.getUserByEmail(email) == null);
    }

    // ========== PROFILES ==========

    @GetMapping
    public List<UserResponse> getAllUsers(AuthUser me) {
        me.requireAdmin();
        return userService.getAllUsers().stream().map(UserResponse::new).toList();
    }

    /** Everything for your own profile (or an admin); only the public part for anyone else. */
    @GetMapping("/{userId}")
    public ResponseEntity<UserResponse> getUser(@OptionalAuth AuthUser me, @PathVariable String userId) {
        return profile(me, userService.getUserById(userId));
    }

    @GetMapping("/username/{username}")
    public ResponseEntity<UserResponse> getUserByUsername(@OptionalAuth AuthUser me, @PathVariable String username) {
        return profile(me, userService.getUserByUsername(username));
    }

    private ResponseEntity<UserResponse> profile(AuthUser me, User user) {
        if (user == null) {
            return ResponseEntity.notFound().build();
        }
        boolean full = me != null && me.canSee(user.getId().toString());
        return ResponseEntity.ok(full ? new UserResponse(user) : UserResponse.publicView(user));
    }

    @PutMapping("/{userId}")
    public UserResponse updateUser(AuthUser me, @PathVariable String userId,
                                   @Valid @RequestBody ProfileUpdateRequest request) {
        me.requireSelfOrAdmin(userId);
        return new UserResponse(userService.updateUsername(userId, request.username()));
    }

    @PutMapping("/{userId}/profile-image")
    public UserResponse updateProfileImage(AuthUser me, @PathVariable String userId,
                                           @RequestBody Map<String, String> request) {
        me.requireSelfOrAdmin(userId);
        return new UserResponse(userService.updateProfileImage(userId, request.get("imageUrl")));
    }

    @DeleteMapping("/{userId}")
    public ResponseEntity<Void> deleteUser(AuthUser me, @PathVariable String userId) {
        me.requireAdmin();
        return userService.deleteUser(userId) ? ResponseEntity.ok().build() : ResponseEntity.notFound().build();
    }

    // ========== ACTIVITY ==========

    @GetMapping("/{userId}/auctions")
    public List<Auction> getUserAuctions(@PathVariable String userId) {
        return userService.getUserAuctions(userId);
    }

    @GetMapping("/{userId}/bids")
    public List<Map<String, Object>> getUserBids(AuthUser me, @PathVariable String userId) {
        me.requireSelfOrAdmin(userId);
        return userService.getUserBids(userId);
    }

    @GetMapping("/{userId}/won-auctions")
    public List<Auction> getWonAuctions(AuthUser me, @PathVariable String userId) {
        me.requireSelfOrAdmin(userId);
        return userService.getWonAuctions(userId);
    }

    // ========== MESSAGES ==========

    @GetMapping("/{userId}/messages")
    public List<UserMessage> getUserMessages(AuthUser me, @PathVariable String userId) {
        me.requireSelfOrAdmin(userId);
        return messageService.getUserMessages(UUID.fromString(userId));
    }

    @PutMapping("/{userId}/messages/{messageId}/read")
    public Map<String, Object> markMessageAsRead(AuthUser me, @PathVariable String userId, @PathVariable UUID messageId) {
        me.requireSelfOrAdmin(userId);
        messageService.markAsRead(messageId, UUID.fromString(userId));
        return Map.of("success", true, "message", "Message marked as read", "messageId", messageId);
    }

    @GetMapping("/{userId}/messages/unread-count")
    public Map<String, Object> getUnreadCount(AuthUser me, @PathVariable String userId) {
        me.requireSelfOrAdmin(userId);
        return Map.of("unreadCount", messageService.getUnreadCount(UUID.fromString(userId)));
    }
}
