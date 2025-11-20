package com.auction.system.repository;

import com.auction.system.model.AuctionReport;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface AuctionReportRepository extends JpaRepository<AuctionReport, UUID> {
    
    List<AuctionReport> findByStatus(String status);
    
    List<AuctionReport> findByAuctionId(UUID auctionId);
    
    List<AuctionReport> findByReportedByUserId(UUID reportedByUserId);
    
    List<AuctionReport> findBySellerId(UUID sellerId);
    
    @Query("SELECT ar FROM AuctionReport ar WHERE ar.status = 'pending' ORDER BY ar.createdAt DESC")
    List<AuctionReport> findPendingReports();
    
    @Query("SELECT COUNT(ar) FROM AuctionReport ar WHERE ar.status = 'pending'")
    long countPendingReports();
}

