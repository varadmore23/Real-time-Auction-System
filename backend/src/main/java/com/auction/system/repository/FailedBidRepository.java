package com.auction.system.repository;

import com.auction.system.model.FailedBid;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Repository
public interface FailedBidRepository extends JpaRepository<FailedBid, UUID> {
    
    List<FailedBid> findByAuctionIdOrderByTimestampDesc(UUID auctionId);
    
    List<FailedBid> findByBidderIdOrderByTimestampDesc(UUID bidderId);
    
    List<FailedBid> findByTimestampAfterOrderByTimestampDesc(LocalDateTime timestamp);
    
    @Query("SELECT COUNT(f) FROM FailedBid f WHERE f.timestamp >= ?1")
    long countSince(LocalDateTime timestamp);
}

