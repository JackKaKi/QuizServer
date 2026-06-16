package pl.kinga.quiz.model;

public class Participant {

    public static final int STARTING_LIVES = 3;

    private final String nick;
    private int points = 0;
    private int lives = STARTING_LIVES;

    public Participant(String nick) {
        this.nick = nick;
    }

    public String getNick() { return nick; }

    public int getPoints() { return points; }
    public void setPoints(int points) { this.points = points; }

    public int getLives() { return lives; }
    public void setLives(int lives) { this.lives = Math.max(0, lives); }
}
