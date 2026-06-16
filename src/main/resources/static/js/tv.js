const REFRESH_INTERVAL_MS = 700;
const ELIM_OVERLAY_MIN_MS = 4500;
const FALLBACK_FINALIST_COUNT = 3;

let prevByNick = new Map();

let quickElimNick = "";
let quickElimMinUntil = 0;
let quickElimActive = false;

let chainElimNick = "";
let chainElimMinUntil = 0;
let chainElimActive = false;

let finalElimNick = "";
let finalElimMinUntil = 0;
let finalElimActive = false;

function nickOf(p) {
    return String(p?.nick || "").trim();
}

function updatePrevMap(participants) {
    prevByNick = new Map((participants || []).map(p => [nickOf(p), { lives: p.lives, points: p.points }]));
}

function detectEliminations(prevMap, nowParticipants) {
    const nowMap = new Map((nowParticipants || []).map(p => [nickOf(p), p]));
    const eliminated = [];

    prevMap.forEach((prevP, n) => {
        if (!n) return;
        const prevLives = Number(prevP?.lives ?? 0);
        const nowP = nowMap.get(n);
        const nowLives = nowP ? Number(nowP.lives ?? 0) : 0;
        if (prevLives > 0 && (!nowP || nowLives <= 0)) eliminated.push(n);
    });

    return eliminated;
}

function countAliveFromPrev(prevMap) {
    let c = 0;
    prevMap.forEach(v => { if (Number(v?.lives ?? 0) > 0) c++; });
    return c;
}

function countAliveNow(participants) {
    return (participants || []).reduce((acc, p) => acc + ((Number(p?.lives ?? 0) > 0) ? 1 : 0), 0);
}

function renderRanking(participants) {
    const rankEl = byId("rankingBody");
    rankEl.innerHTML = "";
    participants.forEach((p, i) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `<td>${i + 1}</td><td>${escapeHtml(p.nick)}</td><td class="ptsCol">${p.points}</td>`;
        rankEl.appendChild(tr);
    });
}

function showView(view) {
    byId("joinView").style.display   = (view === "join")   ? "block" : "none";
    byId("bannerView").style.display = (view === "banner") ? "flex"  : "none";
    byId("scoresView").style.display = (view === "scores") ? "block" : "none";
}

function setEndedHeadline(showIt) {
    byId("endedHeadline").classList.toggle("show", !!showIt);
}

function renderFinalIntro(finalNicks) {
    const row = byId("finalistsRow");
    if (!row) return;
    row.innerHTML = "";
    (finalNicks || []).forEach(n => {
        const span = document.createElement("span");
        span.className = "finalistPill";
        span.textContent = n;
        row.appendChild(span);
    });
}

function renderFinalPickScores(finalPlayers) {
    const body = byId("finalPickScoresBody");
    if (!body) return;

    const arr = (finalPlayers || []).slice().sort((a, b) => {
        const pa = Number(a.points || 0);
        const pb = Number(b.points || 0);
        if (pb !== pa) return pb - pa;
        return String(a.nick || "").localeCompare(String(b.nick || ""), "pl");
    });

    body.innerHTML = "";
    arr.forEach((p, i) => {
        const lives = Number(p.lives ?? 0);
        const lifeText = (lives > 0) ? `❤ ${lives}` : "💀 0";

        const tr = document.createElement("tr");
        if (lives <= 0) tr.style.opacity = "0.55";
        tr.innerHTML = `<td>${i + 1}</td>
                        <td>${escapeHtml(p.nick)}</td>
                        <td class="ptsCol">${Number(p.points || 0)}</td>
                        <td class="lifeCol">${lifeText}</td>`;
        body.appendChild(tr);
    });
}

function hideAllOverlays() {
    ["winnerGif", "looserGif", "looser2Gif", "looser3Gif", "buzzerGif", "finalGif", "finalIntroBox", "finalPickScoresBox"]
        .forEach(id => {
            const el = byId(id);
            if (el) el.style.display = "none";
        });
}

