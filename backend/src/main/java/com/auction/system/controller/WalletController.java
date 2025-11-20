package com.auction.system.controller;

import com.auction.system.dto.AddFundsRequest;
import com.auction.system.dto.WalletResponse;
import com.auction.system.dto.WalletTransactionResponse;
import com.auction.system.service.WalletService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/wallet")
@CrossOrigin(origins = "*")
public class WalletController {
    
    @Autowired
    private WalletService walletService;
    
    /**
     * Get wallet balance for current user
     */
    @GetMapping("/balance/{userId}")
    public ResponseEntity<WalletResponse> getBalance(@PathVariable UUID userId) {
        try {
            WalletResponse wallet = walletService.getWalletBalance(userId);
            return ResponseEntity.ok(wallet);
        } catch (Exception e) {
            return ResponseEntity.badRequest().build();
        }
    }
    
    /**
     * Add funds to wallet
     */
    @PostMapping("/add-funds/{userId}")
    public ResponseEntity<?> addFunds(@PathVariable UUID userId, @RequestBody AddFundsRequest request) {
        try {
            walletService.addFunds(userId, request.getAmount());
            WalletResponse wallet = walletService.getWalletBalance(userId);
            return ResponseEntity.ok(wallet);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
    
    /**
     * Get user's transaction history
     */
    @GetMapping("/transactions/{userId}")
    public ResponseEntity<List<WalletTransactionResponse>> getTransactions(@PathVariable UUID userId) {
        try {
            List<WalletTransactionResponse> transactions = walletService.getUserTransactions(userId);
            return ResponseEntity.ok(transactions);
        } catch (Exception e) {
            return ResponseEntity.badRequest().build();
        }
    }
    
    /**
     * Get user's transaction history (paginated)
     */
    @GetMapping("/transactions/{userId}/paginated")
    public ResponseEntity<Page<WalletTransactionResponse>> getTransactionsPaginated(
            @PathVariable UUID userId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        try {
            Pageable pageable = PageRequest.of(page, size);
            Page<WalletTransactionResponse> transactions = walletService.getUserTransactionsPaginated(userId, pageable);
            return ResponseEntity.ok(transactions);
        } catch (Exception e) {
            return ResponseEntity.badRequest().build();
        }
    }
}
