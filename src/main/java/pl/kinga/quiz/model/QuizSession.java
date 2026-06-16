package pl.kinga.quiz.model;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

public class QuizSession {

    public static final long BUZZ_OPEN_DELAY_MS = 1200;

    private final String code;
    private final Instant createdAt = Instant.now();

    private boolean active = true;
    private boolean gameStarted = false;
    private GameMode gameMode = GameMode.NONE;
    private TvPhase tvPhase = TvPhase.JOIN;
    private RoundState roundState = RoundState.IDLE;

    private final Map<String, Participant> participantsByNick = new LinkedHashMap<>();
    private final Set<String> bannedNicks = new HashSet<>();

    private long roundId = 0;
    private String question = "";
    private String firstBuzzNick = null;
    private long buzzOpenAt = 0L;

    private long modeEndedId = 0;
    private String modeEndedLabel = "";

    private long awardId = 0;
    private String lastAwardNick = "";
    private int lastAwardPoints = 0;
    private boolean awardedThisRound = false;
    private long lastAwardRoundId = 0;

    private int quickIndex = 0;
    private String quickCurrentNick = "";

    private PickBy chainPickBy = PickBy.PLAYER;
    private String chainCurrentNick = "";
    private String chainWaitingPickerNick = "";
    private List<String> chainTieCandidates = List.of();

    private PickBy finalPickBy = PickBy.PLAYER;
    private String finalCurrentNick = "";
    private String finalWaitingPickerNick = "";
    private List<String> finalTieCandidates = List.of();
    private List<String> finalNicks = List.of();
    private String finalWinnerNick = "";

    public QuizSession(String code) {
        this.code = code;
    }

    public String getCode() { return code; }
    public Instant getCreatedAt() { return createdAt; }

    public synchronized boolean isActive() { return active; }
    public synchronized void setActive(boolean active) { this.active = active; }

    public synchronized boolean isGameStarted() { return gameStarted; }

    public synchronized void startGame() {
        gameStarted = true;
        roundState = RoundState.READING;
        tvPhase = TvPhase.STARTING;
    }

    public synchronized boolean addParticipant(String nick) {
        if (gameStarted || !active || nick == null) return false;

        nick = nick.trim();
        if (nick.isEmpty()) return false;
        if (bannedNicks.contains(nick)) return false;
        if (participantsByNick.containsKey(nick)) return false;

        participantsByNick.put(nick, new Participant(nick));
        return true;
    }

    public synchronized void banAndRemove(String nick) {
        if (nick == null) return;
        participantsByNick.remove(nick);
        bannedNicks.add(nick);
    }

    public synchronized Participant getParticipant(String nick) {
        if (nick == null) return null;
        return participantsByNick.get(nick.trim());
    }

    public synchronized Collection<Participant> getParticipants() {
        return participantsByNick.values();
    }

    public synchronized List<String> getNickOrder() {
        return new ArrayList<>(participantsByNick.keySet());
    }

    public synchronized boolean hasNick(String nick) {
        return nick != null && participantsByNick.containsKey(nick.trim());
    }

    public synchronized int size() {
        return participantsByNick.size();
    }

    public synchronized void resetPoints() {
        for (Participant p : participantsByNick.values()) p.setPoints(0);
    }

    public synchronized void resetLives() {
        for (Participant p : participantsByNick.values()) p.setLives(Participant.STARTING_LIVES);
    }

    public synchronized GameMode getGameMode() { return gameMode; }

    public synchronized void setGameMode(GameMode mode) {
        if (mode == null) mode = GameMode.NONE;
        this.gameMode = mode;

        modeEndedId = 0;
        modeEndedLabel = "";

        firstBuzzNick = null;
        question = "";
        awardedThisRound = false;

        quickCurrentNick = "";
        quickIndex = 0;

        chainPickBy = PickBy.PLAYER;
        chainCurrentNick = "";
        chainWaitingPickerNick = "";
        chainTieCandidates = List.of();

        finalPickBy = PickBy.PLAYER;
        finalCurrentNick = "";
        finalWaitingPickerNick = "";
        finalTieCandidates = List.of();
        finalNicks = List.of();
        finalWinnerNick = "";

        resetLives();

        tvPhase = TvPhase.MODE_CHANGED;
        roundState = RoundState.IDLE;
    }

