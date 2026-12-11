package com.nexora.backend.controller;

import com.nexora.backend.entity.Document;
import com.nexora.backend.entity.User;
import com.nexora.backend.service.DocumentService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/documents")
@RequiredArgsConstructor
public class DocumentController {

    private final DocumentService documentService;

    @PostMapping("/upload")
    public ResponseEntity<Document> upload(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "knowledgeBaseId", required = false) Long knowledgeBaseId,
            @AuthenticationPrincipal User user
    ) throws Exception {
        Document document = documentService.upload(file, knowledgeBaseId, user);
        return ResponseEntity.ok(document);
    }

    @GetMapping
    public ResponseEntity<List<Document>> getDocuments(@AuthenticationPrincipal User user) {
        return ResponseEntity.ok(documentService.getDocumentsForUser(user));
    }

    /** Search documents by name, type, KB, date range */
    @GetMapping("/search")
    public ResponseEntity<List<Document>> searchDocuments(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String fileType,
            @RequestParam(required = false) Long knowledgeBaseId,
            @AuthenticationPrincipal User user
    ) {
        return ResponseEntity.ok(documentService.searchDocuments(user, q, fileType, knowledgeBaseId));
    }

    /** Get a single document by ID (ownership enforced) */
    @GetMapping("/{id}")
    public ResponseEntity<Document> getDocument(
            @PathVariable Long id,
            @AuthenticationPrincipal User user
    ) {
        return ResponseEntity.ok(documentService.getDocumentForUser(id, user));
    }

    /** Get extracted text preview from AI service */
    @GetMapping("/{id}/preview")
    public ResponseEntity<Map<String, Object>> getDocumentPreview(
            @PathVariable Long id,
            @AuthenticationPrincipal User user
    ) {
        return ResponseEntity.ok(documentService.getDocumentPreview(id, user));
    }

    /** Retry ingestion for a FAILED document */
    @PostMapping("/{id}/retry")
    public ResponseEntity<Document> retryIngestion(
            @PathVariable Long id,
            @AuthenticationPrincipal User user
    ) {
        return ResponseEntity.ok(documentService.retryIngestion(id, user));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> deleteDocument(
            @PathVariable Long id,
            @AuthenticationPrincipal User user
    ) {
        documentService.deleteDocument(id, user);
        return ResponseEntity.ok(Map.of("message", "Document deleted successfully"));
    }
}

