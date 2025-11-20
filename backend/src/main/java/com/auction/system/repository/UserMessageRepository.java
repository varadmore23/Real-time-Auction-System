package com.auction.system.repository;

import com.auction.system.model.UserMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface UserMessageRepository extends JpaRepository<UserMessage, UUID> {
    
    List<UserMessage> findByUserIdOrderByCreatedAtDesc(UUID userId);
    
    List<UserMessage> findByUserIdAndReadOrderByCreatedAtDesc(UUID userId, Boolean read);
    
    @Query("SELECT COUNT(m) FROM UserMessage m WHERE m.userId = :userId AND m.read = false")
    long countUnreadMessagesByUserId(@Param("userId") UUID userId);
}

