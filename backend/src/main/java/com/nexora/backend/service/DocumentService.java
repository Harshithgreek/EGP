package com.nexora.backend.service;

import com.nexora.backend.entity.Document;
import com.nexora.backend.entity.KnowledgeBase;
import com.nexora.backend.entity.User;
import com.nexora.backend.repository.DocumentRepository;
import com.nexora.backend.repository.KnowledgeBaseRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class DocumentService {

    private final DocumentRepository documentRepository;
    private final KnowledgeBaseRepository knowledgeBaseRepository;
    private final RestTemplate restTemplate;

    @Value("${app.upload-dir:./uploads}")
    private String uploadDir;

    @Value("${ai.service.url:http://localhost:8000}")
    private String aiServiceUrl;

    /**
     * 1. Validate file type
     * 2. Save file to disk
     * 3. Persist document metadata (status=PENDING)
     * 4. Trigger AI service to embed the document asynchronously
     */
    public Document upload(MultipartFile file, Long knowledgeBaseId, User user) throws IOException {
        // Validate file type
        String contentType = file.getContentType();
        String originalName = file.getOriginalFilename();
        String ext = getExtension(originalName);

        if (!isAllowedType(ext)) {
            throw new IllegalArgumentException("Only PDF, DOCX, and TXT files are allowed");
        }

        // Save file to disk with unique name
        // Use toAbsolutePath() so the AI service can locate the file regardless of its working directory
        String storedFilename = UUID.randomUUID() + "_" + originalName;
        Path uploadPath = Paths.get(uploadDir).toAbsolutePath().normalize();
        Files.createDirectories(uploadPath);
        Path filePath = uploadPath.resolve(storedFilename);
        Files.copy(file.getInputStream(), filePath);

        // Get knowledge base if provided
        KnowledgeBase kb = null;
        if (knowledgeBaseId != null) {
            kb = knowledgeBaseRepository.findById(knowledgeBaseId).orElse(null);
        }

        // Persist metadata
        Document document = Document.builder()
                .user(user)
                .knowledgeBase(kb)
                .originalName(originalName)
                .filePath(filePath.toString())
                .fileType(ext)
                .fileSize(file.getSize())
                .status(Document.Status.PENDING)
                .build();
        document = documentRepository.save(document);

        // Trigger embedding in background (fire and forget, update status after)
        triggerEmbedding(document);

        return document;
    }

    public List<Document> getDocumentsForUser(User user) {
        return documentRepository.findByUserOrderByCreatedAtDesc(user);
    }

    public void deleteDocument(Long id, User user) {
        Document document = documentRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Document not found"));

        if (!document.getUser().getId().equals(user.getId())) {
            throw new RuntimeException("Access denied");
        }

        // Delete from disk
        try {
            Files.deleteIfExists(Paths.get(document.getFilePath()));
        } catch (IOException e) {
            // Log but don't fail - continue with DB deletion
        }

        documentRepository.delete(document);
    }

    /**
     * Retry ingestion for a FAILED document — re-triggers the AI embedding pipeline.
     */
    public Document retryIngestion(Long id, User user) {
        Document document = documentRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Document not found"));
        if (!document.getUser().getId().equals(user.getId())) {
            throw new RuntimeException("Access denied");
        }
        // Reset to PENDING then re-trigger
        document.setStatus(Document.Status.PENDING);
        documentRepository.save(document);
        triggerEmbedding(document);
        return document;
    }

    /**
     * Calls the FastAPI service to extract text, chunk, and embed the document.
     * Updates document status based on result.
     */
    private void triggerEmbedding(Document document) {
        // Run in a new thread so the upload response returns immediately
        new Thread(() -> {
            try {
                document.setStatus(Document.Status.PROCESSING);
                documentRepository.save(document);

                // Build payload including kb_id so chunks are correctly associated
                java.util.Map<String, Object> payload = new java.util.HashMap<>();
                payload.put("document_id", document.getId());
                payload.put("file_path", document.getFilePath());
                payload.put("file_type", document.getFileType());
                payload.put("original_name", document.getOriginalName());
                if (document.getKnowledgeBase() != null) {
                    payload.put("kb_id", document.getKnowledgeBase().getId());
                }

                HttpHeaders headers = new HttpHeaders();
                headers.setContentType(MediaType.APPLICATION_JSON);
                HttpEntity<Map<String, Object>> request = new HttpEntity<>(payload, headers);

                ResponseEntity<Map> response = restTemplate.postForEntity(
                        aiServiceUrl + "/api/ingest", request, Map.class
                );

                if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                    Object chunkCount = response.getBody().get("chunk_count");
                    document.setChunkCount(chunkCount != null ? (Integer) chunkCount : 0);
                    document.setStatus(Document.Status.READY);
                } else {
                    document.setStatus(Document.Status.FAILED);
                }
            } catch (Exception e) {
                document.setStatus(Document.Status.FAILED);
            }
            documentRepository.save(document);
        }).start();
    }

    private String getExtension(String filename) {
        if (filename == null) return "";
        int dotIndex = filename.lastIndexOf('.');
        return dotIndex >= 0 ? filename.substring(dotIndex + 1).toLowerCase() : "";
    }

    private boolean isAllowedType(String ext) {
        return List.of("pdf", "docx", "txt").contains(ext);
    }

    /**
     * Get a single document by ID — ownership enforced.
     */
    public Document getDocumentForUser(Long id, User user) {
        Document document = documentRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Document not found"));
        if (!document.getUser().getId().equals(user.getId())) {
            throw new RuntimeException("Access denied");
        }
        return document;
    }

    /**
     * Search user documents by:
     * - name (case-insensitive substring)
     * - fileType (exact match, e.g. "pdf")
     * - knowledgeBaseId (exact match)
     */
    public List<Document> searchDocuments(User user, String q, String fileType, Long knowledgeBaseId) {
        List<Document> all = documentRepository.findByUserOrderByCreatedAtDesc(user);
        return all.stream()
                .filter(doc -> {
                    if (q != null && !q.isBlank()) {
                        if (!doc.getOriginalName().toLowerCase().contains(q.toLowerCase())) return false;
                    }
                    if (fileType != null && !fileType.isBlank()) {
                        if (!doc.getFileType().equalsIgnoreCase(fileType)) return false;
                    }
                    if (knowledgeBaseId != null) {
                        if (doc.getKnowledgeBase() == null || !doc.getKnowledgeBase().getId().equals(knowledgeBaseId)) return false;
                    }
                    return true;
                })
                .collect(java.util.stream.Collectors.toList());
    }

    /**
     * Fetch document text preview from AI service (grouped by page).
     * Delegates to GET /api/document-preview/{id} on the AI service.
     */
    @SuppressWarnings("unchecked")
    public Map<String, Object> getDocumentPreview(Long id, User user) {
        // Verify ownership first
        Document document = getDocumentForUser(id, user);

        if (document.getStatus() != Document.Status.READY) {
            java.util.Map<String, Object> result = new java.util.LinkedHashMap<>();
            result.put("document_id", id);
            result.put("pages", List.of());
            result.put("total_chunks", 0);
            result.put("total_pages", 0);
            result.put("status", document.getStatus().name());
            result.put("message", "Document is " + document.getStatus().name().toLowerCase() + " — preview not available yet.");
            return result;
        }

        try {
            ResponseEntity<Map> response = restTemplate.getForEntity(
                    aiServiceUrl + "/api/document-preview/" + id, Map.class
            );
            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                return response.getBody();
            }
        } catch (Exception e) {
            // AI service unavailable — return empty gracefully
        }

        java.util.Map<String, Object> fallback = new java.util.LinkedHashMap<>();
        fallback.put("document_id", id);
        fallback.put("pages", List.of());
        fallback.put("total_chunks", 0);
        fallback.put("message", "Preview unavailable — AI service may be offline.");
        return fallback;
    }
}
