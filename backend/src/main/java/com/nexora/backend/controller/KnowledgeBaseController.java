package com.nexora.backend.controller;

import com.nexora.backend.entity.Document;
import com.nexora.backend.entity.KnowledgeBase;
import com.nexora.backend.entity.User;
import com.nexora.backend.service.KnowledgeBaseService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/knowledge-bases")
@RequiredArgsConstructor
public class KnowledgeBaseController {

    private final KnowledgeBaseService knowledgeBaseService;

    @PostMapping
    public ResponseEntity<Map<String, Object>> create(
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal User user
    ) {
        KnowledgeBase kb = knowledgeBaseService.create(
                body.get("name"), body.get("description"), user
        );
        return ResponseEntity.ok(knowledgeBaseService.toDetailMap(kb, user));
    }

    @GetMapping
    public ResponseEntity<List<Map<String, Object>>> getAll(@AuthenticationPrincipal User user) {
        return ResponseEntity.ok(knowledgeBaseService.getForUserWithCounts(user));
    }

    /** Get a single KB with document count */
    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> getById(
            @PathVariable Long id,
            @AuthenticationPrincipal User user
    ) {
        return ResponseEntity.ok(knowledgeBaseService.getDetailForUser(id, user));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Map<String, Object>> update(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal User user
    ) {
        KnowledgeBase kb = knowledgeBaseService.update(id, body.get("name"), body.get("description"), user);
        return ResponseEntity.ok(knowledgeBaseService.toDetailMap(kb, user));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> delete(
            @PathVariable Long id,
            @AuthenticationPrincipal User user
    ) {
        knowledgeBaseService.delete(id, user);
        return ResponseEntity.ok(Map.of("message", "Knowledge base deleted"));
    }

    /** List all documents belonging to this KB */
    @GetMapping("/{id}/documents")
    public ResponseEntity<List<Document>> getDocuments(
            @PathVariable Long id,
            @AuthenticationPrincipal User user
    ) {
        return ResponseEntity.ok(knowledgeBaseService.getDocuments(id, user));
    }

    /** Add an existing document to this KB */
    @PostMapping("/{id}/documents/{docId}")
    public ResponseEntity<Map<String, String>> addDocument(
            @PathVariable Long id,
            @PathVariable Long docId,
            @AuthenticationPrincipal User user
    ) {
        knowledgeBaseService.addDocument(id, docId, user);
        return ResponseEntity.ok(Map.of("message", "Document added to knowledge base"));
    }

    /** Remove a document from this KB (does not delete the document) */
    @DeleteMapping("/{id}/documents/{docId}")
    public ResponseEntity<Map<String, String>> removeDocument(
            @PathVariable Long id,
            @PathVariable Long docId,
            @AuthenticationPrincipal User user
    ) {
        knowledgeBaseService.removeDocument(id, docId, user);
        return ResponseEntity.ok(Map.of("message", "Document removed from knowledge base"));
    }
}
