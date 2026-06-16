package pl.kinga.quiz.api;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pl.kinga.quiz.model.QuizSession;
import pl.kinga.quiz.model.StartRule;
import pl.kinga.quiz.service.FinalEngine;
import pl.kinga.quiz.service.SessionService;

import java.util.Map;

@RestController
@RequestMapping("/api")
public class FinalApiController {

    private static final int DEFAULT_CORRECT_POINTS = 10;

    private final SessionService sessionService;
    private final FinalEngine finalEngine;

    public FinalApiController(SessionService sessionService, FinalEngine finalEngine) {
        this.sessionService = sessionService;
        this.finalEngine = finalEngine;
    }

    @PostMapping("/admin/final/start")
    public ResponseEntity<Map<String, Object>> start(@RequestBody Map<String, String> body) {
        QuizSession s = ActiveSessions.requireActive(sessionService);

        StartRule rule;
        try {
            rule = StartRule.valueOf(body.getOrDefault("rule", "MAX_POINTS"));
        } catch (IllegalArgumentException e) {
            return ApiResponses.badRequest("Zła reguła");
        }
        return ApiResponses.ok(finalEngine.start(s, rule));
    }

    @PostMapping("/admin/final/starter")
    public ResponseEntity<Map<String, Object>> pickStarter(@RequestBody Map<String, String> body) {
        return ApiResponses.ok(finalEngine.pickStarter(ActiveSessions.requireActive(sessionService), body.get("nick")));
    }

    @PostMapping("/admin/final/correct")
    public ResponseEntity<Map<String, Object>> correct(@RequestBody Map<String, Integer> body) {
        Integer points = body.get("points");
        if (points == null) points = DEFAULT_CORRECT_POINTS;
        return ApiResponses.ok(finalEngine.answerCorrect(ActiveSessions.requireActive(sessionService), points));
    }

    @PostMapping("/admin/final/wrong")
    public ResponseEntity<Map<String, Object>> wrong() {
        return ApiResponses.ok(finalEngine.answerWrong(ActiveSessions.requireActive(sessionService)));
    }

    @PostMapping("/admin/final/pick")
    public ResponseEntity<Map<String, Object>> masterPick(@RequestBody Map<String, String> body) {
        return ApiResponses.ok(finalEngine.masterPickNext(ActiveSessions.requireActive(sessionService), body.get("nextNick")));
    }

    @PostMapping("/final/pick")
    public ResponseEntity<Map<String, Object>> playerPick(@RequestBody Map<String, String> body) {
        QuizSession s = ActiveSessions.requireActive(sessionService);
        return ApiResponses.ok(finalEngine.playerPickNext(s, body.get("nick"), body.get("nextNick")));
    }
}
