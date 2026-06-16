package pl.kinga.quiz.api;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pl.kinga.quiz.model.QuizSession;
import pl.kinga.quiz.model.StartRule;
import pl.kinga.quiz.service.ChainEngine;
import pl.kinga.quiz.service.SessionService;

import java.util.Map;

@RestController
@RequestMapping("/api")
public class ChainApiController {

    private final SessionService sessionService;
    private final ChainEngine chainEngine;

    public ChainApiController(SessionService sessionService, ChainEngine chainEngine) {
        this.sessionService = sessionService;
        this.chainEngine = chainEngine;
    }

    @PostMapping("/admin/chain/start")
    public ResponseEntity<Map<String, Object>> start(@RequestBody Map<String, String> body) {
        QuizSession s = ActiveSessions.requireActive(sessionService);

        StartRule rule;
        try {
            rule = StartRule.valueOf(body.getOrDefault("rule", "MAX_POINTS"));
        } catch (IllegalArgumentException e) {
            return ApiResponses.badRequest("Zła reguła");
        }
        return ApiResponses.ok(chainEngine.start(s, rule));
    }

    @PostMapping("/admin/chain/starter")
    public ResponseEntity<Map<String, Object>> pickStarter(@RequestBody Map<String, String> body) {
        return ApiResponses.ok(chainEngine.pickStarter(ActiveSessions.requireActive(sessionService), body.get("nick")));
    }

    @PostMapping("/admin/chain/correct")
    public ResponseEntity<Map<String, Object>> correct() {
        return ApiResponses.ok(chainEngine.answerCorrect(ActiveSessions.requireActive(sessionService)));
    }

    @PostMapping("/admin/chain/correct-life")
    public ResponseEntity<Map<String, Object>> correctWithLife() {
        return ApiResponses.ok(chainEngine.answerCorrectGainLife(ActiveSessions.requireActive(sessionService)));
    }

    @PostMapping("/admin/chain/wrong")
    public ResponseEntity<Map<String, Object>> wrong() {
        return ApiResponses.ok(chainEngine.answerWrong(ActiveSessions.requireActive(sessionService)));
    }

    @PostMapping("/admin/chain/pick")
    public ResponseEntity<Map<String, Object>> masterPick(@RequestBody Map<String, String> body) {
        return ApiResponses.ok(chainEngine.masterPickNext(ActiveSessions.requireActive(sessionService), body.get("nextNick")));
    }

    @PostMapping("/chain/pick")
    public ResponseEntity<Map<String, Object>> playerPick(@RequestBody Map<String, String> body) {
        QuizSession s = ActiveSessions.requireActive(sessionService);
        return ApiResponses.ok(chainEngine.playerPickNext(s, body.get("nick"), body.get("nextNick")));
    }
}
