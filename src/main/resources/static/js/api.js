function escapeHtml(str) {
    return String(str)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

async function apiFetch(url, options) {
    const res = await fetch(url, {
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        ...options
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Błąd");
    return data;
}

async function apiState() {
    const res = await fetch("/api/session/state?t=" + Date.now(), { cache: "no-store" });
    return res.json();
}

function byId(id) {
    return document.getElementById(id);
}