function detectAndTrackEliminations(state, participants) {
    if (!state.gameStarted) return;

    const gameMode = (state.gameMode || "NONE").trim();
    const tvPhase = (state.tvPhase || "JOIN").trim();
    const prevAlive = countAliveFromPrev(prevByNick);
    const nowAlive = countAliveNow(participants);

    if (gameMode === "QUICK_BALL" && tvPhase === "QUICK_BALL") {
        const eliminated = detectEliminations(prevByNick, participants);
        if (eliminated.length > 0) {
            quickElimNick = eliminated[0];
            quickElimActive = true;
            quickElimMinUntil = Date.now() + ELIM_OVERLAY_MIN_MS;
        }
    }

    if (gameMode === "CHAIN" && prevAlive === 4 && nowAlive === 3) {
        const eliminated = detectEliminations(prevByNick, participants);
        if (eliminated.length > 0) {
            chainElimNick = eliminated[0];
            chainElimActive = true;
            chainElimMinUntil = Date.now() + ELIM_OVERLAY_MIN_MS;
        }
    }

    if (gameMode === "FINAL" && tvPhase !== "FINAL_WINNER" && prevAlive === 3 && nowAlive === 2) {
        const eliminated = detectEliminations(prevByNick, participants);
        if (eliminated.length > 0) {
            finalElimNick = eliminated[0];
            finalElimActive = true;
            finalElimMinUntil = Date.now() + ELIM_OVERLAY_MIN_MS;
        }
    }

    if (tvPhase === "FINAL_WINNER") {
        finalElimActive = false;
        finalElimNick = "";
    }
}

function renderJoinView(state, participants) {
    showView("join");
    byId("code").textContent = state.code;
    byId("status").textContent = "Dołączajcie do sesji…";
    byId("count").textContent = participants.length;

    const listEl = byId("joinedList");
    listEl.innerHTML = "";
    if (participants.length === 0) {
        listEl.innerHTML = `<li class="list-group-item bg-transparent text-white-50 border-secondary">Czekamy na uczestników…</li>`;
    } else {
        participants.forEach(p => {
            const li = document.createElement("li");
            li.className = "list-group-item bg-transparent text-white border-secondary d-flex justify-content-between";
            li.innerHTML = `<span>${escapeHtml(p.nick)}</span><span class="text-white-50">${p.points} pkt</span>`;
            listEl.appendChild(li);
        });
    }
    setEndedHeadline(false);
}

function renderInactiveView() {
    showView("join");
    byId("code").textContent = "—";
    byId("status").textContent = "Admin musi utworzyć sesję.";
    byId("count").textContent = "0";
    byId("joinedList").innerHTML =
        `<li class="list-group-item bg-transparent text-white-50 border-secondary">Brak sesji</li>`;
    setEndedHeadline(false);
}

function renderFinalWinner(state, banner, hint, modePill) {
    setEndedHeadline(false);
    showView("banner");
    const w = (state.finalWinnerNick || "").trim() || "—";
    banner.textContent = `WYGRAŁ: ${w} 🏆`;
    hint.textContent = "Koniec finału!";
    modePill.style.display = "none";
    byId("winnerGif").style.display = "inline-block";
}

function renderScores(state, participants) {
    showView("scores");
    renderRanking(participants);
    setEndedHeadline(Number(state.modeEndedId || 0) > 0);
}

