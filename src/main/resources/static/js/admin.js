const REFRESH_INTERVAL_MS = 700;
const AWARD_POINTS = [0, 10, 50];

let localModeSelection = null;
let localModeTouched = false;
let initializedFromServerOnce = false;

function setRoundBadge(rs) {
    const el = byId("roundState");
    el.textContent = rs;
    el.className = "badge ";
    if (rs === "READING") el.className += "text-bg-primary";
    else if (rs === "BUZZ_OPEN") el.className += "text-bg-danger";
    else if (rs === "BUZZ_LOCKED") el.className += "text-bg-success";
    else el.className += "text-bg-secondary";
}

function renderAwardButtons() {
    const box = byId("awardButtons");
    box.innerHTML = "";
    AWARD_POINTS.forEach(points => {
        const btn = document.createElement("button");
        btn.className = (points === 0) ? "btn btn-outline-secondary" : "btn btn-outline-success";
        btn.textContent = points + " pkt";
        btn.addEventListener("click", () => award(points));
        box.appendChild(btn);
    });
}

async function createSession() {
    const data = await apiFetch("/api/admin/session/start", { method: "POST" });
    byId("sessionCode").textContent = data.code;
    await refresh();
}

async function startGame() {
    await apiFetch("/api/admin/game/start", { method: "POST" });
    await refresh();
}

async function setMode() {
    const btn = byId("setModeBtn");
    btn.disabled = true;
    setTimeout(() => btn.disabled = false, 800);

    const mode = byId("modeSelect").value;
    await apiFetch("/api/admin/mode", { method: "POST", body: JSON.stringify({ mode }) });

    const box = byId("modeChangedInfo");
    box.classList.remove("d-none");
    setTimeout(() => box.classList.add("d-none"), 1400);

    localModeSelection = mode;
    localModeTouched = true;

    await refresh();
}

async function endMode() {
    await apiFetch("/api/admin/mode/end", { method: "POST" });
    localModeSelection = "NONE";
    localModeTouched = true;
    byId("modeSelect").value = "NONE";
    await refresh();
}

async function startReading() {
    await apiFetch("/api/admin/round/start", { method: "POST", body: JSON.stringify({ question: "" }) });
    await refresh();
}

async function openBuzzers() {
    await apiFetch("/api/admin/buzz/open", { method: "POST" });
    await refresh();
}

async function resetPoints() {
    await apiFetch("/api/admin/session/reset", { method: "POST" });
    await refresh();
}

async function award(points) {
    await apiFetch("/api/admin/award", { method: "POST", body: JSON.stringify({ points }) });
    await refresh();
}

async function quickStart() {
    await apiFetch("/api/admin/quick/start", { method: "POST" });
    await refresh();
}

async function quickKeep() {
    await apiFetch("/api/admin/quick/keep", { method: "POST" });
    await refresh();
}

async function quickLose() {
    await apiFetch("/api/admin/quick/lose", { method: "POST" });
    await refresh();
}

async function quickGain() {
    await apiFetch("/api/admin/quick/gain", { method: "POST" });
    await refresh();
}

async function chainStart() {
    const rule = byId("chainRule").value;
    const r = await apiFetch("/api/admin/chain/start", { method: "POST", body: JSON.stringify({ rule }) });
    if (!r.ok) {
        byId("chainInfo").className = "alert alert-warning mt-3 mb-0";
        byId("chainInfo").textContent = "Nie udało się wystartować łańcuszka.";
    }
    await refresh();
}

async function chainPickStarter(nick) {
    await apiFetch("/api/admin/chain/starter", { method: "POST", body: JSON.stringify({ nick }) });
    await refresh();
}

async function chainCorrect() {
    await apiFetch("/api/admin/chain/correct", { method: "POST" });
    await refresh();
}

async function chainCorrectWithLife() {
    await apiFetch("/api/admin/chain/correct-life", { method: "POST" });
    await refresh();
}

async function chainWrong() {
    await apiFetch("/api/admin/chain/wrong", { method: "POST" });
    await refresh();
}

