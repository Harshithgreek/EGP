package com.nexora.backend.service;

import com.nexora.backend.entity.Document;
import com.nexora.backend.entity.KnowledgeBase;
import com.nexora.backend.entity.User;
import com.nexora.backend.repository.DocumentRepository;
import com.nexora.backend.repository.KnowledgeBaseRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class KnowledgeBaseService {

    private final KnowledgeBaseRepository knowledgeBaseRepository;
    private final DocumentRepository documentRepository;

    public KnowledgeBase create(String name, String description, User user) {
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Knowledge base name is required");
        }
        KnowledgeBase kb = KnowledgeBase.builder()
                .name(name.trim())
                .description(description != null ? description.trim() : null)
                .user(user)
                .build();
        return knowledgeBaseRepository.save(kb);
    }

    public List<KnowledgeBase> getForUser(User user) {
        return knowledgeBaseRepository.findByUserOrderByCreatedAtDesc(user);
    }

    /**
     * Returns KBs with enriched metadata: name, description, documentCount, createdAt.
     */
    public List<Map<String, Object>> getForUserWithCounts(User user) {
        return getForUser(user).stream()
                .map(kb -> toDetailMap(kb, user))
                .collect(Collectors.toList());
    }

    /**
     * Builds a detail map for a single KB including document count.
     */
    public Map<String, Object> toDetailMap(KnowledgeBase kb, User user) {
        long docCount = documentRepository.countByKnowledgeBase(kb);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", kb.getId());
        m.put("name", kb.getName());
        m.put("description", kb.getDescription());
        m.put("documentCount", docCount);
        m.put("createdAt", kb.getCreatedAt() != null ? kb.getCreatedAt().toString() : null);
        return m;
    }

    /**
     * Get detail map for a single KB — ownership enforced.
     */
    public Map<String, Object> getDetailForUser(Long id, User user) {
        KnowledgeBase kb = getOwnedKb(id, user);
        return toDetailMap(kb, user);
    }

    public KnowledgeBase update(Long id, String name, String description, User user) {
        KnowledgeBase kb = getOwnedKb(id, user);
        if (name != null && !name.isBlank()) {
            kb.setName(name.trim());
        }
        kb.setDescription(description != null ? description.trim() : null);
        return knowledgeBaseRepository.save(kb);
    }

    public void delete(Long id, User user) {
        KnowledgeBase kb = getOwnedKb(id, user);
        knowledgeBaseRepository.delete(kb);
    }

    /**
     * List all documents currently in this KB.
     */
    public List<Document> getDocuments(Long kbId, User user) {
        KnowledgeBase kb = getOwnedKb(kbId, user);
        return documentRepository.findByKnowledgeBaseOrderByCreatedAtDesc(kb);
    }

    /**
     * Add a user-owned document to this KB.
     * Updates the document's knowledgeBase association.
     */
    public void addDocument(Long kbId, Long docId, User user) {
        KnowledgeBase kb = getOwnedKb(kbId, user);
        Document doc = documentRepository.findById(docId)
                .orElseThrow(() -> new RuntimeException("Document not found"));
        if (!doc.getUser().getId().equals(user.getId())) {
            throw new RuntimeException("Access denied");
        }
        doc.setKnowledgeBase(kb);
        documentRepository.save(doc);
    }

    /**
     * Remove a document from this KB (clears the KB association, does not delete the doc).
     */
    public void removeDocument(Long kbId, Long docId, User user) {
        // Verify KB ownership
        getOwnedKb(kbId, user);
        Document doc = documentRepository.findById(docId)
                .orElseThrow(() -> new RuntimeException("Document not found"));
        if (!doc.getUser().getId().equals(user.getId())) {
            throw new RuntimeException("Access denied");
        }
        doc.setKnowledgeBase(null);
        documentRepository.save(doc);
    }

    // ---------------------------------------------------------------------------
    // Private helpers
    // ---------------------------------------------------------------------------

    private KnowledgeBase getOwnedKb(Long id, User user) {
        KnowledgeBase kb = knowledgeBaseRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Knowledge base not found"));
        if (!kb.getUser().getId().equals(user.getId())) {
            throw new RuntimeException("Access denied");
        }
        return kb;
    }
}
