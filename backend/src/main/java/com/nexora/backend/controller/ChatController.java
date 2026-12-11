package com.nexora.backend.controller;

import com.nexora.backend.entity.Conversation;
import com.nexora.backend.entity.Message;
import com.nexora.backend.entity.User;
import com.nexora.backend.service.ChatService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/conversations")
@RequiredArgsConstructor
public class ChatController {

    private final ChatService chatService;

    @PostMapping
    public ResponseEntity<Conversation> createConversation(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal User user
    ) {
        String title = (String) body.get("title");
        Long kbId = body.get("knowledgeBaseId") != null
                ? Long.parseLong(body.get("knowledgeBaseId").toString()) : null;
        return ResponseEntity.ok(chatService.createConversation(title, kbId, user));
    }

    @GetMapping
    public ResponseEntity<List<Conversation>> getConversations(@AuthenticationPrincipal User user) {
        return ResponseEntity.ok(chatService.getConversations(user));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Conversation> rename(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal User user
    ) {
        return ResponseEntity.ok(chatService.renameConversation(id, body.get("title"), user));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> delete(
            @PathVariable Long id,
            @AuthenticationPrincipal User user
    ) {
        chatService.deleteConversation(id, user);
        return ResponseEntity.ok(Map.of("message", "Conversation deleted"));
    }

    @GetMapping("/{id}/messages")
    public ResponseEntity<List<Message>> getMessages(
            @PathVariable Long id,
            @AuthenticationPrincipal User user
    ) {
        return ResponseEntity.ok(chatService.getMessages(id, user));
    }

    @PostMapping("/{id}/messages")
    public ResponseEntity<Message> sendMessage(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal User user
    ) {
        return ResponseEntity.ok(chatService.sendMessage(id, body.get("message"), user));
    }
}
