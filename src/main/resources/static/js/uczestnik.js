const REFRESH_INTERVAL_MS = 500;
const ELIMINATED_OVERLAY_MS = 3000;
const TOAST_DURATION_MS = 4000;
const AWARD_DURATION_MS = 4500;
const JOIN_ERROR_HOLD_MS = 4500;

const STORAGE_NICK = "quiz_nick";
const STORAGE_CODE = "quiz_code";
const STORAGE_LAST_AWARD_ROUND = "quiz_last_award_round";
const SESSION_SHOWN_PREFIX = "shown_award_round_";

let serverOffsetMs = 0;
let toastTimer = null;
let toastVisibleUntil = 0;
let awardHideTimer = null;
let awardVisibleUntil = 0;
let joinErrorUntil = 0;
let joinLockedMessage = "";
let eliminatedUntil = 0;
let prevByNick = new Map();

function getSavedNick() { return localStorage.getItem(STORAGE_NICK) || ""; }
function setSavedNick(nick) { localStorage.setItem(STORAGE_NICK, nick); }
function clearSavedNick() { localStorage.removeItem(STORAGE_NICK); }

function getSavedCode() { return localStorage.getItem(STORAGE_CODE) || ""; }
function setSavedCode(code) { localStorage.setItem(STORAGE_CODE, code || ""); }

function getLastSeenAwardRound() {
    return parseInt(localStorage.getItem(STORAGE_LAST_AWARD_ROUND) || "0", 10);
}

function setLastSeenAwardRound(v) {
    localStorage.setItem(STORAGE_LAST_AWARD_ROUND, String(v));
}

function wasShownThisPage(awardRoundId) {
    return sessionStorage.getItem(SESSION_SHOWN_PREFIX + awardRoundId) === "1";
}

function markShownThisPage(awardRoundId) {
    sessionStorage.setItem(SESSION_SHOWN_PREFIX + awardRoundId, "1");
}

function clearShownThisPage() {
    Object.keys(sessionStorage).forEach(k => {
        if (k.startsWith(SESSION_SHOWN_PREFIX)) sessionStorage.removeItem(k);
    });
}

function updateServerOffset(state) {
    const sn = Number(state.serverNow || 0);
    if (sn > 0) serverOffsetMs = sn - Date.now();
}

function nowServerAligned() {
    return Date.now() + serverOffsetMs;
}

function setJoinLocked(locked) {
    byId("joinBtn").disabled = !!locked;
    byId("nick").disabled = !!locked;
    byId("code").disabled = !!locked;
}

function showJoin(show) {
    byId("joinPanel").style.display = show ? "block" : "none";
    byId("gamePanel").style.display = show ? "none" : "flex";
}

function setOverlay(show, text, hint = "") {
    const ov = byId("overlay");
    byId("overlayText").textContent = text || "";
    byId("overlayHint").textContent = hint || "";
    ov.style.display = show ? "flex" : "none";
}

function showToast(text, subText = "") {
    const box = byId("toastBox");
    const t = byId("toastText");
    if (!box || !t) return;

    t.innerHTML = escapeHtml(text) + (subText ? `<span class="small">${escapeHtml(subText)}</span>` : "");
    box.style.display = "block";

    const until = Date.now() + TOAST_DURATION_MS;
    toastVisibleUntil = Math.max(toastVisibleUntil, until);

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        if (Date.now() >= toastVisibleUntil) box.style.display = "none";
    }, TOAST_DURATION_MS + 120);
}

function renderHearts(lives) {
    const box = byId("heartsBox");
    box.innerHTML = "";
    const l = Math.max(0, Math.min(3, Number(lives || 0)));
    for (let i = 0; i < 3; i++) {
        const span = document.createElement("span");
        span.textContent = "♥";
        span.className = (i < l) ? "heartFull" : "heartEmpty";
        box.appendChild(span);
    }
}

function hideAllActionBoxes() {
    byId("buzzerBox").classList.add("d-none");
    byId("winnerBox").classList.add("d-none");
    byId("chainPickBox").classList.add("d-none");
    byId("finalPickBox").classList.add("d-none");
    byId("bigAwardText").classList.add("d-none");
}

