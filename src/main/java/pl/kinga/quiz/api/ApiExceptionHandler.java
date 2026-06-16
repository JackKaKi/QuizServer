package pl.kinga.quiz.api;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.Map;

@RestControllerAdvice(basePackages = "pl.kinga.quiz.api")
public class ApiExceptionHandler {

    @ExceptionHandler(NoActiveSessionException.class)
    public ResponseEntity<Map<String, Object>> handleNoActiveSession(NoActiveSessionException e) {
        return ResponseEntity.badRequest().body(Map.of("ok", false, "message", e.getMessage()));
    }
}
