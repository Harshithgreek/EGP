package com.nexora.backend.repository;

import com.nexora.backend.entity.Conversation;
import com.nexora.backend.entity.Message;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDateTime;
import java.util.List;

public interface MessageRepository extends JpaRepository<Message, Long> {
    List<Message> findByConversationOrderByCreatedAtAsc(Conversation conversation);

    long countByConversation_User_Id(Long userId);
    long countByRole(Message.Role role);

    @Query("SELECT AVG(m.responseTimeMs) FROM Message m WHERE m.role = 'ASSISTANT' AND m.responseTimeMs IS NOT NULL")
    Double findAverageResponseTime();

    @Query("SELECT DATE(m.createdAt) as date, COUNT(m) as count FROM Message m WHERE m.role = 'USER' AND m.createdAt >= :since GROUP BY DATE(m.createdAt) ORDER BY DATE(m.createdAt)")
    List<Object[]> findDailyMessageCounts(LocalDateTime since);
}