function nickOf(p) {
    return String(p?.nick || "").trim();
}

function updatePrevMap(participants) {
    prevByNick = new Map((participants || []).map(p => [nickOf(p), Number(p.lives ?? 0)]));
}

function detectEliminations(prevMap, nowParticipants) {
    const nowMap = new Map((nowParticipants || []).map(p => [nickOf(p), p]));
    const eliminated = [];

    prevMap.forEach((prevLives, n) => {
        if (!n) return;
        const nowP = nowMap.get(n);
        const nowLives = nowP ? Number(nowP.lives ?? 0) : 0;
        if (Number(prevLives) > 0 && (!nowP || nowLives <= 0)) eliminated.push(n);
    });

    return eliminated;
}

function countAliveFromPrev(prevMap) {
    let c = 0;
    prevMap.forEach(v => { if (Number(v) > 0) c++; });
    return c;
}

function countAliveNow(participants) {
    return (participants || []).reduce((acc, p) => acc + ((Number(p?.lives ?? 0) > 0) ? 1 : 0), 0);
}

async function join() {
    const code = byId("code").value.trim();
    const nick = byId("nick").value.trim();
    const msg = byId("joinMsg");
    msg.innerHTML = "";

    joinErrorUntil = 0;
    joinLockedMessage = "";
    setJoinLocked(true);

    try {
        const res = await fetch("/api/session/join", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            cache: "no-store",
            body: JSON.stringify({ code, nick })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || "Błąd");

        setSavedNick(nick);
        setSavedCode(code);
        setLastSeenAwardRound(0);
        clearShownThisPage();

        msg.innerHTML = `<div class="alert alert-success mb-0">Dołączono jako <b>${escapeHtml(nick)}</b>. Czekaj na start gry.</div>`;
        await refresh();
    } catch (e) {
        setJoinLocked(false);
        joinLockedMessage = (String(e.message || "Błąd") + " Spróbuj ponownie.").replace("..", ".");
        joinErrorUntil = Date.now() + JOIN_ERROR_HOLD_MS;
        msg.innerHTML = `<div class="alert alert-danger mb-0"><b>${escapeHtml(joinLockedMessage)}</b></div>`;
    }
}

async function buzz() {
    const nick = getSavedNick().trim();
    if (!nick) return;
    try {
        await fetch("/api/buzz", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            cache: "no-store",
            body: JSON.stringify({ nick })
        });
        await refresh();
    } catch (e) {}
}

async function chainPick(nextNick) {
    const nick = getSavedNick().trim();
    if (!nick || !nextNick) return;
    try {
        await fetch("/api/chain/pick", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            cache: "no-store",
            body: JSON.stringify({ nick, nextNick })
        });
        await refresh();
    } catch (e) {}
}

async function finalPick(nextNick) {
    const nick = getSavedNick().trim();
    if (!nick || !nextNick) return;
    try {
        await fetch("/api/final/pick", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            cache: "no-store",
            body: JSON.stringify({ nick, nextNick })
        });
        await refresh();
    } catch (e) {}
}

function isNickInParticipants(state, nick) {
    return (state.participants || []).some(p => (p.nick || "").trim() === nick);
}

function myParticipant(state, nick) {
    return (state.participants || []).find(p => (p.nick || "").trim() === nick) || null;
}

function showBigAward(points) {
    const el = byId("bigAwardText");
    el.textContent = `Dostałeś ${points} punktów`;
    el.classList.remove("d-none");

    awardVisibleUntil = Date.now() + AWARD_DURATION_MS;

    if (awardHideTimer) clearTimeout(awardHideTimer);
    awardHideTimer = setTimeout(() => el.classList.add("d-none"), AWARD_DURATION_MS);
}

function setModePill(label, hide) {
    const pill = byId("modePill");
    if (hide) {
        pill.style.display = "none";
    } else {
        pill.style.display = "inline-block";
        pill.textContent = "Tryb gry: " + (label || "—");
    }
}

