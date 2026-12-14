package com.quantumlock.common;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;

/**
 * Lightweight liveness endpoint for Render health checks and external keep-alive crons.
 * Intentionally avoids probing optional broker/cache dependencies so HTTP 200 reflects
 * application process responsiveness.
 */
@RestController
@RequestMapping("/api/v1/health")
public class HealthController {

    @GetMapping
    public ResponseEntity<Map<String, Object>> health() {
        return ResponseEntity.ok(Map.of(
                "status", "UP",
                "service", "quantum-lock",
                "timestamp", Instant.now().toString()
        ));
    }
}
