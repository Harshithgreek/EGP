package com.nexora.backend.controller;

import com.nexora.backend.entity.User;
import com.nexora.backend.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private final DocumentRepository documentRepository;
    private final KnowledgeBaseRepository knowledgeBaseRepository;
    private final MessageRepository messageRepository;
    private final ConversationRepository conversationRepository;

    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> getStats(@AuthenticationPrincipal User user) {
        long totalDocuments = documentRepository.countByUser(user);
        long totalKnowledgeBases = knowledgeBaseRepository.countByUser(user);
        long totalQuestions = messageRepository.countByConversation_User_Id(user.getId());
        Double avgResponseMs = messageRepository.findAverageResponseTime();

        // Daily question counts for last 30 days
        LocalDateTime since = LocalDateTime.now().minusDays(30);
        List<Object[]> raw = messageRepository.findDailyMessageCounts(since);
        List<Map<String, Object>> chartData = raw.stream().map(row -> {
            Map<String, Object> point = new LinkedHashMap<>();
            point.put("date", row[0].toString());
            point.put("questions", row[1]);
            return point;
        }).collect(Collectors.toList());

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalDocuments", totalDocuments);
        stats.put("totalKnowledgeBases", totalKnowledgeBases);
        stats.put("totalQuestions", totalQuestions);
        stats.put("avgResponseTimeMs", avgResponseMs != null ? Math.round(avgResponseMs) : 0);
        stats.put("questionsOverTime", chartData);

        return ResponseEntity.ok(stats);
    }
}