function showEliminationToast(state, myNick, participants) {
    const modeNow = (state.gameMode || "NONE").trim();
    const tvNow = (state.tvPhase || "").trim();
    const prevAlive = countAliveFromPrev(prevByNick);
    const nowAlive = countAliveNow(participants);

    const reportFirstElim = (modeLabel) => {
        const eliminated = detectEliminations(prevByNick, participants);
        if (eliminated.length > 0) {
            const eNick = eliminated[0];
            if (eNick && eNick !== myNick) showToast(`Odpadł: ${eNick} 💀`, modeLabel);
        }
    };

    if (modeNow === "QUICK_BALL" && tvNow === "QUICK_BALL") {
        reportFirstElim("Szybka piłka");
    }
    if (modeNow === "CHAIN" && prevAlive > nowAlive) {
        reportFirstElim("Łańcuszek");
    }
    if (modeNow === "FINAL" && tvNow !== "FINAL_WINNER" && prevAlive === 3 && nowAlive === 2) {
        reportFirstElim("Finał");
    }
}

function renderFirstBuzzMode(state, nick, mainText, hint, buzzerBox, buzzBtn, winnerBox, winnerNick, totalBox) {
    const rs = (state.roundState || "IDLE").trim();
    totalBox.style.display = "none";

    if (rs === "READING") {
        mainText.textContent = "Master gry zadaje pytanie…";
        hint.textContent = "Czekaj na otwarcie buzzera.";
        return;
    }

    if (rs === "BUZZ_OPEN") {
        const openAt = Number(state.buzzOpenAt || 0);
        const now = nowServerAligned();

        mainText.textContent = "Kliknij jak najszybciej!";
        hint.textContent = "";

        buzzerBox.classList.add("d-none");
        buzzBtn.disabled = true;

        if (openAt > 0 && now < openAt) {
            const waitMs = Math.min(30000, Math.max(0, openAt - now));
            setTimeout(() => refresh(), waitMs + 5);
            return;
        }

        buzzerBox.classList.remove("d-none");
        buzzBtn.disabled = false;
        return;
    }

    if (rs === "BUZZ_LOCKED") {
        const winner = (state.firstBuzzNick || "").trim();
        if (winner) {
            if (winner === nick) {
                mainText.textContent = "Odpowiadasz TY";
                hint.textContent = "Czekaj na przyznanie punktów.";
            } else {
                mainText.textContent = "";
                winnerNick.textContent = winner;
                winnerBox.classList.remove("d-none");
                hint.textContent = "Czekaj na swoją kolej.";
            }
        } else {
            mainText.textContent = "";
            hint.textContent = "Czekaj na kolejną rundę.";
        }
        return;
    }

    mainText.textContent = "Czekaj…";
    hint.textContent = "";
}

function renderQuickBallMode(state, nick, mainText, hint, totalBox) {
    const who = (state.quickCurrentNick || "").trim();
    const tv = (state.tvPhase || "").trim();
    const rs = (state.roundState || "IDLE").trim();
    totalBox.style.display = "none";

    if (tv === "QUICK_BALL" || rs === "READING") {
        if (who) {
            if (who === nick) {
                mainText.textContent = "Odpowiadasz TY";
                hint.textContent = "Master zadaje Ci pytanie.";
            } else {
                mainText.textContent = "Odpowiada: " + who;
                hint.textContent = "Czekaj na swoją kolej.";
            }
        } else {
            mainText.textContent = "Czekaj…";
            hint.textContent = "";
        }
        return;
    }

    mainText.textContent = "Czekaj…";
    hint.textContent = "";
}

function renderChainPickButtons(state, nick) {
    const box = byId("chainPickBox");
    const btns = byId("chainPickButtons");
    btns.innerHTML = "";

    const candidates = (state.participants || [])
        .map(p => (p.nick || "").trim())
        .filter(Boolean)
        .filter(n => n !== nick)
        .sort();

    candidates.forEach(n => {
        const b = document.createElement("button");
        b.className = "btn btn-light fw-bold";
        b.textContent = n;
        b.addEventListener("click", async () => {
            Array.from(btns.querySelectorAll("button")).forEach(x => x.disabled = true);
            await chainPick(n);
        });
        btns.appendChild(b);
    });

    box.classList.remove("d-none");
}