function renderModeChanged(state, participants, banner, hint, modePill) {
    const gameMode = (state.gameMode || "NONE").trim();
    if (gameMode !== "FINAL") {
        banner.textContent = "Zmiana trybu gry";
        hint.textContent = "";
        return;
    }

    banner.textContent = "FINAŁ!";
    hint.textContent = "";
    modePill.style.display = "none";

    const finalNicks = (state.finalNicks || []).map(x => String(x).trim()).filter(Boolean);
    const fallbackNicks = (participants || [])
        .slice()
        .sort((a, b) => Number(b.points || 0) - Number(a.points || 0))
        .slice(0, FALLBACK_FINALIST_COUNT)
        .map(p => String(p.nick || "").trim())
        .filter(Boolean);

    const nicksToShow = (finalNicks.length === FALLBACK_FINALIST_COUNT) ? finalNicks : fallbackNicks;

    const introBox = byId("finalIntroBox");
    if (introBox) {
        renderFinalIntro(nicksToShow);
        introBox.style.display = "block";
    }
    byId("finalGif").style.display = "inline-block";
}

function renderQuickBallPhase(state, banner, hint) {
    const who = (state.quickCurrentNick || "").trim() || "—";

    if (quickElimActive) {
        banner.textContent = `ODPADŁ: ${quickElimNick} 💀`;
        hint.textContent = "Szybka piłka";
        byId("looserGif").style.display = "inline-block";

        if (Date.now() > quickElimMinUntil && who !== "—" && who !== quickElimNick) {
            quickElimActive = false;
            quickElimNick = "";
        }
        return true;
    }

    banner.textContent = `Odpowiada: ${who}`;
    hint.textContent = "Master ocenia odpowiedź (serduszka)";
    return false;
}

function renderChainPhase(tvPhase, state, banner, hint) {
    if (tvPhase === "CHAIN_PICK_TIE") {
        banner.textContent = "Remis punktów";
        hint.textContent = "Master wybiera startera";
        return;
    }
    if (tvPhase === "CHAIN_ASKING") {
        banner.textContent = `Odpowiada: ${(state.chainCurrentNick || "").trim() || "—"}`;
        hint.textContent = "Po odpowiedzi wybierany jest kolejny gracz";
        return;
    }
    if (tvPhase === "CHAIN_WAITING_PICK") {
        const picker = (state.chainWaitingPickerNick || "").trim();
        if ((state.chainPickBy || "").trim() === "MASTER") {
            banner.textContent = "Master wybiera następną osobę…";
            hint.textContent = "";
        } else {
            banner.textContent = "Oczekiwanie na wskazanie osoby…";
            hint.textContent = picker ? `Wskazuje: ${picker}` : "";
        }
        return;
    }
    if (tvPhase === "CHAIN_FINAL_READY") {
        banner.textContent = "Zostało 3 graczy!";
        hint.textContent = "Czas na finał";
    }
}

function renderFinalWaitingPick(state, banner, hint, participants) {
    const picker = (state.finalWaitingPickerNick || "").trim();
    const pickBy = (state.finalPickBy || "").trim();

    if (pickBy === "MASTER") {
        banner.textContent = "FINAŁ — master wybiera następną osobę…";
        hint.textContent = "";
        return;
    }

    banner.textContent = "FINAŁ — wybór następnej osoby";
    hint.textContent = picker ? `Wskazuje: ${picker}` : "";

    const finalPickScoresBox = byId("finalPickScoresBox");
    if (!finalPickScoresBox) return;

    finalPickScoresBox.style.display = "block";
    const finalNicks = (state.finalNicks || []).map(x => String(x).trim()).filter(Boolean);
    const finalPlayers = (finalNicks.length > 0)
        ? (participants || []).filter(p => finalNicks.includes(String(p.nick || "").trim()))
        : (participants || []);
    renderFinalPickScores(finalPlayers);
}

function renderFinalPhase(tvPhase, state, banner, hint, participants) {
    if (tvPhase === "FINAL_PICK_TIE") {
        banner.textContent = "Remis punktów";
        hint.textContent = "Master wybiera startera finału";
        return;
    }
    if (tvPhase === "FINAL_ASKING") {
        banner.textContent = `FINAŁ — odpowiada: ${(state.finalCurrentNick || "").trim() || "—"}`;
        hint.textContent = "Po ocenie wybierany jest kolejny gracz";
        return;
    }
    if (tvPhase === "FINAL_WAITING_PICK") {
        renderFinalWaitingPick(state, banner, hint, participants);
    }
}

