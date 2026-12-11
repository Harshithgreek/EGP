package com.nexora.backend.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestTemplate;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class HealthController {

    @Value("${ai.service.url:http://localhost:8000}")
    private String aiServiceUrl;

    @GetMapping("/health")
    public ResponseEntity<Map<String, String>> healthCheck() {
        Map<String, String> response = new HashMap<>();
        response.put("status", "ok");
        response.put("service", "backend");
        return ResponseEntity.ok(response);
    }

    @GetMapping("/health/ai")
    public ResponseEntity<Map<String, String>> aiHealthCheck() {
        Map<String, String> response = new HashMap<>();
        try {
            RestTemplate restTemplate = new RestTemplate();
            String result = restTemplate.getForObject(aiServiceUrl + "/health", String.class);
            response.put("status", "ok");
            response.put("ai_service", result);
        } catch (Exception e) {
            response.put("status", "error");
            response.put("ai_service", "unreachable: " + e.getMessage());
        }
        return ResponseEntity.ok(response);
    }
}