function renderChainMode(state, nick, mainText, hint, totalBox) {
    const tv = (state.tvPhase || "").trim();
    totalBox.style.display = (tv === "CHAIN_WAITING_PICK") ? "block" : "none";

    if (tv === "CHAIN_PICK_TIE") {
        mainText.textContent = "Remis. Master wybiera startera…";
        hint.textContent = "Czekaj na wybór osoby, która odpowie.";
        return;
    }

    if (tv === "CHAIN_ASKING") {
        const cur = (state.chainCurrentNick || "").trim();
        if (cur) {
            if (cur === nick) {
                mainText.textContent = "Odpowiadasz TY";
                hint.textContent = "Odpowiedz i czekaj na decyzję mastera.";
            } else {
                mainText.textContent = "Odpowiada: " + cur;
                hint.textContent = "Czekaj na swoją kolej.";
            }
        } else {
            mainText.textContent = "Czekaj na wybór osoby do odpowiedzi…";
            hint.textContent = "";
        }
        return;
    }

    if (tv === "CHAIN_WAITING_PICK") {
        const picker = (state.chainWaitingPickerNick || "").trim();
        const pickBy = (state.chainPickBy || "PLAYER").trim();

        if (pickBy === "MASTER") {
            mainText.textContent = "Master wybiera następną osobę…";
            hint.textContent = "Czekaj.";
            return;
        }

        if (picker === nick) {
            mainText.textContent = "Wskaż następną osobę";
            hint.textContent = "";
            totalBox.style.display = "none";
            renderChainPickButtons(state, nick);
        } else {
            mainText.textContent = "Czekaj na wskazanie następnej osoby…";
            hint.textContent = picker ? ("Wybiera: " + picker) : "";
        }
        return;
    }

    if (tv === "CHAIN_FINAL_READY") {
        mainText.textContent = "Została finałowa trójka!";
        hint.textContent = "Czekaj na finał.";
        totalBox.style.display = "block";
        return;
    }

    mainText.textContent = "Czekaj…";
    hint.textContent = "";
}

function renderFinalPickButtons(state, nick) {
    const box = byId("finalPickBox");
    const btns = byId("finalPickButtons");
    btns.innerHTML = "";

    const candidates = (state.participants || [])
        .filter(p => Number(p.lives || 0) > 0)
        .map(p => (p.nick || "").trim())
        .filter(Boolean)
        .sort();

    candidates.forEach(n => {
        const b = document.createElement("button");
        b.className = (n === nick) ? "btn btn-warning fw-bold" : "btn btn-light fw-bold";
        b.textContent = n === nick ? (n + " (JA)") : n;
        b.addEventListener("click", async () => {
            Array.from(btns.querySelectorAll("button")).forEach(x => x.disabled = true);
            await finalPick(n);
        });
        btns.appendChild(b);
    });

    box.classList.remove("d-none");
}

function renderFinalMode(state, nick, myLives, mainText, hint, totalBox, buzzerBox, winnerBox, buzzBtn) {
    const tv = (state.tvPhase || "").trim();
    totalBox.style.display = "block";

    if (Number(myLives || 0) <= 0 && tv !== "FINAL_WINNER") {
        hideAllActionBoxes();
        buzzerBox.classList.add("d-none");
        winnerBox.classList.add("d-none");
        buzzBtn.disabled = true;
        mainText.textContent = "Odpadłeś z finału 💔";
        hint.textContent = "Czekaj na koniec gry, aby zobaczyć kto wygra.";
        return;
    }

    if (tv === "FINAL_PICK_TIE") {
        mainText.textContent = "Remis. Master wybiera startera finału…";
        hint.textContent = "Czekaj na wybór osoby, która zacznie.";
        return;
    }

    if (tv === "FINAL_ASKING") {
        const cur = (state.finalCurrentNick || "").trim();
        if (cur) {
            if (cur === nick) {
                mainText.textContent = "Odpowiadasz TY";
                hint.textContent = "Odpowiedz i czekaj na decyzję mastera.";
            } else {
                mainText.textContent = "Odpowiada: " + cur;
                hint.textContent = "Czekaj na swoją kolej.";
            }
        } else {
            mainText.textContent = "Czekaj na wybór osoby do odpowiedzi…";
            hint.textContent = "";
        }
        return;
    }

    if (tv === "FINAL_WAITING_PICK") {
        const picker = (state.finalWaitingPickerNick || "").trim();
        const pickBy = (state.finalPickBy || "PLAYER").trim();

        if (pickBy === "MASTER") {
            mainText.textContent = "Master wybiera następną osobę…";
            hint.textContent = "Czekaj.";
            return;
        }

        if (picker === nick) {
            mainText.textContent = "Wskaż następną osobę";
            hint.textContent = "Możesz też wskazać siebie 🙂";
            renderFinalPickButtons(state, nick);
        } else {
            mainText.textContent = "Czekaj na wskazanie następnej osoby…";
            hint.textContent = picker ? ("Wybiera: " + picker) : "";
        }
        return;
    }

    if (tv === "FINAL_WINNER") {
        const w = (state.finalWinnerNick || "").trim() || "—";
        mainText.textContent = "KONIEC FINAŁU!";
        hint.textContent = "Wygrał: " + w + " 🏆";
        totalBox.style.display = "block";
        return;
    }

    mainText.textContent = "Czekaj…";
    hint.textContent = "";
}

