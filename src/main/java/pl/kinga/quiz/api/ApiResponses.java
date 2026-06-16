package pl.kinga.quiz.api;

import org.springframework.http.ResponseEntity;

import java.util.Map;

final class ApiResponses {

    private ApiResponses() {}

    static ResponseEntity<Map<String, Object>> ok() {
        return ResponseEntity.ok(Map.of("ok", true));
    }

    static ResponseEntity<Map<String, Object>> ok(boolean value) {
        return ResponseEntity.ok(Map.of("ok", value));
    }

    static ResponseEntity<Map<String, Object>> badRequest(String message) {
        return ResponseEntity.badRequest().body(Map.of("ok", false, "message", message));
    }
}