function render(state) {
    hideAllOverlays();

    if (!state || !state.active) {
        renderInactiveView();
        updatePrevMap([]);
        quickElimActive = chainElimActive = finalElimActive = false;
        return;
    }

    const participants = state.participants || [];
    const modeLabel = (state.gameModeLabel || "—").trim();
    const gameMode = (state.gameMode || "NONE").trim();
    const tvPhase = (state.tvPhase || "JOIN").trim();

    detectAndTrackEliminations(state, participants);

    const banner = byId("bannerText");
    const hint = byId("bannerHint");
    const modePill = byId("modePill");

    if (!state.gameStarted) {
        renderJoinView(state, participants);
        updatePrevMap(participants);
        return;
    }

    if (tvPhase === "FINAL_WINNER") {
        renderFinalWinner(state, banner, hint, modePill);
        updatePrevMap(participants);
        return;
    }

    if (tvPhase === "SCORES") {
        renderScores(state, participants);
        updatePrevMap(participants);
        return;
    }

    setEndedHeadline(false);
    showView("banner");

    hint.textContent = "";
    if (modeLabel && modeLabel !== "—") {
        modePill.style.display = "inline-block";
        modePill.textContent = "Tryb gry: " + modeLabel;
    } else {
        modePill.style.display = "none";
    }

    if (chainElimActive && gameMode === "CHAIN") {
        banner.textContent = `ODPADŁ: ${chainElimNick} 💀`;
        hint.textContent = "Łańcuszek";
        byId("looser2Gif").style.display = "inline-block";
        if (Date.now() > chainElimMinUntil) {
            chainElimActive = false;
            chainElimNick = "";
        } else {
            updatePrevMap(participants);
            return;
        }
    }

    if (finalElimActive && gameMode === "FINAL") {
        banner.textContent = `ODPADŁ: ${finalElimNick} 💀`;
        hint.textContent = "Finał";
        byId("looser3Gif").style.display = "inline-block";
        if (Date.now() > finalElimMinUntil) {
            finalElimActive = false;
            finalElimNick = "";
        } else {
            updatePrevMap(participants);
            return;
        }
    }

    if (tvPhase === "STARTING") {
        banner.textContent = "Zaczynamy grę!";
        updatePrevMap(participants);
        return;
    }

    if (tvPhase === "MODE_CHANGED") {
        renderModeChanged(state, participants, banner, hint, modePill);
        updatePrevMap(participants);
        return;
    }

    if (tvPhase === "READING") {
        banner.textContent = "Master gry zadaje pytanie…";
        updatePrevMap(participants);
        return;
    }
    if (tvPhase === "BUZZ_OPEN") {
        banner.textContent = "Klikajcie w buzzer!";
        hint.textContent = "Kto pierwszy, ten odpowiada";
        byId("buzzerGif").style.display = "inline-block";
        updatePrevMap(participants);
        return;
    }
    if (tvPhase === "ANSWERING") {
        banner.textContent = `Na pytanie odpowiada: ${(state.firstBuzzNick || "").trim() || "—"}`;
        updatePrevMap(participants);
        return;
    }

    if (tvPhase === "QUICK_BALL") {
        renderQuickBallPhase(state, banner, hint);
        updatePrevMap(participants);
        return;
    }

    if (tvPhase.startsWith("CHAIN_")) {
        renderChainPhase(tvPhase, state, banner, hint);
        updatePrevMap(participants);
        return;
    }

    if (tvPhase.startsWith("FINAL_")) {
        renderFinalPhase(tvPhase, state, banner, hint, participants);
        updatePrevMap(participants);
        return;
    }

    banner.textContent = "—";
    updatePrevMap(participants);
}

async function refresh() {
    try {
        const state = await apiState();
        render(state);
    } catch (e) {}
}

refresh();
setInterval(refresh, REFRESH_INTERVAL_MS);