async function chainMasterPick(nextNick) {
    await apiFetch("/api/admin/chain/pick", { method: "POST", body: JSON.stringify({ nextNick }) });
    await refresh();
}

async function finalStart() {
    const rule = byId("finalRule").value;
    const r = await apiFetch("/api/admin/final/start", { method: "POST", body: JSON.stringify({ rule }) });
    if (!r.ok) {
        byId("finalInfo").className = "alert alert-warning mt-3 mb-0";
        byId("finalInfo").textContent = "Nie udało się wystartować finału.";
    }
    await refresh();
}

async function finalPickStarter(nick) {
    await apiFetch("/api/admin/final/starter", { method: "POST", body: JSON.stringify({ nick }) });
    await refresh();
}

async function finalCorrect(points) {
    await apiFetch("/api/admin/final/correct", { method: "POST", body: JSON.stringify({ points }) });
    await refresh();
}

async function finalWrong() {
    await apiFetch("/api/admin/final/wrong", { method: "POST" });
    await refresh();
}

async function finalMasterPick(nextNick) {
    await apiFetch("/api/admin/final/pick", { method: "POST", body: JSON.stringify({ nextNick }) });
    await refresh();
}

function renderParticipantsAndRanking(active, participants) {
    const listEl = byId("participantsList");
    const rankEl = byId("rankingBody");
    listEl.innerHTML = "";
    rankEl.innerHTML = "";

    if (!active) {
        listEl.innerHTML = `<li class="list-group-item text-muted">Brak aktywnej sesji</li>`;
    } else if (participants.length === 0) {
        listEl.innerHTML = `<li class="list-group-item text-muted">Czekamy na uczestników…</li>`;
    } else {
        participants.forEach(p => {
            const li = document.createElement("li");
            li.className = "list-group-item d-flex justify-content-between align-items-center";
            li.innerHTML = `<span>${escapeHtml(p.nick)}</span>
                <span class="d-flex gap-2 align-items-center">
                  <span class="badge text-bg-secondary">${p.points} pkt</span>
                  <span class="badge text-bg-danger">❤ ${p.lives ?? 3}</span>
                </span>`;
            listEl.appendChild(li);
        });
    }

    participants.forEach((p, idx) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `<td>${idx + 1}</td><td>${escapeHtml(p.nick)}</td><td>${p.points}</td><td>${p.lives ?? 3}</td>`;
        rankEl.appendChild(tr);
    });
}

function resetModeUiAfterEnd() {
    byId("answeringBox")?.classList.add("d-none");
    byId("awardBox")?.classList.add("d-none");

    byId("quickStartBtn")?.classList.remove("d-none");
    byId("quickKeepBtn")?.classList.add("d-none");
    byId("quickLoseBtn")?.classList.add("d-none");
    byId("quickGainBtn")?.classList.add("d-none");

    byId("chainStartBtn")?.classList.remove("d-none");
    byId("chainRule").disabled = false;
    byId("chainCorrectBtn").disabled = true;
    byId("chainWrongBtn").disabled = true;
    byId("chainCorrectLifeBtn").disabled = true;
    byId("chainTieBox")?.classList.add("d-none");
    byId("chainMasterPickCard")?.classList.add("d-none");

    byId("finalStartBtn")?.classList.remove("d-none");
    byId("finalRule").disabled = false;
    byId("finalCorrect10Btn").disabled = true;
    byId("finalCorrect50Btn").disabled = true;
    byId("finalWrongBtn").disabled = true;
    byId("finalTieBox")?.classList.add("d-none");
    byId("finalMasterPickCard")?.classList.add("d-none");
    byId("finalWinnerBox")?.classList.add("d-none");
}

