package pl.kinga.quiz.api;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pl.kinga.quiz.model.QuizSession;
import pl.kinga.quiz.service.BuzzerEngine;
import pl.kinga.quiz.service.SessionService;

import java.util.Map;

@RestController
@RequestMapping("/api")
public class BuzzerApiController {

    private final SessionService sessionService;
    private final BuzzerEngine buzzerEngine;

    public BuzzerApiController(SessionService sessionService, BuzzerEngine buzzerEngine) {
        this.sessionService = sessionService;
        this.buzzerEngine = buzzerEngine;
    }

    @PostMapping("/admin/round/start")
    public ResponseEntity<Map<String, Object>> startRound(@RequestBody Map<String, String> body) {
        QuizSession s = ActiveSessions.requireActive(sessionService);
        buzzerEngine.startRound(s, body.getOrDefault("question", ""));
        return ApiResponses.ok();
    }

    @PostMapping("/admin/buzz/open")
    public ResponseEntity<Map<String, Object>> openBuzzers() {
        buzzerEngine.openBuzzers(ActiveSessions.requireActive(sessionService));
        return ApiResponses.ok();
    }

    @PostMapping("/buzz")
    public ResponseEntity<Map<String, Object>> buzz(@RequestBody Map<String, String> body) {
        QuizSession s = ActiveSessions.requireActive(sessionService);
        boolean first = buzzerEngine.buzz(s, body.get("nick"));

        return ResponseEntity.ok(Map.of(
                "ok", true,
                "first", first,
                "winner", s.getFirstBuzzNick() == null ? "" : s.getFirstBuzzNick(),
                "roundState", s.getRoundState().name()
        ));
    }

    @PostMapping("/admin/award")
    public ResponseEntity<Map<String, Object>> award(@RequestBody Map<String, Integer> body) {
        QuizSession s = ActiveSessions.requireActive(sessionService);
        Integer points = body.get("points");
        if (points == null) points = 0;

        if (!buzzerEngine.awardPoints(s, points)) {
            return ApiResponses.badRequest("Brak zwycięzcy buzzera");
        }
        return ApiResponses.ok();
    }
}
