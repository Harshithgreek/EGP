package com.nexora.backend.controller;

import com.nexora.backend.entity.User;
import com.nexora.backend.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final UserRepository userRepository;
    private final DocumentRepository documentRepository;
    private final MessageRepository messageRepository;
    private final KnowledgeBaseRepository knowledgeBaseRepository;
    private final FeedbackRepository feedbackRepository;

    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> getAdminStats() {
        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalUsers", userRepository.count());
        stats.put("totalDocuments", documentRepository.count());
        stats.put("totalKnowledgeBases", knowledgeBaseRepository.count());
        stats.put("totalQueries", messageRepository.countByRole(com.nexora.backend.entity.Message.Role.USER));
        stats.put("totalResponses", messageRepository.countByRole(com.nexora.backend.entity.Message.Role.ASSISTANT));
        stats.put("pendingDocuments", documentRepository.countByStatus(com.nexora.backend.entity.Document.Status.PENDING));
        stats.put("processingDocuments", documentRepository.countByStatus(com.nexora.backend.entity.Document.Status.PROCESSING));
        stats.put("adminUsers", userRepository.countByRole(User.Role.ADMIN));
        stats.put("regularUsers", userRepository.countByRole(User.Role.USER));
        stats.put("activeUsers", userRepository.countByEnabled(true));

        // Average response time
        Double avgMs = messageRepository.findAverageResponseTime();
        stats.put("avgResponseTimeMs", avgMs != null ? Math.round(avgMs) : 0);

        // Questions over last 30 days
        LocalDateTime since = LocalDateTime.now().minusDays(30);
        List<Object[]> raw = messageRepository.findDailyMessageCounts(since);
        List<Map<String, Object>> chartData = raw.stream().map(row -> {
            Map<String, Object> point = new LinkedHashMap<>();
            point.put("date", row[0].toString());
            point.put("questions", row[1]);
            return point;
        }).collect(Collectors.toList());
        stats.put("questionsOverTime", chartData);

        return ResponseEntity.ok(stats);
    }

    @GetMapping("/feedback-stats")
    public ResponseEntity<Map<String, Object>> getFeedbackStats() {
        long total = feedbackRepository.count();
        long helpful = feedbackRepository.countByHelpful(true);
        long unhelpful = feedbackRepository.countByHelpful(false);
        double percentage = total > 0 ? Math.round((double) helpful / total * 1000) / 10.0 : 0.0;

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalFeedback", total);
        stats.put("helpfulCount", helpful);
        stats.put("unhelpfulCount", unhelpful);
        stats.put("helpfulPercentage", percentage);
        return ResponseEntity.ok(stats);
    }

    @GetMapping("/users")
    public ResponseEntity<?> getAllUsers() {
        return ResponseEntity.ok(userRepository.findAll().stream().map(u -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", u.getId());
            m.put("name", u.getName());
            m.put("email", u.getEmail());
            m.put("role", u.getRole().name());
            m.put("enabled", u.isEnabled());
            m.put("createdAt", u.getCreatedAt() != null ? u.getCreatedAt().toString() : null);
            return m;
        }).toList());
    }

    /**
     * Toggle user role between USER and ADMIN.
     * Admins cannot change their own role.
     */
    @PatchMapping("/users/{id}/role")
    public ResponseEntity<Map<String, Object>> toggleRole(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal User currentUser
    ) {
        if (currentUser.getId().equals(id)) {
            throw new RuntimeException("You cannot change your own role");
        }
        User user = userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("User not found"));
        String newRole = body.get("role");
        if (!"USER".equals(newRole) && !"ADMIN".equals(newRole)) {
            throw new RuntimeException("Invalid role. Must be USER or ADMIN");
        }
        user.setRole(User.Role.valueOf(newRole));
        userRepository.save(user);
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("id", user.getId());
        response.put("name", user.getName());
        response.put("role", user.getRole().name());
        response.put("enabled", user.isEnabled());
        return ResponseEntity.ok(response);
    }

    /**
     * Enable or disable a user account.
     * Admins cannot disable themselves.
     */
    @PatchMapping("/users/{id}/status")
    public ResponseEntity<Map<String, Object>> toggleStatus(
            @PathVariable Long id,
            @RequestBody Map<String, Boolean> body,
            @AuthenticationPrincipal User currentUser
    ) {
        if (currentUser.getId().equals(id)) {
            throw new RuntimeException("You cannot disable your own account");
        }
        User user = userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("User not found"));
        Boolean enabled = body.get("enabled");
        if (enabled == null) {
            throw new RuntimeException("'enabled' field is required");
        }
        user.setEnabled(enabled);
        userRepository.save(user);
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("id", user.getId());
        response.put("name", user.getName());
        response.put("role", user.getRole().name());
        response.put("enabled", user.isEnabled());
        return ResponseEntity.ok(response);
    }
}
