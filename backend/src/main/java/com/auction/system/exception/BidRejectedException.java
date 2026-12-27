package com.auction.system.exception;

/** A bid that broke a rule. The type is stored with the failed bid for admins. */
public class BidRejectedException extends RuntimeException {

    private final String type;

    public BidRejectedException(String type, String message) {
        super(message);
        this.type = type;
    }

    public String getType() {
        return type;
    }
}
