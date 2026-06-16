package pl.kinga.quiz.api;

import pl.kinga.quiz.model.QuizSession;
import pl.kinga.quiz.service.SessionService;

final class ActiveSessions {

    private ActiveSessions() {}

    static QuizSession requireActive(SessionService sessionService) {
        QuizSession s = sessionService.getCurrentSession();
        if (s == null || !s.isActive()) {
            throw new NoActiveSessionException("Brak sesji");
        }
        return s;
    }
}
