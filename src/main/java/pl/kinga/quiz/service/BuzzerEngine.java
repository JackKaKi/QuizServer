package pl.kinga.quiz.service;

import org.springframework.stereotype.Service;
import pl.kinga.quiz.model.Participant;
import pl.kinga.quiz.model.QuizSession;
import pl.kinga.quiz.model.RoundState;
import pl.kinga.quiz.model.TvPhase;

@Service
public class BuzzerEngine {

    public void startRound(QuizSession session, String question) {
        synchronized (session) {
            session.incrementRoundId();
            session.setRoundState(RoundState.READING);
            session.setQuestion(question);
            session.setFirstBuzzNick(null);
            session.setTvPhase(TvPhase.READING);
            session.setAwardedThisRound(false);
        }
    }

    public void openBuzzers(QuizSession session) {
        synchronized (session) {
            session.setRoundState(RoundState.BUZZ_OPEN);
            session.setFirstBuzzNick(null);
            session.setTvPhase(TvPhase.BUZZ_OPEN);
            session.setAwardedThisRound(false);
            session.setBuzzOpenAt(System.currentTimeMillis() + QuizSession.BUZZ_OPEN_DELAY_MS);
        }
    }

    public boolean buzz(QuizSession session, String nick) {
        synchronized (session) {
            if (session.getRoundState() != RoundState.BUZZ_OPEN) return false;
            if (System.currentTimeMillis() < session.getBuzzOpenAt()) return false;
            if (nick == null) return false;

            nick = nick.trim();
            if (!session.hasNick(nick)) return false;
            if (session.getFirstBuzzNick() != null) return false;

            session.setFirstBuzzNick(nick);
            session.setRoundState(RoundState.BUZZ_LOCKED);
            session.setTvPhase(TvPhase.ANSWERING);
            return true;
        }
    }

    public boolean awardPoints(QuizSession session, int points) {
        synchronized (session) {
            String winner = session.getFirstBuzzNick();
            if (winner == null || winner.isBlank()) return false;

            Participant p = session.getParticipant(winner);
            if (p == null) return false;

            p.setPoints(p.getPoints() + points);
            session.recordAward(winner, points);
            session.setTvPhase(TvPhase.SCORES);
            session.setRoundState(RoundState.IDLE);
            return true;
        }
    }
}
