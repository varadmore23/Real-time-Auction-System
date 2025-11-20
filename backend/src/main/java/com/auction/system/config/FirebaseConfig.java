package com.auction.system.config;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Configuration;
import jakarta.annotation.PostConstruct;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

/**
 * Firebase configuration for authentication
 * Uses Firebase strictly as an Identity Provider (no Firestore/Realtime DB)
 */
@Configuration
public class FirebaseConfig {
    
    private static final Logger logger = LoggerFactory.getLogger(FirebaseConfig.class);
    
    @PostConstruct
    public void initialize() {
        try {
            if (FirebaseApp.getApps().isEmpty()) {
                // Initialize Firebase with minimal configuration for token verification
                // Using GoogleCredentials.getApplicationDefault() or empty credentials
                GoogleCredentials credentials;
                try {
                    // Try to use application default credentials (works on GCP)
                    credentials = GoogleCredentials.getApplicationDefault();
                    logger.info("Using application default credentials");
                } catch (IOException e) {
                    // Fallback: Create minimal credentials for token verification
                    // This allows token verification without full service account
                    logger.info("Application default credentials not found, using refresh token flow");
                    credentials = GoogleCredentials.newBuilder().build();
                }
                
                FirebaseOptions options = FirebaseOptions.builder()
                    .setCredentials(credentials)
                    .setProjectId("auction-zerfect")
                    .build();
                
                FirebaseApp.initializeApp(options);
                logger.info("Firebase initialized successfully for authentication");
            }
        } catch (Exception e) {
            logger.error("Failed to initialize Firebase", e);
            throw new RuntimeException("Firebase initialization failed. Authentication will not work.", e);
        }
    }
}
