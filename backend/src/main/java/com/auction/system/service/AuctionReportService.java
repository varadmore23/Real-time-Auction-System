package com.auction.system.service;

import com.auction.system.model.AuctionReport;
import com.auction.system.model.Auction;
import com.auction.system.model.User;
import com.auction.system.repository.AuctionReportRepository;
import com.auction.system.repository.AuctionRepository;
import com.auction.system.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class AuctionReportService {
    
    private static final Logger logger = LoggerFactory.getLogger(AuctionReportService.class);
    
    @Autowired
    private AuctionReportRepository reportRepository;
    
    @Autowired
    private AuctionRepository auctionRepository;
    
    @Autowired
    private UserRepository userRepository;
    
    @Autowired
    private FileStorageService fileStorageService;
    
    /**
     * Create a new auction report
     */
    @Transactional
    public AuctionReport createReport(UUID auctionId, UUID reportedByUserId, String reason, MultipartFile evidence) {
        // Verify auction exists
        Auction auction = auctionRepository.findById(auctionId)
            .orElseThrow(() -> new RuntimeException("Auction not found"));
        
        // Verify reporter exists
        User reporter = userRepository.findById(reportedByUserId)
            .orElseThrow(() -> new RuntimeException("User not found"));
        
        // Prevent seller from reporting their own auction
        if (auction.getSellerId().equals(reportedByUserId)) {
            throw new RuntimeException("You cannot report your own auction");
        }
        
        // Check if user already reported this auction
        List<AuctionReport> existingReports = reportRepository.findByAuctionId(auctionId);
        boolean alreadyReported = existingReports.stream()
            .anyMatch(r -> r.getReportedByUserId().equals(reportedByUserId) && "pending".equals(r.getStatus()));
        
        if (alreadyReported) {
            throw new RuntimeException("You have already reported this auction");
        }
        
        // Store evidence file if provided
        String evidenceUrl = null;
        if (evidence != null && !evidence.isEmpty()) {
            try {
                String fileName = fileStorageService.storeFile(evidence);
                evidenceUrl = "/uploads/" + fileName;
            } catch (Exception e) {
                logger.warn("Failed to store evidence file", e);
            }
        }
        
        // Create report
        AuctionReport report = new AuctionReport(auctionId, reportedByUserId, auction.getSellerId(), reason);
        report.setEvidenceUrl(evidenceUrl);
        
        AuctionReport savedReport = reportRepository.save(report);
        logger.info("Auction report created: {} for auction: {} by user: {}", 
            savedReport.getId(), auctionId, reportedByUserId);
        
        return savedReport;
    }
    
    /**
     * Get all pending reports
     */
    public List<AuctionReport> getPendingReports() {
        return reportRepository.findPendingReports();
    }
    
    /**
     * Get all reports
     */
    public List<AuctionReport> getAllReports() {
        return reportRepository.findAll();
    }
    
    /**
     * Update report status (review/reject)
     */
    @Transactional
    public AuctionReport updateReportStatus(UUID reportId, UUID adminId, String status, String adminNotes) {
        AuctionReport report = reportRepository.findById(reportId)
            .orElseThrow(() -> new RuntimeException("Report not found"));
        
        if (!"pending".equals(report.getStatus())) {
            throw new RuntimeException("Report has already been reviewed");
        }
        
        if (!"reviewed".equals(status) && !"rejected".equals(status)) {
            throw new RuntimeException("Invalid status. Must be 'reviewed' or 'rejected'");
        }
        
        report.setStatus(status);
        report.setAdminNotes(adminNotes);
        report.setReviewedByAdminId(adminId);
        report.setReviewedAt(LocalDateTime.now());
        
        return reportRepository.save(report);
    }
    
    /**
     * Get count of pending reports
     */
    public long getPendingReportCount() {
        return reportRepository.countPendingReports();
    }
}

