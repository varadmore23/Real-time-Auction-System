package com.auction.system.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.util.UUID;

public class BidRequest {
    
    // Ignored: the bidder is the signed-in user. Still accepted from older clients.
    private String bidderId;
    
    @NotNull(message = "Amount is required")
    @DecimalMin(value = "0.01", message = "Amount must be greater than 0")
    @DecimalMax(value = "99999999.99", message = "Bid amount cannot exceed 99,999,999.99")
    private BigDecimal amount;
    
    public BidRequest() {}
    
    public BidRequest(String bidderId, BigDecimal amount) {
        this.bidderId = bidderId;
        this.amount = amount;
    }
    
    public String getBidderId() {
        return bidderId;
    }
    
    public void setBidderId(String bidderId) {
        this.bidderId = bidderId;
    }
    
    public BigDecimal getAmount() {
        return amount;
    }
    
    public void setAmount(BigDecimal amount) {
        this.amount = amount;
    }
}