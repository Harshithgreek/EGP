package com.nexora.backend.controller;

import com.nexora.backend.entity.Feedback;
import com.nexora.backend.entity.Message;
import com.nexora.backend.entity.User;
import com.nexora.backend.repository.FeedbackRepository;
import com.nexora.backend.repository.MessageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/feedback")
@RequiredArgsConstructor
public class FeedbackController {

    private final FeedbackRepository feedbackRepository;
    private final MessageRepository messageRepository;

    @PostMapping
    public ResponseEntity<Feedback> submitFeedback(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal User user
    ) {
        Long messageId = Long.parseLong(body.get("messageId").toString());
        boolean helpful = (boolean) body.get("helpful");

        Message message = messageRepository.findById(messageId)
                .orElseThrow(() -> new RuntimeException("Message not found"));

        // Upsert: update if already gave feedback
        Optional<Feedback> existing = feedbackRepository.findByMessage_IdAndUser_Id(messageId, user.getId());

        Feedback feedback = existing.orElse(Feedback.builder()
                .message(message)
                .user(user)
                .build());

        feedback.setHelpful(helpful);
        return ResponseEntity.ok(feedbackRepository.save(feedback));
    }
}
