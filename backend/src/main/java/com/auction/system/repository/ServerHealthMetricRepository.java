package com.auction.system.repository;

import com.auction.system.model.ServerHealthMetric;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Repository
public interface ServerHealthMetricRepository extends JpaRepository<ServerHealthMetric, UUID> {
    
    List<ServerHealthMetric> findByServerIdOrderByTimestampDesc(Integer serverId);
    
    @Query("SELECT m FROM ServerHealthMetric m WHERE m.serverId = ?1 AND m.timestamp >= ?2 ORDER BY m.timestamp DESC")
    List<ServerHealthMetric> findByServerIdAndTimestampAfter(Integer serverId, LocalDateTime timestamp);
    
    @Query("SELECT m FROM ServerHealthMetric m WHERE m.timestamp >= ?1 ORDER BY m.timestamp DESC")
    List<ServerHealthMetric> findRecentMetrics(LocalDateTime timestamp);
}