function renderBuzzMode(state) {
    setRoundBadge(state.roundState || "IDLE");
    byId("roundId").textContent = state.roundId ?? 0;

    const winner = (state.firstBuzzNick || "").trim();
    const answeringBox = byId("answeringBox");
    const awardBox = byId("awardBox");

    if ((state.roundState === "BUZZ_LOCKED") && winner.length > 0 && !state.awardedThisRound) {
        byId("answeringNick").textContent = winner;
        answeringBox.classList.remove("d-none");
        awardBox.classList.remove("d-none");
        renderAwardButtons();
    } else {
        answeringBox.classList.add("d-none");
        awardBox.classList.add("d-none");
    }
}

function renderQuickMode(state) {
    byId("quickNick").textContent = (state.quickCurrentNick || "—");

    const running = (state.quickCurrentNick || "").trim().length > 0;
    byId("quickStartBtn").classList.toggle("d-none", running);
    byId("quickKeepBtn").classList.toggle("d-none", !running);
    byId("quickLoseBtn").classList.toggle("d-none", !running);
    byId("quickGainBtn").classList.toggle("d-none", !running);
}

function chainInfoFor(tvPhase, current, waitingPicker, pickBy) {
    if (tvPhase === "CHAIN_PICK_TIE") return { text: "Remis. Wybierz startera.", cls: "alert alert-warning mt-3 mb-0" };
    if (tvPhase === "CHAIN_ASKING") {
        return {
            text: current ? ("Odpowiada teraz: " + current) : "Czekamy na wybór osoby do odpowiedzi…",
            cls: "alert alert-info mt-3 mb-0"
        };
    }
    if (tvPhase === "CHAIN_WAITING_PICK") {
        const text = (pickBy === "PLAYER")
            ? (waitingPicker
                ? ("Czekamy aż " + waitingPicker + " wskaże następną osobę…")
                : "Czekamy aż gracz wskaże następną osobę…")
            : "Czekamy na wybór następnej osoby przez mastera…";
        return { text, cls: "alert alert-secondary mt-3 mb-0" };
    }
    if (tvPhase === "CHAIN_FINAL_READY") {
        return { text: "Zostało 3 graczy — gotowe na finał.", cls: "alert alert-success mt-3 mb-0" };
    }
    return { text: "Tryb aktywny.", cls: "alert alert-info mt-3 mb-0" };
}

function renderChainMode(state) {
    const tv = (state.tvPhase || "").trim();
    const chainStarted = String(state.tvPhase || "").startsWith("CHAIN_");
    byId("chainStartBtn").classList.toggle("d-none", chainStarted);
    byId("chainRule").disabled = chainStarted;

    const current = (state.chainCurrentNick || "").trim();
    const waitingPicker = (state.chainWaitingPickerNick || "").trim();
    const pickBy = (state.chainPickBy || "PLAYER").trim();

    const info = chainInfoFor(tv, current, waitingPicker, pickBy);
    const infoEl = byId("chainInfo");
    infoEl.className = info.cls;
    infoEl.textContent = info.text;

    const tieBox = byId("chainTieBox");
    const tieBtns = byId("chainTieButtons");
    tieBox.classList.toggle("d-none", tv !== "CHAIN_PICK_TIE");
    tieBtns.innerHTML = "";

    if (tv === "CHAIN_PICK_TIE") {
        (state.chainTieCandidates || []).forEach(n => {
            const b = document.createElement("button");
            b.className = "btn btn-outline-warning";
            b.textContent = n;
            b.addEventListener("click", () => chainPickStarter(n));
            tieBtns.appendChild(b);
        });
    }

    const canJudge = (tv === "CHAIN_ASKING" && current.length > 0);
    byId("chainCorrectBtn").disabled = !canJudge;
    byId("chainCorrectLifeBtn").disabled = !canJudge;
    byId("chainWrongBtn").disabled = !canJudge;

    const masterPickCard = byId("chainMasterPickCard");
    const masterPickBtns = byId("chainMasterPickButtons");
    const showMasterPick = tv === "CHAIN_WAITING_PICK" && pickBy === "MASTER";
    masterPickCard.classList.toggle("d-none", !showMasterPick);
    masterPickBtns.innerHTML = "";

    if (showMasterPick) {
        (state.participants || []).forEach(p => {
            const b = document.createElement("button");
            b.className = "btn btn-outline-primary";
            b.textContent = p.nick;
            b.addEventListener("click", () => chainMasterPick(p.nick));
            masterPickBtns.appendChild(b);
        });
    }
}

