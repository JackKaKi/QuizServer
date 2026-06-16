package pl.kinga.quiz.service;

import org.springframework.stereotype.Service;
import pl.kinga.quiz.model.QuizSession;

import java.security.SecureRandom;

@Service
public class SessionService {

    private static final int CODE_LENGTH = 6;
    private static final String CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private final SecureRandom random = new SecureRandom();
    private volatile QuizSession currentSession;

    public synchronized QuizSession startNewSession() {
        currentSession = new QuizSession(generateCode());
        return currentSession;
    }

    public QuizSession getCurrentSession() {
        return currentSession;
    }

    private String generateCode() {
        StringBuilder sb = new StringBuilder(CODE_LENGTH);
        for (int i = 0; i < CODE_LENGTH; i++) {
            sb.append(CODE_ALPHABET.charAt(random.nextInt(CODE_ALPHABET.length())));
        }
        return sb.toString();
    }
}
