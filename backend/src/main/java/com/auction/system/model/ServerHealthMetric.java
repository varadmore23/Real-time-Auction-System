package com.auction.system.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "server_health_metrics")
public class ServerHealthMetric {
    
    @Id
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;
    
    @Column(name = "server_id", nullable = false)
    private Integer serverId;
    
    @Column(name = "cpu_usage", precision = 5, scale = 2)
    private BigDecimal cpuUsage;
    
    @Column(name = "memory_usage", precision = 5, scale = 2)
    private BigDecimal memoryUsage;
    
    @Column(name = "network_latency", precision = 10, scale = 2)
    private BigDecimal networkLatency;
    
    @Column(name = "active_connections")
    private Integer activeConnections;
    
    @Column(name = "timestamp", nullable = false)
    private LocalDateTime timestamp;
    
    @PrePersist
    protected void onCreate() {
        if (id == null) {
            id = UUID.randomUUID();
        }
        if (timestamp == null) {
            timestamp = LocalDateTime.now();
        }
    }
    
    // Getters and Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    
    public Integer getServerId() { return serverId; }
    public void setServerId(Integer serverId) { this.serverId = serverId; }
    
    public BigDecimal getCpuUsage() { return cpuUsage; }
    public void setCpuUsage(BigDecimal cpuUsage) { this.cpuUsage = cpuUsage; }
    
    public BigDecimal getMemoryUsage() { return memoryUsage; }
    public void setMemoryUsage(BigDecimal memoryUsage) { this.memoryUsage = memoryUsage; }
    
    public BigDecimal getNetworkLatency() { return networkLatency; }
    public void setNetworkLatency(BigDecimal networkLatency) { this.networkLatency = networkLatency; }
    
    public Integer getActiveConnections() { return activeConnections; }
    public void setActiveConnections(Integer activeConnections) { this.activeConnections = activeConnections; }
    
    public LocalDateTime getTimestamp() { return timestamp; }
    public void setTimestamp(LocalDateTime timestamp) { this.timestamp = timestamp; }
}

