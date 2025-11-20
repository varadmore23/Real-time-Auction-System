package com.auction.system.repository;

import com.auction.system.model.BidAlert;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Repository
public interface BidAlertRepository extends JpaRepository<BidAlert, UUID> {
    
    List<BidAlert> findByAcknowledgedFalseOrderByDetectedAtDesc();
    
    List<BidAlert> findBySeverityOrderByDetectedAtDesc(BidAlert.Severity severity);
    
    List<BidAlert> findByAuctionIdOrderByDetectedAtDesc(UUID auctionId);
    
    List<BidAlert> findByBidderIdOrderByDetectedAtDesc(UUID bidderId);
    
    @Query("SELECT COUNT(a) FROM BidAlert a WHERE a.acknowledged = false AND a.detectedAt >= ?1")
    long countUnacknowledgedSince(LocalDateTime timestamp);
}

