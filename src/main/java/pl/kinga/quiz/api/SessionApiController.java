package pl.kinga.quiz.api;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pl.kinga.quiz.model.GameMode;
import pl.kinga.quiz.model.Participant;
import pl.kinga.quiz.model.QuizSession;
import pl.kinga.quiz.service.SessionService;

import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class SessionApiController {

    private final SessionService sessionService;

    public SessionApiController(SessionService sessionService) {
        this.sessionService = sessionService;
    }

    @PostMapping("/admin/session/start")
    public Map<String, Object> startSession() {
        QuizSession s = sessionService.startNewSession();
        return Map.of("code", s.getCode(), "active", s.isActive());
    }

    @PostMapping("/session/join")
    public ResponseEntity<Map<String, Object>> join(@RequestBody Map<String, String> body) {
        QuizSession s = sessionService.getCurrentSession();
        if (s == null || !s.isActive()) return ApiResponses.badRequest("Brak aktywnej sesji");

        String code = body.get("code");
        String nick = body.get("nick");

        if (code == null || !s.getCode().equalsIgnoreCase(code.trim())) {
            return ApiResponses.badRequest("Zły kod sesji");
        }
        if (s.isGameStarted()) {
            return ApiResponses.badRequest("Aktualnie trwa gra – nie można dołączyć w trakcie.");
        }
        if (!s.addParticipant(nick)) {
            return ApiResponses.badRequest("Nick zajęty / niepoprawny");
        }
        return ApiResponses.ok();
    }

    @GetMapping("/session/state")
    public ResponseEntity<Map<String, Object>> state() {
        QuizSession s = sessionService.getCurrentSession();
        if (s == null) return ResponseEntity.ok(Map.of("active", false));

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("active", s.isActive());
        out.put("code", s.getCode());
        out.put("count", s.size());
        out.put("gameStarted", s.isGameStarted());

        out.put("roundId", s.getRoundId());
        out.put("roundState", s.getRoundState().name());
        out.put("question", nullToEmpty(s.getQuestion()));
        out.put("firstBuzzNick", nullToEmpty(s.getFirstBuzzNick()));

        out.put("modeEndedId", s.getModeEndedId());
        out.put("modeEndedLabel", nullToEmpty(s.getModeEndedLabel()));

        out.put("chainCurrentNick", s.getChainCurrentNick());
        out.put("chainWaitingPickerNick", s.getChainWaitingPickerNick());
        out.put("chainTieCandidates", s.getChainTieCandidates());
        out.put("chainPickBy", s.getChainPickBy().name());

        out.put("tvPhase", s.getTvPhase().name());
        out.put("awardId", s.getAwardId());
        out.put("lastAwardNick", nullToEmpty(s.getLastAwardNick()));
        out.put("lastAwardPoints", s.getLastAwardPoints());
        out.put("awardedThisRound", s.isAwardedThisRound());
        out.put("lastAwardRoundId", s.getLastAwardRoundId());

        out.put("gameMode", s.getGameMode().name());
        out.put("gameModeLabel", s.getGameMode().getLabel());

        out.put("quickCurrentNick", nullToEmpty(s.getQuickCurrentNick()));

        out.put("finalCurrentNick", s.getFinalCurrentNick());
        out.put("finalWaitingPickerNick", s.getFinalWaitingPickerNick());
        out.put("finalTieCandidates", s.getFinalTieCandidates());
        out.put("finalPickBy", s.getFinalPickBy().name());
        out.put("finalWinnerNick", nullToEmpty(s.getFinalWinnerNick()));
        out.put("finalNicks", s.getFinalNicks());

        out.put("serverNow", System.currentTimeMillis());
        out.put("buzzOpenAt", s.getBuzzOpenAt());

        out.put("participants", sortedParticipants(s));

        return ResponseEntity.ok()
                .header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
                .header("Pragma", "no-cache")
                .body(out);
    }

    @PostMapping("/admin/session/reset")
    public ResponseEntity<Map<String, Object>> resetPoints() {
        ActiveSessions.requireActive(sessionService).resetPoints();
        return ApiResponses.ok();
    }

    @PostMapping("/admin/game/start")
    public ResponseEntity<Map<String, Object>> startGame() {
        ActiveSessions.requireActive(sessionService).startGame();
        return ApiResponses.ok();
    }

    @PostMapping("/admin/mode")
    public ResponseEntity<Map<String, Object>> setMode(@RequestBody Map<String, String> body) {
        QuizSession s = ActiveSessions.requireActive(sessionService);
        try {
            s.setGameMode(GameMode.valueOf(body.get("mode")));
        } catch (IllegalArgumentException | NullPointerException e) {
            return ApiResponses.badRequest("Nieznany tryb");
        }
        return ApiResponses.ok();
    }

    @PostMapping("/admin/mode/end")
    public ResponseEntity<Map<String, Object>> endMode() {
        ActiveSessions.requireActive(sessionService).endCurrentModeToScores();
        return ApiResponses.ok();
    }

    private static String nullToEmpty(String s) {
        return s == null ? "" : s;
    }

    private static List<Map<String, Object>> sortedParticipants(QuizSession s) {
        return s.getParticipants().stream()
                .sorted(Comparator.comparingInt(Participant::getPoints).reversed()
                        .thenComparing(Participant::getNick))
                .map(p -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("nick", p.getNick());
                    m.put("points", p.getPoints());
                    m.put("lives", p.getLives());
                    return m;
                })
                .toList();
    }
}
