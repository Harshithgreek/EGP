package com.nexora.backend.repository;

import com.nexora.backend.entity.Document;
import com.nexora.backend.entity.KnowledgeBase;
import com.nexora.backend.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DocumentRepository extends JpaRepository<Document, Long> {
    List<Document> findByUserOrderByCreatedAtDesc(User user);
    List<Document> findByKnowledgeBaseOrderByCreatedAtDesc(KnowledgeBase kb);
    long countByUser(User user);
    long countByStatus(Document.Status status);
    long countByKnowledgeBase(KnowledgeBase kb);
}

