package com.auction.system.service;

import com.auction.system.dto.WalletResponse;
import com.auction.system.dto.WalletTransactionResponse;
import com.auction.system.model.*;
import com.auction.system.repository.WalletRepository;
import com.auction.system.repository.WalletTransactionRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.auction.system.exception.ApiException;
import com.auction.system.exception.InsufficientFundsException;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class WalletService {
    
    private static final Logger logger = LoggerFactory.getLogger(WalletService.class);
    
    @Autowired
    private WalletRepository walletRepository;
    
    @Autowired
    private WalletTransactionRepository transactionRepository;
    
    // Constants for fees
    private static final BigDecimal LISTING_FEE_LOW = new BigDecimal("25.00");
    private static final BigDecimal LISTING_FEE_HIGH = new BigDecimal("100.00");
    private static final BigDecimal PRICE_THRESHOLD = new BigDecimal("5000.00");
    private static final BigDecimal MIN_DEPOSIT = BigDecimal.ONE;
    private static final BigDecimal MAX_DEPOSIT = new BigDecimal("1000000.00");
    private static final BigDecimal PROCESSING_FEE_PERCENTAGE = new BigDecimal("0.025"); // 2.5%
    
    /**
     * Create a new wallet for a user
     */
    @Transactional
    public Wallet createWallet(UUID userId) {
        if (walletRepository.existsByUserId(userId)) {
            throw new RuntimeException("Wallet already exists for user");
        }
        
        Wallet wallet = new Wallet(userId);
        return walletRepository.save(wallet);
    }
    
    /**
     * Get wallet by user ID
     */
    public Wallet getWalletByUserId(UUID userId) {
        return walletRepository.findByUserId(userId)
                .orElseThrow(() -> new RuntimeException("Wallet not found for user"));
    }
    
    /**
     * Get or create wallet for user
     */
    @Transactional
    public Wallet getOrCreateWallet(UUID userId) {
        return walletRepository.findByUserId(userId)
                .orElseGet(() -> createWallet(userId));
    }
    
    /**
     * Load a wallet for a balance change. Holds the row until the transaction ends, so two
     * nodes can never overwrite each other's balance.
     */
    private Wallet lockWallet(UUID userId) {
        return walletRepository.findByUserIdForUpdate(userId).orElseGet(() -> {
            createWallet(userId);
            return walletRepository.findByUserIdForUpdate(userId).orElseThrow();
        });
    }
    
    /** Change a locked wallet's balance and write the matching ledger entry. */
    private WalletTransaction post(Wallet wallet, TransactionType type, BigDecimal change,
                                   String description, UUID referenceId) {
        BigDecimal before = wallet.getBalance();
        BigDecimal after = before.add(change);
        wallet.setBalance(after);
        walletRepository.save(wallet);
        
        WalletTransaction transaction = new WalletTransaction(
                wallet.getId(), type, change.abs(), before, after, description);
        transaction.setReferenceId(referenceId);
        return transactionRepository.save(transaction);
    }
    
    /**
     * Add funds to wallet (instant deposit)
     */
    @Transactional
    public WalletTransaction addFunds(UUID userId, BigDecimal amount) {
        if (amount == null || amount.compareTo(MIN_DEPOSIT) < 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Enter an amount of at least ₹1");
        }
        if (amount.compareTo(MAX_DEPOSIT) > 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You can add up to ₹10,00,000 at a time");
        }
        return post(lockWallet(userId), TransactionType.DEPOSIT,
                amount.setScale(2, RoundingMode.HALF_UP), "Wallet top-up", null);
    }
    
    /**
     * Balance the user can still promise, given what they have already committed elsewhere.
     * Call inside a transaction: the wallet stays locked, so parallel bids are checked in turn.
     */
    @Transactional
    public BigDecimal lockAvailableBalance(UUID userId, BigDecimal committed) {
        return lockWallet(userId).getBalance().subtract(committed);
    }
    
    public BigDecimal listingFeeFor(BigDecimal startingPrice) {
        return startingPrice.compareTo(PRICE_THRESHOLD) < 0 ? LISTING_FEE_LOW : LISTING_FEE_HIGH;
    }
    
    /**
     * Move the listing fee from the seller to the admin when an auction goes live
     */
    @Transactional
    public void deductListingFee(UUID sellerId, BigDecimal startingPrice, UUID auctionId, UUID adminUserId) {
        BigDecimal fee = listingFeeFor(startingPrice);
        Map<UUID, Wallet> wallets = lockInOrder(sellerId, adminUserId);
        
        Wallet seller = wallets.get(sellerId);
        if (seller.getBalance().compareTo(fee) < 0) {
            throw new InsufficientFundsException("The seller needs ₹" + fee + " for the listing fee but has ₹"
                    + seller.getBalance());
        }
        post(seller, TransactionType.LISTING_FEE, fee.negate(), "Listing fee", auctionId);
        post(wallets.get(adminUserId), TransactionType.LISTING_FEE_CREDIT, fee, "Listing fee received", auctionId);
        logger.info("Listing fee of {} moved from seller {} for auction {}", fee, sellerId, auctionId);
    }
    
    /**
     * Settle a finished auction: the winner pays, the platform keeps 2.5%, the seller gets the rest.
     *
     * @return false, with nothing changed, when the winner cannot cover the price
     */
    @Transactional
    public boolean settleAuction(UUID winnerId, UUID sellerId, BigDecimal amount, UUID auctionId, UUID adminUserId) {
        Map<UUID, Wallet> wallets = lockInOrder(winnerId, sellerId, adminUserId);
        Wallet winner = wallets.get(winnerId);
        if (winner.getBalance().compareTo(amount) < 0) {
            return false;
        }
        BigDecimal fee = amount.multiply(PROCESSING_FEE_PERCENTAGE).setScale(2, RoundingMode.HALF_UP);
        
        post(winner, TransactionType.AUCTION_PAYOUT, amount.negate(), "Payment for won auction", auctionId);
        if (fee.signum() > 0) {
            post(wallets.get(adminUserId), TransactionType.PROCESSING_FEE, fee,
                    "Processing fee (2.5%) from auction", auctionId);
        }
        post(wallets.get(sellerId), TransactionType.AUCTION_PAYOUT, amount.subtract(fee),
                "Payout from sold auction (after 2.5% fee)", auctionId);
        logger.info("Auction {} settled: {} paid, {} fee", auctionId, amount, fee);
        return true;
    }
    
    /** Always lock in the same order so two settlements cannot wait on each other forever. */
    private Map<UUID, Wallet> lockInOrder(UUID... userIds) {
        Map<UUID, Wallet> wallets = new HashMap<>();
        Arrays.stream(userIds).distinct().sorted().forEach(id -> wallets.put(id, lockWallet(id)));
        return wallets;
    }
    
    /**
     * Get user transaction history
     */
    public List<WalletTransactionResponse> getUserTransactions(UUID userId) {
        Wallet wallet = getOrCreateWallet(userId);
        List<WalletTransaction> transactions = transactionRepository.findByWalletIdOrderByCreatedAtDesc(wallet.getId());
        return transactions.stream().map(this::convertToResponse).collect(Collectors.toList());
    }
    
    /**
     * Get user transaction history (paginated)
     */
    public Page<WalletTransactionResponse> getUserTransactionsPaginated(UUID userId, Pageable pageable) {
        Wallet wallet = getOrCreateWallet(userId);
        Page<WalletTransaction> transactions = transactionRepository.findByWalletIdOrderByCreatedAtDesc(wallet.getId(), pageable);
        return transactions.map(this::convertToResponse);
    }
    
    /**
     * Get all transactions (admin)
     */
    public List<WalletTransactionResponse> getAllTransactions() {
        List<WalletTransaction> transactions = transactionRepository.findAllByOrderByCreatedAtDesc();
        return transactions.stream().map(this::convertToResponse).collect(Collectors.toList());
    }
    
    /**
     * Get all transactions paginated (admin)
     */
    public Page<WalletTransactionResponse> getAllTransactionsPaginated(Pageable pageable) {
        Page<WalletTransaction> transactions = transactionRepository.findAllByOrderByCreatedAtDesc(pageable);
        return transactions.map(this::convertToResponse);
    }
    
    /**
     * Get wallet balance
     */
    public WalletResponse getWalletBalance(UUID userId) {
        Wallet wallet = getOrCreateWallet(userId);
        return new WalletResponse(wallet.getId(), wallet.getUserId(), wallet.getBalance());
    }
    
    /**
     * Get all wallets (admin)
     */
    public List<WalletResponse> getAllWallets() {
        List<Wallet> wallets = walletRepository.findAll();
        return wallets.stream()
                .map(w -> new WalletResponse(w.getId(), w.getUserId(), w.getBalance()))
                .collect(Collectors.toList());
    }
    
    /**
     * Get transactions by user ID (admin)
     */
    public List<WalletTransactionResponse> getTransactionsByUserId(UUID userId) {
        Wallet wallet = getOrCreateWallet(userId);
        List<WalletTransaction> transactions = transactionRepository.findByWalletIdOrderByCreatedAtDesc(wallet.getId());
        return transactions.stream().map(this::convertToResponse).collect(Collectors.toList());
    }
    
    /**
     * Convert entity to response DTO
     */
    private WalletTransactionResponse convertToResponse(WalletTransaction transaction) {
        WalletTransactionResponse response = new WalletTransactionResponse();
        response.setId(transaction.getId());
        response.setTransactionType(transaction.getTransactionType());
        response.setAmount(transaction.getAmount());
        response.setBalanceBefore(transaction.getBalanceBefore());
        response.setBalanceAfter(transaction.getBalanceAfter());
        response.setTransactionStatus(transaction.getTransactionStatus());
        response.setDescription(transaction.getDescription());
        response.setReferenceId(transaction.getReferenceId());
        response.setCreatedAt(transaction.getCreatedAt());
        return response;
    }
}
