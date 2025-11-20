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

import java.math.BigDecimal;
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
     * Add funds to wallet (instant deposit)
     */
    @Transactional
    public WalletTransaction addFunds(UUID userId, BigDecimal amount) {
        if (amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new RuntimeException("Amount must be greater than zero");
        }
        
        Wallet wallet = getOrCreateWallet(userId);
        BigDecimal oldBalance = wallet.getBalance();
        BigDecimal newBalance = oldBalance.add(amount);
        
        wallet.setBalance(newBalance);
        walletRepository.save(wallet);
        
        WalletTransaction transaction = new WalletTransaction(
                wallet.getId(),
                TransactionType.DEPOSIT,
                amount,
                oldBalance,
                newBalance,
                "Wallet top-up"
        );
        
        return transactionRepository.save(transaction);
    }
    
    /**
     * Deduct listing fee when auction is created
     */
    @Transactional
    public void deductListingFee(UUID sellerId, BigDecimal startingPrice, UUID auctionId, UUID adminUserId) {
        logger.info("========== LISTING FEE DEDUCTION START ==========");
        logger.info("Seller ID: {}", sellerId);
        logger.info("Starting Price: ₹{}", startingPrice);
        logger.info("Auction ID: {}", auctionId);
        logger.info("Admin ID: {}", adminUserId);
        
        BigDecimal listingFee = startingPrice.compareTo(PRICE_THRESHOLD) < 0 
                ? LISTING_FEE_LOW 
                : LISTING_FEE_HIGH;
        
        logger.info("Calculated Listing Fee: ₹{}", listingFee);
        logger.info("Price Threshold: ₹{}", PRICE_THRESHOLD);
        
        Wallet sellerWallet = getOrCreateWallet(sellerId);
        logger.info("Seller Wallet ID: {}", sellerWallet.getId());
        logger.info("Seller Wallet Balance BEFORE: ₹{}", sellerWallet.getBalance());
        
        if (sellerWallet.getBalance().compareTo(listingFee) < 0) {
            logger.error("INSUFFICIENT BALANCE! Required: ₹{}, Available: ₹{}", listingFee, sellerWallet.getBalance());
            throw new RuntimeException("Insufficient balance for listing fee. Required: ₹" + listingFee);
        }
        
        // Deduct from seller
        BigDecimal oldSellerBalance = sellerWallet.getBalance();
        BigDecimal newSellerBalance = oldSellerBalance.subtract(listingFee);
        logger.info("SELLER: Old Balance = ₹{}, New Balance = ₹{}", oldSellerBalance, newSellerBalance);
        
        sellerWallet.setBalance(newSellerBalance);
        Wallet savedSellerWallet = walletRepository.save(sellerWallet);
        logger.info("✓ Seller wallet updated successfully. ID: {}, Balance: ₹{}", savedSellerWallet.getId(), savedSellerWallet.getBalance());
        
        WalletTransaction sellerTransaction = new WalletTransaction(
                sellerWallet.getId(),
                TransactionType.LISTING_FEE,
                listingFee,
                oldSellerBalance,
                newSellerBalance,
                "Listing fee charged for auction approval"
        );
        sellerTransaction.setReferenceId(auctionId);
        WalletTransaction savedSellerTx = transactionRepository.save(sellerTransaction);
        logger.info("✓ Seller transaction saved. ID: {}, Type: LISTING_FEE, Amount: ₹{}", savedSellerTx.getId(), listingFee);
        
        // Add to admin wallet
        Wallet adminWallet = getOrCreateWallet(adminUserId);
        logger.info("Admin Wallet ID: {}", adminWallet.getId());
        logger.info("Admin Wallet Balance BEFORE: ₹{}", adminWallet.getBalance());
        
        BigDecimal oldAdminBalance = adminWallet.getBalance();
        BigDecimal newAdminBalance = oldAdminBalance.add(listingFee);
        logger.info("ADMIN: Old Balance = ₹{}, New Balance = ₹{}", oldAdminBalance, newAdminBalance);
        
        adminWallet.setBalance(newAdminBalance);
        Wallet savedAdminWallet = walletRepository.save(adminWallet);
        logger.info("✓ Admin wallet updated successfully. ID: {}, Balance: ₹{}", savedAdminWallet.getId(), savedAdminWallet.getBalance());
        
        WalletTransaction adminTransaction = new WalletTransaction(
                adminWallet.getId(),
                TransactionType.LISTING_FEE_CREDIT,
                listingFee,
                oldAdminBalance,
                newAdminBalance,
                "Listing fee received from auction created by user " + sellerId
        );
        adminTransaction.setReferenceId(auctionId);
        WalletTransaction savedAdminTx = transactionRepository.save(adminTransaction);
        logger.info("✓ Admin transaction saved. ID: {}, Type: LISTING_FEE_CREDIT, Amount: ₹{}", savedAdminTx.getId(), listingFee);
        
        logger.info("✓✓✓ LISTING FEE DEDUCTION COMPLETE ✓✓✓");
        logger.info("Summary: ₹{} deducted from user {} and credited to admin {}", listingFee, sellerId, adminUserId);
        logger.info("========== LISTING FEE DEDUCTION END ==========");
    }
    
    /**
     * Process auction payment (2.5% to admin, rest to seller)
     */
    @Transactional
    public void processAuctionPayment(UUID winnerId, UUID sellerId, BigDecimal winningAmount, 
                                     UUID auctionId, UUID adminUserId) {
        BigDecimal processingFee = winningAmount.multiply(PROCESSING_FEE_PERCENTAGE);
        BigDecimal sellerPayout = winningAmount.subtract(processingFee);
        
        // Deduct from winner
        Wallet winnerWallet = getOrCreateWallet(winnerId);
        if (winnerWallet.getBalance().compareTo(winningAmount) < 0) {
            throw new RuntimeException("Insufficient balance to complete payment");
        }
        
        BigDecimal oldWinnerBalance = winnerWallet.getBalance();
        BigDecimal newWinnerBalance = oldWinnerBalance.subtract(winningAmount);
        winnerWallet.setBalance(newWinnerBalance);
        walletRepository.save(winnerWallet);
        
        WalletTransaction winnerTransaction = new WalletTransaction(
                winnerWallet.getId(),
                TransactionType.AUCTION_PAYOUT,
                winningAmount,
                oldWinnerBalance,
                newWinnerBalance,
                "Payment for won auction"
        );
        winnerTransaction.setReferenceId(auctionId);
        transactionRepository.save(winnerTransaction);
        
        // Add processing fee to admin
        Wallet adminWallet = getOrCreateWallet(adminUserId);
        BigDecimal oldAdminBalance = adminWallet.getBalance();
        BigDecimal newAdminBalance = oldAdminBalance.add(processingFee);
        adminWallet.setBalance(newAdminBalance);
        walletRepository.save(adminWallet);
        
        WalletTransaction adminTransaction = new WalletTransaction(
                adminWallet.getId(),
                TransactionType.PROCESSING_FEE,
                processingFee,
                oldAdminBalance,
                newAdminBalance,
                "Processing fee (2.5%) from auction"
        );
        adminTransaction.setReferenceId(auctionId);
        transactionRepository.save(adminTransaction);
        
        // Add payout to seller
        Wallet sellerWallet = getOrCreateWallet(sellerId);
        BigDecimal oldSellerBalance = sellerWallet.getBalance();
        BigDecimal newSellerBalance = oldSellerBalance.add(sellerPayout);
        sellerWallet.setBalance(newSellerBalance);
        walletRepository.save(sellerWallet);
        
        WalletTransaction sellerTransaction = new WalletTransaction(
                sellerWallet.getId(),
                TransactionType.AUCTION_PAYOUT,
                sellerPayout,
                oldSellerBalance,
                newSellerBalance,
                "Payout from sold auction (after 2.5% fee)"
        );
        sellerTransaction.setReferenceId(auctionId);
        transactionRepository.save(sellerTransaction);
        
        logger.info("Auction payment processed: ₹{} from winner, ₹{} fee to admin, ₹{} to seller", 
                    winningAmount, processingFee, sellerPayout);
    }
    
    /**
     * Get user transaction history
     */
    public List<WalletTransactionResponse> getUserTransactions(UUID userId) {
        Wallet wallet = getWalletByUserId(userId);
        List<WalletTransaction> transactions = transactionRepository.findByWalletIdOrderByCreatedAtDesc(wallet.getId());
        return transactions.stream().map(this::convertToResponse).collect(Collectors.toList());
    }
    
    /**
     * Get user transaction history (paginated)
     */
    public Page<WalletTransactionResponse> getUserTransactionsPaginated(UUID userId, Pageable pageable) {
        Wallet wallet = getWalletByUserId(userId);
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
        Wallet wallet = walletRepository.findByUserId(userId)
                .orElseThrow(() -> new RuntimeException("Wallet not found for user"));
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
