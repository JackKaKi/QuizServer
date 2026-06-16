package pl.kinga.quiz.model;

public enum GameMode {
    NONE("—"),
    QUICK_BALL("1. Szybka piłka"),
    FIRST_BUZZ("2. Kto pierwszy ten lepszy"),
    CHAIN("3. Łańcuszek"),
    FINAL("4. Finał");

    private final String label;

    GameMode(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}
