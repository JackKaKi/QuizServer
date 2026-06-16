package pl.kinga.quiz.service;

import org.springframework.stereotype.Service;
import pl.kinga.quiz.model.GameMode;
import pl.kinga.quiz.model.Participant;
import pl.kinga.quiz.model.QuizSession;
import pl.kinga.quiz.model.RoundState;
import pl.kinga.quiz.model.TvPhase;

import java.util.List;

@Service
public class QuickBallEngine {

    public boolean start(QuizSession session) {
        synchronized (session) {
            if (!session.isGameStarted()) return false;
            List<String> order = session.getNickOrder();
            if (order.isEmpty()) return false;

            session.setGameMode(GameMode.QUICK_BALL);
            session.setTvPhase(TvPhase.QUICK_BALL);
            session.setRoundState(RoundState.READING);
            session.setQuickIndex(1);
            session.setQuickCurrentNick(order.get(0));
            return true;
        }
    }

    public boolean keepLife(QuizSession session) {
        synchronized (session) {
            if (!isActiveQuickBall(session)) return false;
            return advance(session);
        }
    }

    public boolean loseLife(QuizSession session) {
        synchronized (session) {
            if (!isActiveQuickBall(session)) return false;

            Participant p = session.getParticipant(session.getQuickCurrentNick());
            if (p == null) return false;

            p.setLives(p.getLives() - 1);
            if (p.getLives() <= 0) session.banAndRemove(session.getQuickCurrentNick());

            return advance(session);
        }
    }

    public boolean gainLife(QuizSession session) {
        synchronized (session) {
            if (!isActiveQuickBall(session)) return false;

            Participant p = session.getParticipant(session.getQuickCurrentNick());
            if (p == null) return false;

            if (p.getLives() < Participant.STARTING_LIVES) p.setLives(p.getLives() + 1);

            return advance(session);
        }
    }

    private boolean isActiveQuickBall(QuizSession session) {
        return session.getGameMode() == GameMode.QUICK_BALL
                && session.getQuickCurrentNick() != null
                && !session.getQuickCurrentNick().isBlank();
    }

    private boolean advance(QuizSession session) {
        List<String> order = session.getNickOrder();
        if (order.isEmpty()) {
            session.setQuickCurrentNick("");
            session.setRoundState(RoundState.IDLE);
            session.setTvPhase(TvPhase.SCORES);
            return false;
        }

        int idx = session.getQuickIndex();
        if (idx >= order.size()) idx = 0;

        session.setQuickCurrentNick(order.get(idx));
        session.setQuickIndex(idx + 1);
        session.setTvPhase(TvPhase.QUICK_BALL);
        session.setRoundState(RoundState.READING);
        return true;
    }
}