function finalInfoFor(tvPhase, current, waitingPicker, pickBy, winnerNick) {
    if (tvPhase === "FINAL_PICK_TIE") return { text: "Remis. Wybierz startera finału.", cls: "alert alert-warning mt-3 mb-0" };
    if (tvPhase === "FINAL_ASKING") {
        return {
            text: current ? ("Odpowiada teraz: " + current) : "Czekamy na wybór osoby do odpowiedzi…",
            cls: "alert alert-info mt-3 mb-0"
        };
    }
    if (tvPhase === "FINAL_WAITING_PICK") {
        const text = (pickBy === "PLAYER")
            ? (waitingPicker
                ? ("Czekamy aż " + waitingPicker + " wskaże następną osobę…")
                : "Czekamy aż gracz wskaże następną osobę…")
            : "Czekamy na wybór następnej osoby przez mastera…";
        return { text, cls: "alert alert-secondary mt-3 mb-0" };
    }
    if (tvPhase === "FINAL_WINNER") {
        return {
            text: winnerNick ? ("Koniec finału! Wygrał: " + winnerNick) : "Koniec finału!",
            cls: "alert alert-success mt-3 mb-0"
        };
    }
    return { text: "Tryb aktywny.", cls: "alert alert-info mt-3 mb-0" };
}

function renderFinalMode(state) {
    const tv = (state.tvPhase || "").trim();
    const finalStarted = String(state.tvPhase || "").startsWith("FINAL_");
    byId("finalStartBtn").classList.toggle("d-none", finalStarted);
    byId("finalRule").disabled = finalStarted;

    const current = (state.finalCurrentNick || "").trim();
    const waitingPicker = (state.finalWaitingPickerNick || "").trim();
    const pickBy = (state.finalPickBy || "PLAYER").trim();
    const winnerNick = (state.finalWinnerNick || "").trim();

    byId("finalWinnerBox").classList.toggle("d-none", tv !== "FINAL_WINNER");
    byId("finalWinnerNick").textContent = winnerNick || "—";

    const info = finalInfoFor(tv, current, waitingPicker, pickBy, winnerNick);
    const infoEl = byId("finalInfo");
    infoEl.className = info.cls;
    infoEl.textContent = info.text;

    const tieBox = byId("finalTieBox");
    const tieBtns = byId("finalTieButtons");
    tieBox.classList.toggle("d-none", tv !== "FINAL_PICK_TIE");
    tieBtns.innerHTML = "";
    if (tv === "FINAL_PICK_TIE") {
        (state.finalTieCandidates || []).forEach(n => {
            const b = document.createElement("button");
            b.className = "btn btn-outline-warning";
            b.textContent = n;
            b.addEventListener("click", () => finalPickStarter(n));
            tieBtns.appendChild(b);
        });
    }

    const canJudge = (tv === "FINAL_ASKING" && current.length > 0);
    byId("finalCorrect10Btn").disabled = !canJudge;
    byId("finalCorrect50Btn").disabled = !canJudge;
    byId("finalWrongBtn").disabled = !canJudge;

    const masterPickCard = byId("finalMasterPickCard");
    const masterPickBtns = byId("finalMasterPickButtons");
    const showMasterPick = tv === "FINAL_WAITING_PICK" && pickBy === "MASTER";
    masterPickCard.classList.toggle("d-none", !showMasterPick);
    masterPickBtns.innerHTML = "";

    if (showMasterPick) {
        (state.participants || [])
            .filter(p => Number(p.lives ?? 0) > 0)
            .forEach(p => {
                const b = document.createElement("button");
                b.className = "btn btn-outline-primary";
                b.textContent = p.nick;
                b.addEventListener("click", () => finalMasterPick(p.nick));
                masterPickBtns.appendChild(b);
            });
        if (masterPickBtns.children.length === 0) {
            masterPickBtns.innerHTML = `<div class="text-muted">Brak graczy z życiem do wyboru.</div>`;
        }
    }
}

