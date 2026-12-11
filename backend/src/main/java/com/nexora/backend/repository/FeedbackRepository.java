package com.nexora.backend.repository;

import com.nexora.backend.entity.Feedback;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface FeedbackRepository extends JpaRepository<Feedback, Long> {
    Optional<Feedback> findByMessage_IdAndUser_Id(Long messageId, Long userId);
    long countByHelpful(boolean helpful);
}

