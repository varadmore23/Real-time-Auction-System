package com.auction.system.exception;

import org.springframework.http.HttpStatus;

/** An error whose message is written for the person using the app. */
public class ApiException extends RuntimeException {

    private final HttpStatus status;

    public ApiException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public HttpStatus getStatus() {
        return status;
    }
}
