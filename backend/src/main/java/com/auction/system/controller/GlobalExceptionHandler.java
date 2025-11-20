package com.auction.system.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;

import java.util.HashMap;
import java.util.Map;

@ControllerAdvice
public class GlobalExceptionHandler {
    
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidationExceptions(MethodArgumentNotValidException e) {
        Map<String, Object> error = new HashMap<>();
        error.put("error", "Validation failed");
        StringBuilder messages = new StringBuilder();
        e.getBindingResult().getFieldErrors().forEach(fieldError -> {
            if (messages.length() > 0) messages.append("; ");
            messages.append(fieldError.getField()).append(": ").append(fieldError.getDefaultMessage());
        });
        error.put("message", messages.toString());
        return ResponseEntity.badRequest().body(error);
    }
}



