package com.auction.system.repository;

import com.auction.system.model.Auction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface AuctionRepository extends JpaRepository<Auction, UUID> {
    
    List<Auction> findByStatusAndEndTimeAfterOrderByEndTimeAsc(String status, LocalDateTime endTime);
    
    List<Auction> findBySellerId(UUID sellerId);
    
    List<Auction> findByStatus(String status);
    
    @Query("SELECT a FROM Auction a WHERE a.status = 'ACTIVE' AND a.endTime > :now ORDER BY a.endTime ASC")
    List<Auction> findActiveAuctions(@Param("now") LocalDateTime now);
    
    @Query("SELECT a FROM Auction a WHERE a.endTime < :now AND a.status = 'ACTIVE'")
    List<Auction> findExpiredAuctions(@Param("now") LocalDateTime now);
    
    @Query("SELECT COUNT(a) FROM Auction a WHERE a.status = 'ACTIVE'")
    long countActiveAuctions();
    
    @Query("SELECT COUNT(a) FROM Auction a WHERE a.sellerId = :sellerId")
    long countBySellerId(@Param("sellerId") UUID sellerId);
    
    List<Auction> findByWinnerId(UUID winnerId);
    
    List<Auction> findByImageValidationStatus(String imageValidationStatus);
    
    /** Reads the auction and blocks other writers until the transaction ends, on every node. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT a FROM Auction a WHERE a.id = :id")
    Optional<Auction> findByIdForUpdate(@Param("id") UUID id);
    
    @Query("SELECT a.id FROM Auction a WHERE a.status = 'ACTIVE' AND a.endTime <= :now")
    List<UUID> findExpiredAuctionIds(@Param("now") LocalDateTime now);
    
    /** Money the bidder has already promised on other live auctions they are leading. */
    @Query("SELECT COALESCE(SUM(a.currentPrice), 0) FROM Auction a "
            + "WHERE a.status = 'ACTIVE' AND a.id <> :excludedAuctionId AND EXISTS ("
            + "SELECT 1 FROM Bid b WHERE b.auctionId = a.id AND b.bidderId = :bidderId AND b.amount = a.currentPrice)")
    BigDecimal sumLeadingBids(@Param("bidderId") UUID bidderId, @Param("excludedAuctionId") UUID excludedAuctionId);
}
