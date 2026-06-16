package pl.kinga.quiz.api;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pl.kinga.quiz.model.QuizSession;
import pl.kinga.quiz.service.QuickBallEngine;
import pl.kinga.quiz.service.SessionService;

import java.util.Map;

@RestController
@RequestMapping("/api/admin/quick")
public class QuickBallApiController {

    private final SessionService sessionService;
    private final QuickBallEngine quickBallEngine;

    public QuickBallApiController(SessionService sessionService, QuickBallEngine quickBallEngine) {
        this.sessionService = sessionService;
        this.quickBallEngine = quickBallEngine;
    }

    @PostMapping("/start")
    public ResponseEntity<Map<String, Object>> start() {
        QuizSession s = ActiveSessions.requireActive(sessionService);
        if (!quickBallEngine.start(s)) {
            return ApiResponses.badRequest("Nie można wystartować szybkiej piłki");
        }
        return ApiResponses.ok();
    }

    @PostMapping("/keep")
    public ResponseEntity<Map<String, Object>> keepLife() {
        return ApiResponses.ok(quickBallEngine.keepLife(ActiveSessions.requireActive(sessionService)));
    }

    @PostMapping("/lose")
    public ResponseEntity<Map<String, Object>> loseLife() {
        return ApiResponses.ok(quickBallEngine.loseLife(ActiveSessions.requireActive(sessionService)));
    }

    @PostMapping("/gain")
    public ResponseEntity<Map<String, Object>> gainLife() {
        return ApiResponses.ok(quickBallEngine.gainLife(ActiveSessions.requireActive(sessionService)));
    }
}