function showFirstBuzzAwardForMe(state, nick, mainText, hint, winnerBox) {
    const lastAwardRoundId = Number(state.lastAwardRoundId || 0);
    const lastSeenRound = getLastSeenAwardRound();
    const awardedNick = (state.lastAwardNick || "").trim();
    const awardedPoints = Number(state.lastAwardPoints ?? 0);

    if (lastAwardRoundId > 0 && awardedNick === nick) {
        if (lastAwardRoundId > lastSeenRound || !wasShownThisPage(lastAwardRoundId)) {
            mainText.textContent = "";
            hint.textContent = "";
            winnerBox.classList.add("d-none");
            showBigAward(awardedPoints);
            setLastSeenAwardRound(lastAwardRoundId);
            markShownThisPage(lastAwardRoundId);
            return true;
        }
    }
    return false;
}

function render(state) {
    const nick = getSavedNick().trim();
    const whoAmI = byId("whoAmI");
    const mainText = byId("mainText");
    const hint = byId("hint");
    const buzzerBox = byId("buzzerBox");
    const buzzBtn = byId("buzzBtn");
    const winnerBox = byId("winnerBox");
    const winnerNick = byId("winnerNick");
    const totalBox = byId("totalBox");
    const totalPts = byId("totalPts");
    const heartsBox = byId("heartsBox");

    updateServerOffset(state);

    if (Date.now() < eliminatedUntil) return;

    whoAmI.textContent = nick ? ("Nick: " + nick) : "";

    if (state.active && state.gameStarted) {
        try { showEliminationToast(state, nick, state.participants || []); } catch (e) {}
    }

    if (Date.now() < joinErrorUntil) {
        showJoin(true);
        setJoinLocked(false);
        if (joinLockedMessage) {
            byId("joinMsg").innerHTML =
                `<div class="alert alert-danger mb-0"><b>${escapeHtml(joinLockedMessage)}</b></div>`;
        }
        updatePrevMap(state.participants || []);
        return;
    }

    if (Date.now() < awardVisibleUntil) {
        updatePrevMap(state.participants || []);
        return;
    }

    hideAllActionBoxes();
    winnerBox.classList.add("d-none");
    buzzerBox.classList.add("d-none");
    buzzBtn.disabled = true;
    heartsBox.classList.add("d-none");
    totalBox.style.display = "none";

    if (!state.active) {
        showJoin(true);
        setJoinLocked(false);
        updatePrevMap(state.participants || []);
        return;
    }

    if (!nick) {
        showJoin(true);
        setJoinLocked(false);
        updatePrevMap(state.participants || []);
        return;
    }

    if (!isNickInParticipants(state, nick)) {
        if (state.gameStarted) {
            eliminatedUntil = Date.now() + ELIMINATED_OVERLAY_MS;
            setOverlay(true, "Odpadłeś!", "Dziękujemy za grę 💔");
            setTimeout(() => {
                setOverlay(false, "", "");
                clearSavedNick();
                showJoin(true);
                setJoinLocked(false);
                byId("joinMsg").innerHTML =
                    `<div class="alert alert-warning mb-0"><b>Odpadłeś z gry.</b> Nie możesz dołączyć ponownie w trakcie tej gry.</div>`;
            }, ELIMINATED_OVERLAY_MS);
            updatePrevMap(state.participants || []);
            return;
        }

        showJoin(true);
        setJoinLocked(false);
        byId("joinMsg").innerHTML =
            `<div class="alert alert-warning mb-0">Nie jesteś dołączony do sesji. Wpisz kod i kliknij <b>Dołącz</b>.</div>`;
        updatePrevMap(state.participants || []);
        return;
    }

    if (!state.gameStarted) {
        showJoin(true);
        setJoinLocked(true);
        byId("joinMsg").innerHTML =
            `<div class="alert alert-success mb-0">Dołączono jako <b>${escapeHtml(nick)}</b>. Czekaj na start gry.</div>`;
        updatePrevMap(state.participants || []);
        return;
    }

    showJoin(false);
    setJoinLocked(true);

    const modeLabel = (state.gameModeLabel || "—").trim();
    const mode = (state.gameMode || "NONE").trim();
    const tv = (state.tvPhase || "").trim();

    const me = myParticipant(state, nick);
    const myLives = me ? me.lives : 0;
    const myPoints = me ? me.points : 0;
    totalPts.textContent = String(myPoints);

    const showHearts = (mode === "QUICK_BALL" || mode === "CHAIN" || mode === "FINAL");
    if (showHearts) {
        heartsBox.classList.remove("d-none");
        renderHearts(myLives);
    }

    const ended = (tv === "SCORES") && (Number(state.modeEndedId || 0) > 0);
    if (ended) {
        setModePill("", true);
        mainText.textContent = "Zakończono tryb gry";
        hint.textContent = "Czekaj na rozpoczęcie następnego trybu…";
        totalBox.style.display = "block";
        updatePrevMap(state.participants || []);
        return;
    }

    setModePill(modeLabel, false);

    if (tv === "STARTING") {
        mainText.textContent = "Zaczynamy grę!";
        hint.textContent = "";
        totalBox.style.display = "none";
        updatePrevMap(state.participants || []);
        return;
    }

    if (tv === "MODE_CHANGED") {
        mainText.textContent = "Zmiana trybu gry";
        hint.textContent = "";
        totalBox.style.display = "none";
        updatePrevMap(state.participants || []);
        return;
    }

    if (mode === "FIRST_BUZZ" && showFirstBuzzAwardForMe(state, nick, mainText, hint, winnerBox)) {
        updatePrevMap(state.participants || []);
        return;
    }

    if (tv === "SCORES") {
        totalBox.style.display = (mode !== "QUICK_BALL") ? "block" : "none";
        mainText.textContent = "Oczekiwanie…";
        hint.textContent = "Czekaj na kolejną rundę…";
        updatePrevMap(state.participants || []);
        return;
    }

    if (mode === "FIRST_BUZZ") {
        renderFirstBuzzMode(state, nick, mainText, hint, buzzerBox, buzzBtn, winnerBox, winnerNick, totalBox);
    } else if (mode === "QUICK_BALL") {
        renderQuickBallMode(state, nick, mainText, hint, totalBox);
    } else if (mode === "CHAIN") {
        renderChainMode(state, nick, mainText, hint, totalBox);
    } else if (mode === "FINAL") {
        renderFinalMode(state, nick, myLives, mainText, hint, totalBox, buzzerBox, winnerBox, buzzBtn);
    } else {
        mainText.textContent = "Czekaj…";
        hint.textContent = "";
        totalBox.style.display = "none";
    }

    updatePrevMap(state.participants || []);
}

async function refresh() {
    try {
        const state = await apiState();
        render(state);
    } catch (e) {}
}

byId("nick").value = getSavedNick();
byId("code").value = getSavedCode();
if (getSavedNick().trim() && getSavedCode().trim()) setJoinLocked(true);

byId("joinBtn").addEventListener("click", join);
byId("buzzBtn").addEventListener("click", buzz);
byId("nick").addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") join();
});

refresh();
setInterval(refresh, REFRESH_INTERVAL_MS);
