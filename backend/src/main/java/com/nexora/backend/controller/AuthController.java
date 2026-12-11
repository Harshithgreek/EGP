package com.nexora.backend.controller;

import com.nexora.backend.dto.AuthDto;
import com.nexora.backend.entity.User;
import com.nexora.backend.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/register")
    public ResponseEntity<AuthDto.AuthResponse> register(@Valid @RequestBody AuthDto.RegisterRequest request) {
        return ResponseEntity.ok(authService.register(request));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthDto.AuthResponse> login(@Valid @RequestBody AuthDto.LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    @GetMapping("/me")
    public ResponseEntity<AuthDto.UserInfo> me(@AuthenticationPrincipal User user) {
        AuthDto.UserInfo userInfo = new AuthDto.UserInfo(
                user.getId(), user.getName(), user.getEmail(), user.getRole().name()
        );
        return ResponseEntity.ok(userInfo);
    }
}
