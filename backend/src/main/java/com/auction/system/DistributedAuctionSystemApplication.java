package com.auction.system;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

import java.util.TimeZone;

@SpringBootApplication
@EnableAsync
@EnableScheduling
public class DistributedAuctionSystemApplication {

    public static void main(String[] args) {
        // Auction deadlines are stored without an offset, so every node must agree on one zone.
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
        SpringApplication.run(DistributedAuctionSystemApplication.class, args);
    }
}