    public synchronized void endCurrentModeToScores() {
        modeEndedId++;
        modeEndedLabel = (gameMode == null) ? "—" : gameMode.getLabel();

        tvPhase = TvPhase.SCORES;
        roundState = RoundState.IDLE;

        firstBuzzNick = null;
        question = "";
        awardedThisRound = false;
    }

    public synchronized RoundState getRoundState() { return roundState; }
    public synchronized void setRoundState(RoundState rs) { this.roundState = rs; }

    public synchronized TvPhase getTvPhase() { return tvPhase; }
    public synchronized void setTvPhase(TvPhase phase) { this.tvPhase = phase; }

    public synchronized long getRoundId() { return roundId; }
    public synchronized void incrementRoundId() { roundId++; }

    public synchronized String getQuestion() { return question; }
    public synchronized void setQuestion(String q) { this.question = (q == null) ? "" : q.trim(); }

    public synchronized String getFirstBuzzNick() { return firstBuzzNick; }
    public synchronized void setFirstBuzzNick(String nick) { this.firstBuzzNick = nick; }

    public synchronized long getBuzzOpenAt() { return buzzOpenAt; }
    public synchronized void setBuzzOpenAt(long ts) { this.buzzOpenAt = ts; }

    public synchronized boolean isAwardedThisRound() { return awardedThisRound; }
    public synchronized void setAwardedThisRound(boolean v) { this.awardedThisRound = v; }

    public synchronized long getAwardId() { return awardId; }
    public synchronized String getLastAwardNick() { return lastAwardNick; }
    public synchronized int getLastAwardPoints() { return lastAwardPoints; }
    public synchronized long getLastAwardRoundId() { return lastAwardRoundId; }

    public synchronized void recordAward(String nick, int points) {
        awardId++;
        lastAwardNick = nick;
        lastAwardPoints = points;
        lastAwardRoundId = roundId;
        awardedThisRound = true;
    }

    public synchronized long getModeEndedId() { return modeEndedId; }
    public synchronized String getModeEndedLabel() { return modeEndedLabel; }

    public synchronized String getQuickCurrentNick() { return quickCurrentNick; }
    public synchronized void setQuickCurrentNick(String nick) { this.quickCurrentNick = nick; }

    public synchronized int getQuickIndex() { return quickIndex; }
    public synchronized void setQuickIndex(int i) { this.quickIndex = i; }

    public synchronized PickBy getChainPickBy() { return chainPickBy; }
    public synchronized void setChainPickBy(PickBy pickBy) { this.chainPickBy = pickBy; }

    public synchronized String getChainCurrentNick() { return chainCurrentNick; }
    public synchronized void setChainCurrentNick(String nick) { this.chainCurrentNick = nick; }

    public synchronized String getChainWaitingPickerNick() { return chainWaitingPickerNick; }
    public synchronized void setChainWaitingPickerNick(String nick) { this.chainWaitingPickerNick = nick; }

    public synchronized List<String> getChainTieCandidates() { return chainTieCandidates; }
    public synchronized void setChainTieCandidates(List<String> candidates) { this.chainTieCandidates = candidates; }

    public synchronized PickBy getFinalPickBy() { return finalPickBy; }
    public synchronized void setFinalPickBy(PickBy pickBy) { this.finalPickBy = pickBy; }

    public synchronized String getFinalCurrentNick() { return finalCurrentNick; }
    public synchronized void setFinalCurrentNick(String nick) { this.finalCurrentNick = nick; }

    public synchronized String getFinalWaitingPickerNick() { return finalWaitingPickerNick; }
    public synchronized void setFinalWaitingPickerNick(String nick) { this.finalWaitingPickerNick = nick; }

    public synchronized List<String> getFinalTieCandidates() { return finalTieCandidates; }
    public synchronized void setFinalTieCandidates(List<String> candidates) { this.finalTieCandidates = candidates; }

    public synchronized List<String> getFinalNicks() { return finalNicks; }
    public synchronized void setFinalNicks(List<String> nicks) { this.finalNicks = nicks; }

    public synchronized String getFinalWinnerNick() { return finalWinnerNick; }
    public synchronized void setFinalWinnerNick(String nick) { this.finalWinnerNick = nick; }
}
