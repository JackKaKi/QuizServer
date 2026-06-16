package pl.kinga.quiz.service;

import org.springframework.stereotype.Service;
import pl.kinga.quiz.model.GameMode;
import pl.kinga.quiz.model.Participant;
import pl.kinga.quiz.model.PickBy;
import pl.kinga.quiz.model.QuizSession;
import pl.kinga.quiz.model.RoundState;
import pl.kinga.quiz.model.StartRule;
import pl.kinga.quiz.model.TvPhase;

import java.util.Comparator;
import java.util.List;

@Service
public class FinalEngine {

    public static final int FINALIST_COUNT = 3;

    public boolean start(QuizSession session, StartRule rule) {
        synchronized (session) {
            if (!session.isGameStarted()) return false;
            if (session.size() != FINALIST_COUNT) return false;

            session.setGameMode(GameMode.FINAL);

            List<String> finalists = session.getParticipants().stream()
                    .sorted(Comparator.comparingInt(Participant::getPoints).reversed()
                            .thenComparing(Participant::getNick))
                    .limit(FINALIST_COUNT)
                    .map(Participant::getNick)
                    .toList();

            session.setFinalNicks(finalists);
            session.setFinalPickBy(PickBy.PLAYER);
            session.setFinalCurrentNick("");
            session.setFinalWaitingPickerNick("");
            session.setFinalTieCandidates(List.of());
            session.setFinalWinnerNick("");

            int target = (rule == StartRule.MAX_POINTS)
                    ? finalists.stream().mapToInt(n -> session.getParticipant(n).getPoints()).max().orElse(0)
                    : finalists.stream().mapToInt(n -> session.getParticipant(n).getPoints()).min().orElse(0);

            List<String> candidates = finalists.stream()
                    .filter(n -> session.getParticipant(n).getPoints() == target)
                    .sorted()
                    .toList();

            session.setFinalTieCandidates(candidates);

            if (candidates.size() == 1) {
                session.setFinalCurrentNick(candidates.get(0));
                session.setTvPhase(TvPhase.FINAL_ASKING);
            } else {
                session.setTvPhase(TvPhase.FINAL_PICK_TIE);
            }

            session.setRoundState(RoundState.READING);
            return true;
        }
    }

    public boolean pickStarter(QuizSession session, String nick) {
        synchronized (session) {
            if (session.getGameMode() != GameMode.FINAL) return false;
            if (session.getTvPhase() != TvPhase.FINAL_PICK_TIE) return false;
            if (nick == null) return false;

            nick = nick.trim();
            if (!session.getFinalTieCandidates().contains(nick)) return false;

            session.setFinalCurrentNick(nick);
            session.setFinalTieCandidates(List.of());
            session.setTvPhase(TvPhase.FINAL_ASKING);
            session.setRoundState(RoundState.READING);
            return true;
        }
    }

    public boolean answerCorrect(QuizSession session, int points) {
        synchronized (session) {
            if (!hasCurrentFinalPlayer(session)) return false;

            Participant p = session.getParticipant(session.getFinalCurrentNick());
            if (p == null) return false;

            if (points < 0) points = 0;
            p.setPoints(p.getPoints() + points);

            session.setFinalPickBy(PickBy.PLAYER);
            session.setFinalWaitingPickerNick(session.getFinalCurrentNick());
            session.setTvPhase(TvPhase.FINAL_WAITING_PICK);
            session.setRoundState(RoundState.IDLE);
            return true;
        }
    }

    public boolean answerWrong(QuizSession session) {
        synchronized (session) {
            if (!hasCurrentFinalPlayer(session)) return false;

            Participant p = session.getParticipant(session.getFinalCurrentNick());
            if (p == null) return false;

            p.setLives(p.getLives() - 1);

            if (aliveFinalistsCount(session) <= 1) {
                session.setFinalWinnerNick(computeWinnerNick(session));
                session.setTvPhase(TvPhase.FINAL_WINNER);
                session.setFinalWaitingPickerNick("");
                session.setRoundState(RoundState.IDLE);
                return true;
            }

            boolean eliminated = p.getLives() <= 0;
            if (eliminated) {
                session.setFinalPickBy(PickBy.MASTER);
                session.setFinalWaitingPickerNick("");
            } else {
                session.setFinalPickBy(PickBy.PLAYER);
                session.setFinalWaitingPickerNick(session.getFinalCurrentNick());
            }

            session.setTvPhase(TvPhase.FINAL_WAITING_PICK);
            session.setRoundState(RoundState.IDLE);
            return true;
        }
    }

    public boolean playerPickNext(QuizSession session, String pickerNick, String nextNick) {
        synchronized (session) {
            if (session.getGameMode() != GameMode.FINAL) return false;
            if (session.getTvPhase() != TvPhase.FINAL_WAITING_PICK) return false;
            if (session.getFinalPickBy() != PickBy.PLAYER) return false;
            if (pickerNick == null || nextNick == null) return false;

            pickerNick = pickerNick.trim();
            nextNick = nextNick.trim();

            if (!pickerNick.equals(session.getFinalWaitingPickerNick())) return false;

            Participant next = session.getParticipant(nextNick);
            if (next == null || next.getLives() <= 0) return false;

            session.setFinalCurrentNick(nextNick);
            session.setFinalWaitingPickerNick("");
            session.setTvPhase(TvPhase.FINAL_ASKING);
            session.setRoundState(RoundState.READING);
            return true;
        }
    }

    public boolean masterPickNext(QuizSession session, String nextNick) {
        synchronized (session) {
            if (session.getGameMode() != GameMode.FINAL) return false;
            if (session.getTvPhase() != TvPhase.FINAL_WAITING_PICK) return false;
            if (session.getFinalPickBy() != PickBy.MASTER) return false;
            if (nextNick == null) return false;

            nextNick = nextNick.trim();
            Participant next = session.getParticipant(nextNick);
            if (next == null || next.getLives() <= 0) return false;

            session.setFinalCurrentNick(nextNick);
            session.setFinalPickBy(PickBy.PLAYER);
            session.setFinalWaitingPickerNick("");
            session.setTvPhase(TvPhase.FINAL_ASKING);
            session.setRoundState(RoundState.READING);
            return true;
        }
    }

    private boolean hasCurrentFinalPlayer(QuizSession session) {
        if (session.getGameMode() != GameMode.FINAL) return false;
        String cur = session.getFinalCurrentNick();
        return cur != null && !cur.isBlank();
    }

    private long aliveFinalistsCount(QuizSession session) {
        return session.getFinalNicks().stream()
                .map(String::trim)
                .filter(n -> !n.isEmpty())
                .map(session::getParticipant)
                .filter(p -> p != null && p.getLives() > 0)
                .count();
    }

    private String computeWinnerNick(QuizSession session) {
        return session.getFinalNicks().stream()
                .filter(session::hasNick)
                .max(Comparator
                        .comparingInt((String n) -> session.getParticipant(n).getPoints())
                        .thenComparing(n -> n))
                .orElse("");
    }
}