function render(state) {
    const active = !!state.active;

    byId("modeCard").classList.toggle("d-none", !active);
    byId("resetCard").classList.toggle("d-none", !active);

    byId("sessionCode").textContent = active ? state.code : "—";

    const startBtn = byId("startGameBtn");
    startBtn.classList.toggle("d-none", !active || !!state.gameStarted);
    startBtn.classList.toggle("pulse", active && !state.gameStarted);

    const participants = state.participants || [];
    byId("count").textContent = active ? participants.length : "0";

    renderParticipantsAndRanking(active, participants);

    byId("modeLabel").textContent = state.gameModeLabel || "—";

    if (!initializedFromServerOnce && state.gameMode) {
        byId("modeSelect").value = state.gameMode;
        localModeSelection = state.gameMode;
        initializedFromServerOnce = true;
    }
    if (localModeTouched && localModeSelection != null) {
        byId("modeSelect").value = localModeSelection;
    }

    byId("endModeBtn").classList.toggle("soft-disabled", !state.gameStarted);

    const mode = (state.gameMode || "NONE").trim();

    byId("buzzCard").classList.add("d-none");
    byId("quickCard").classList.add("d-none");
    byId("chainCard").classList.add("d-none");
    byId("finalCard").classList.add("d-none");

    const ended = (String(state.tvPhase || "") === "SCORES") && (Number(state.modeEndedId || 0) > 0);
    byId("pickModeHint").classList.toggle("d-none", !ended);

    if (ended) resetModeUiAfterEnd();

    if (active && state.gameStarted && !ended) {
        if (mode === "FIRST_BUZZ") byId("buzzCard").classList.remove("d-none");
        if (mode === "QUICK_BALL") byId("quickCard").classList.remove("d-none");
        if (mode === "CHAIN") byId("chainCard").classList.remove("d-none");
        if (mode === "FINAL") byId("finalCard").classList.remove("d-none");
    }

    if (!ended) {
        if (mode === "FIRST_BUZZ") renderBuzzMode(state);
        if (mode === "QUICK_BALL") renderQuickMode(state);
        if (mode === "CHAIN") renderChainMode(state);
        if (mode === "FINAL") renderFinalMode(state);
    }
}

async function refresh() {
    try {
        const state = await apiState();
        render(state);
    } catch (e) {}
}

byId("createSessionBtn").addEventListener("click", createSession);
byId("startGameBtn").addEventListener("click", startGame);

byId("modeSelect").addEventListener("change", (e) => {
    localModeSelection = e.target.value;
    localModeTouched = true;
});

byId("setModeBtn").addEventListener("click", setMode);
byId("endModeBtn").addEventListener("click", endMode);

byId("readingBtn").addEventListener("click", startReading);
byId("openBuzzBtn").addEventListener("click", openBuzzers);
byId("resetPointsBtn").addEventListener("click", resetPoints);

byId("quickStartBtn").addEventListener("click", quickStart);
byId("quickKeepBtn").addEventListener("click", quickKeep);
byId("quickLoseBtn").addEventListener("click", quickLose);
byId("quickGainBtn").addEventListener("click", quickGain);

byId("chainStartBtn").addEventListener("click", chainStart);
byId("chainCorrectBtn").addEventListener("click", chainCorrect);
byId("chainCorrectLifeBtn").addEventListener("click", chainCorrectWithLife);
byId("chainWrongBtn").addEventListener("click", chainWrong);

byId("finalStartBtn").addEventListener("click", finalStart);
byId("finalCorrect10Btn").addEventListener("click", () => finalCorrect(10));
byId("finalCorrect50Btn").addEventListener("click", () => finalCorrect(50));
byId("finalWrongBtn").addEventListener("click", finalWrong);

refresh();
setInterval(refresh, REFRESH_INTERVAL_MS);
