package com.nexora.backend.service;

import com.nexora.backend.entity.Conversation;
import com.nexora.backend.entity.KnowledgeBase;
import com.nexora.backend.entity.Message;
import com.nexora.backend.entity.User;
import com.nexora.backend.repository.ConversationRepository;
import com.nexora.backend.repository.KnowledgeBaseRepository;
import com.nexora.backend.repository.MessageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class ChatService {

    private final ConversationRepository conversationRepository;
    private final MessageRepository messageRepository;
    private final KnowledgeBaseRepository knowledgeBaseRepository;
    private final RestTemplate restTemplate;

    @Value("${ai.service.url:http://localhost:8000}")
    private String aiServiceUrl;

    public Conversation createConversation(String title, Long kbId, User user) {
        KnowledgeBase kb = null;
        if (kbId != null) {
            kb = knowledgeBaseRepository.findById(kbId).orElse(null);
        }

        Conversation conversation = Conversation.builder()
                .title(title != null ? title : "New Chat")
                .user(user)
                .knowledgeBase(kb)
                .build();
        return conversationRepository.save(conversation);
    }

    public List<Conversation> getConversations(User user) {
        return conversationRepository.findByUserOrderByUpdatedAtDesc(user);
    }

    public Conversation renameConversation(Long id, String title, User user) {
        Conversation conversation = getConversationForUser(id, user);
        conversation.setTitle(title);
        return conversationRepository.save(conversation);
    }

    public void deleteConversation(Long id, User user) {
        Conversation conversation = getConversationForUser(id, user);
        conversationRepository.delete(conversation);
    }

    public List<Message> getMessages(Long conversationId, User user) {
        Conversation conversation = getConversationForUser(conversationId, user);
        return messageRepository.findByConversationOrderByCreatedAtAsc(conversation);
    }

    /**
     * Core chat method:
     * 1. Save user message
     * 2. Build message history for context
     * 3. Call FastAPI RAG endpoint
     * 4. Save and return AI response with sources
     */
    @SuppressWarnings("unchecked")
    public Message sendMessage(Long conversationId, String userMessage, User user) {
        Conversation conversation = getConversationForUser(conversationId, user);

        // Save user message
        Message userMsg = Message.builder()
                .conversation(conversation)
                .role(Message.Role.USER)
                .content(userMessage)
                .build();
        messageRepository.save(userMsg);

        // Auto-title the conversation on first message
        if (conversation.getTitle().equals("New Chat")) {
            String autoTitle = userMessage.length() > 50
                    ? userMessage.substring(0, 50) + "..."
                    : userMessage;
            conversation.setTitle(autoTitle);
        }

        // Build history for context window (last 10 messages)
        List<Message> history = messageRepository.findByConversationOrderByCreatedAtAsc(conversation);
        List<Map<String, String>> historyPayload = history.stream()
                .filter(m -> !m.getId().equals(userMsg.getId()))
                .map(m -> {
                    Map<String, String> entry = new java.util.HashMap<>();
                    entry.put("role", m.getRole().name().toLowerCase());
                    entry.put("content", m.getContent());
                    return entry;
                })
                .collect(java.util.stream.Collectors.toList());

        // Call AI service
        long startTime = System.currentTimeMillis();
        String answerContent = "I encountered an error processing your request. Please try again.";
        String sourcesJson = null;

        try {
            Long kbId = conversation.getKnowledgeBase() != null ? conversation.getKnowledgeBase().getId() : null;

            Map<String, Object> payload = new java.util.HashMap<>();
            payload.put("message", userMessage);
            payload.put("history", historyPayload);
            payload.put("knowledge_base_id", kbId);

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            HttpEntity<Map<String, Object>> request = new HttpEntity<>(payload, headers);

            ResponseEntity<Map> response = restTemplate.postForEntity(
                    aiServiceUrl + "/api/chat", request, Map.class
            );

            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                Map body = response.getBody();
                answerContent = (String) body.getOrDefault("reply", answerContent);

                // Sources is a list of citation objects
                Object sources = body.get("sources");
                if (sources != null) {
                    sourcesJson = new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(sources);
                }
            }
        } catch (org.springframework.web.client.ResourceAccessException e) {
            // AI service is not reachable (connection refused, timeout)
            answerContent = "The AI service is currently unavailable. Please ensure it is running and try again.";
        } catch (org.springframework.web.client.HttpClientErrorException e) {
            // 4xx from AI service
            answerContent = "The AI service returned an error. Please try again.";
        } catch (org.springframework.web.client.HttpServerErrorException e) {
            // 5xx from AI service (e.g., Ollama down)
            String detail = e.getResponseBodyAsString();
            if (detail != null && detail.contains("unavailable")) {
                answerContent = "The AI model is currently unavailable. Please ensure Ollama is running.";
            } else {
                answerContent = "The AI service encountered an internal error. Please try again.";
            }
        } catch (Exception e) {
            answerContent = "An unexpected error occurred while processing your request. Please try again.";
        }

        long responseTime = System.currentTimeMillis() - startTime;

        // Save AI response
        Message assistantMsg = Message.builder()
                .conversation(conversation)
                .role(Message.Role.ASSISTANT)
                .content(answerContent)
                .sources(sourcesJson)
                .responseTimeMs(responseTime)
                .build();

        conversationRepository.save(conversation); // update updatedAt
        return messageRepository.save(assistantMsg);
    }

    private Conversation getConversationForUser(Long id, User user) {
        Conversation conversation = conversationRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Conversation not found"));
        if (!conversation.getUser().getId().equals(user.getId())) {
            throw new RuntimeException("Access denied");
        }
        return conversation;
    }
}
