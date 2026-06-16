package pl.kinga.quiz.service;

import org.springframework.stereotype.Service;
import pl.kinga.quiz.model.GameMode;
import pl.kinga.quiz.model.Participant;
import pl.kinga.quiz.model.PickBy;
import pl.kinga.quiz.model.QuizSession;
import pl.kinga.quiz.model.RoundState;
import pl.kinga.quiz.model.StartRule;
import pl.kinga.quiz.model.TvPhase;

import java.util.List;

@Service
public class ChainEngine {

    public static final int MIN_PARTICIPANTS = 3;

    public boolean start(QuizSession session, StartRule rule) {
        synchronized (session) {
            if (!session.isGameStarted()) return false;
            if (session.size() < MIN_PARTICIPANTS) return false;

            session.setGameMode(GameMode.CHAIN);

            int target = (rule == StartRule.MAX_POINTS)
                    ? session.getParticipants().stream().mapToInt(Participant::getPoints).max().orElse(0)
                    : session.getParticipants().stream().mapToInt(Participant::getPoints).min().orElse(0);

            List<String> candidates = session.getParticipants().stream()
                    .filter(p -> p.getPoints() == target)
                    .map(Participant::getNick)
                    .sorted()
                    .toList();

            session.setChainTieCandidates(candidates);
            session.setChainCurrentNick("");
            session.setChainWaitingPickerNick("");

            if (candidates.size() == 1) {
                session.setChainCurrentNick(candidates.get(0));
                session.setTvPhase(TvPhase.CHAIN_ASKING);
            } else {
                session.setTvPhase(TvPhase.CHAIN_PICK_TIE);
            }

            session.setRoundState(RoundState.READING);
            return true;
        }
    }

    public boolean pickStarter(QuizSession session, String nick) {
        synchronized (session) {
            if (session.getGameMode() != GameMode.CHAIN) return false;
            if (session.getTvPhase() != TvPhase.CHAIN_PICK_TIE) return false;
            if (nick == null) return false;

            nick = nick.trim();
            if (!session.getChainTieCandidates().contains(nick)) return false;

            session.setChainCurrentNick(nick);
            session.setChainTieCandidates(List.of());
            session.setTvPhase(TvPhase.CHAIN_ASKING);
            session.setRoundState(RoundState.READING);
            return true;
        }
    }

    public boolean answerCorrect(QuizSession session) {
        synchronized (session) {
            if (!hasCurrentChainPlayer(session)) return false;

            session.setChainPickBy(PickBy.PLAYER);
            session.setChainWaitingPickerNick(session.getChainCurrentNick());
            session.setTvPhase(TvPhase.CHAIN_WAITING_PICK);
            session.setRoundState(RoundState.IDLE);
            return true;
        }
    }

    public boolean answerCorrectGainLife(QuizSession session) {
        synchronized (session) {
            if (!hasCurrentChainPlayer(session)) return false;

            Participant p = session.getParticipant(session.getChainCurrentNick());
            if (p == null) return false;

            if (p.getLives() < Participant.STARTING_LIVES) p.setLives(p.getLives() + 1);

            session.setChainPickBy(PickBy.PLAYER);
            session.setChainWaitingPickerNick(session.getChainCurrentNick());
            session.setTvPhase(TvPhase.CHAIN_WAITING_PICK);
            session.setRoundState(RoundState.IDLE);
            return true;
        }
    }

    public boolean answerWrong(QuizSession session) {
        synchronized (session) {
            if (!hasCurrentChainPlayer(session)) return false;

            Participant p = session.getParticipant(session.getChainCurrentNick());
            if (p == null) return false;

            p.setLives(p.getLives() - 1);
            boolean eliminated = p.getLives() <= 0;
            if (eliminated) session.banAndRemove(session.getChainCurrentNick());

            if (session.size() <= MIN_PARTICIPANTS) {
                session.setTvPhase(TvPhase.CHAIN_FINAL_READY);
                session.setChainWaitingPickerNick("");
                session.setRoundState(RoundState.IDLE);
                return true;
            }

            if (eliminated) {
                session.setChainPickBy(PickBy.MASTER);
                session.setChainWaitingPickerNick("");
            } else {
                session.setChainPickBy(PickBy.PLAYER);
                session.setChainWaitingPickerNick(session.getChainCurrentNick());
            }

            session.setTvPhase(TvPhase.CHAIN_WAITING_PICK);
            session.setRoundState(RoundState.IDLE);
            return true;
        }
    }

    public boolean playerPickNext(QuizSession session, String pickerNick, String nextNick) {
        synchronized (session) {
            if (session.getGameMode() != GameMode.CHAIN) return false;
            if (session.getTvPhase() != TvPhase.CHAIN_WAITING_PICK) return false;
            if (session.getChainPickBy() != PickBy.PLAYER) return false;
            if (pickerNick == null || nextNick == null) return false;

            pickerNick = pickerNick.trim();
            nextNick = nextNick.trim();

            if (!pickerNick.equals(session.getChainWaitingPickerNick())) return false;
            if (pickerNick.equals(nextNick)) return false;
            if (!session.hasNick(nextNick)) return false;

            session.setChainCurrentNick(nextNick);
            session.setChainWaitingPickerNick("");
            session.setTvPhase(TvPhase.CHAIN_ASKING);
            session.setRoundState(RoundState.READING);
            return true;
        }
    }

    public boolean masterPickNext(QuizSession session, String nextNick) {
        synchronized (session) {
            if (session.getGameMode() != GameMode.CHAIN) return false;
            if (session.getTvPhase() != TvPhase.CHAIN_WAITING_PICK) return false;
            if (session.getChainPickBy() != PickBy.MASTER) return false;
            if (nextNick == null) return false;

            nextNick = nextNick.trim();
            if (!session.hasNick(nextNick)) return false;

            session.setChainCurrentNick(nextNick);
            session.setChainPickBy(PickBy.PLAYER);
            session.setChainWaitingPickerNick("");
            session.setTvPhase(TvPhase.CHAIN_ASKING);
            session.setRoundState(RoundState.READING);
            return true;
        }
    }

    private boolean hasCurrentChainPlayer(QuizSession session) {
        if (session.getGameMode() != GameMode.CHAIN) return false;
        String cur = session.getChainCurrentNick();
        return cur != null && !cur.isBlank();
    }
}
