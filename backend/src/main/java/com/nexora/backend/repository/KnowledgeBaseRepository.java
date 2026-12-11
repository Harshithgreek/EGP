package com.nexora.backend.repository;

import com.nexora.backend.entity.KnowledgeBase;
import com.nexora.backend.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface KnowledgeBaseRepository extends JpaRepository<KnowledgeBase, Long> {
    List<KnowledgeBase> findByUserOrderByCreatedAtDesc(User user);
    long countByUser(User user);
}
