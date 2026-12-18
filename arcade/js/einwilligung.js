const KEY = 'arcade47.zaehlung', AGE_KEY = 'arcade47.alter', ROUTE = '/satisfaktion/api/traffic';
const VIA = (() => { try {
    return new URLSearchParams(globalThis.location?.search ?? '').get('via');
}
catch {
    return null;
} })();
const SUCHE = /(^|\.)(google|bing|duckduckgo|ecosia|startpage|qwant|yahoo|brave|kagi|yandex|baidu)\./;
const SOZIAL = /(^|\.)(instagram\.com|facebook\.com|fb\.com|tiktok\.com|youtube\.com|youtu\.be|x\.com|twitter\.com|t\.co|linkedin\.com|lnkd\.in|reddit\.com|pinterest\.[a-z.]+|threads\.net|threads\.com|bsky\.app|whatsapp\.com|wa\.me|t\.me|telegram\.org|discord\.com|twitch\.tv|snapchat\.com)$/;
const BRUECKE = true;
export function zaehlstand() {
    try {
        const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
        return raw && raw.v === 1 && typeof raw.ok === 'boolean' ? raw : null;
    }
    catch {
        return null;
    }
}
function speichern(stand) { try {
    localStorage.setItem(KEY, JSON.stringify(stand));
    return zaehlstand()?.ok === stand.ok;
}
catch {
    return false;
} }
function alterBestaetigt() { try {
    return JSON.parse(localStorage.getItem(AGE_KEY) ?? 'null')?.ok === true;
}
catch {
    return false;
} }
export function marken(now) {
    const t = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
    const [y, m, d] = t.split('-').map(Number);
    const donnerstag = new Date(Date.UTC(y, m - 1, d));
    donnerstag.setUTCDate(donnerstag.getUTCDate() - ((donnerstag.getUTCDay() + 6) % 7) + 3);
    const erster = new Date(Date.UTC(donnerstag.getUTCFullYear(), 0, 4));
    const woche = 1 + Math.round(((donnerstag.getTime() - erster.getTime()) / 86400000 - 3 + ((erster.getUTCDay() + 6) % 7)) / 7);
    return { t, w: `${donnerstag.getUTCFullYear()}-W${String(woche).padStart(2, '0')}`, m: t.slice(0, 7) };
}
export function geraetKlasse(grob, kurzeSeite) { return !grob ? 'rechner' : kurzeSeite >= 600 ? 'tablet' : 'telefon'; }
export function herkunftKlasse(referrer, host, via) {
    if (via === 'teilen')
        return 'teilen';
    if (!referrer)
        return 'direkt';
    let von;
    try {
        von = new URL(referrer).hostname.toLowerCase();
    }
    catch {
        return 'direkt';
    }
    const eigen = host.toLowerCase().replace(/^www\./, '');
    if (von.replace(/^www\./, '') === eigen)
        return 'intern';
    return SUCHE.test(von) ? 'suche' : SOZIAL.test(von) ? 'sozial' : 'verweis';
}
export function besuchEreignisse(titel, stand, now, geraet, herkunft) {
    const jetzt = marken(now), gez = { ...(stand.gez ?? {}) }, events = [];
    for (const [schluessel, anhang] of [['alle', ''], [titel, '-' + titel]]) {
        const alt = gez[schluessel];
        if (!alt)
            events.push('besucher-neu' + anhang);
        if (alt?.t !== jetzt.t)
            events.push('besucher-tag' + anhang, 'geraet-' + geraet + anhang, 'herkunft-' + herkunft + anhang);
        if (alt?.w !== jetzt.w)
            events.push('besucher-woche' + anhang);
        if (alt?.m !== jetzt.m)
            events.push('besucher-monat' + anhang);
        gez[schluessel] = jetzt;
    }
    return { events, stand: { v: 1, ok: true, gez } };
}
function melden(events) {
    if (!events.length)
        return;
    try {
        void fetch(ROUTE, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ events }), credentials: 'omit', keepalive: true }).catch(() => { });
    }
    catch { }
}
function besuch(titel, stand) {
    let grob = false, kurz = 1024, referrer = '', host = '';
    try {
        grob = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false;
    }
    catch { }
    try {
        kurz = Math.min(globalThis.screen?.width ?? 1024, globalThis.screen?.height ?? 1024);
    }
    catch { }
    try {
        referrer = document.referrer ?? '';
        host = globalThis.location?.hostname ?? '';
    }
    catch { }
    const ergebnis = besuchEreignisse(titel, stand, Date.now(), geraetKlasse(grob, kurz), herkunftKlasse(referrer, host, VIA));
    return speichern(ergebnis.stand) ? ergebnis.events : [];
}
export function besuchMelden(titel, seite) {
    if (BRUECKE)
        return;
    const stand = zaehlstand(), events = seite ? [seite] : [];
    if (stand?.ok)
        events.push(...besuch(titel, stand));
    melden(events);
}
let leiste = null, warten = 0;
function schliessen() { leiste?.remove(); leiste = null; }
function entscheiden(titel, ja) {
    const vorher = zaehlstand();
    schliessen();
    if (!ja) {
        if (speichern({ v: 1, ok: false }) && vorher?.ok !== false)
            melden(['einwilligung-nein']);
        return;
    }
    const start = vorher?.ok ? vorher : { v: 1, ok: true };
    if (!speichern(start))
        return;
    melden([...(vorher?.ok ? [] : ['einwilligung-ja']), ...besuch(titel, start)]);
}
function knopf(text, wahl) { const b = document.createElement('button'); b.setAttribute('type', 'button'); b.textContent = text; b.addEventListener('click', wahl); return b; }
function absatz(klasse, text) { const p = document.createElement('p'); p.className = klasse; p.textContent = text; return p; }
function zeigen(titel) {
    if (leiste)
        return;
    const stand = zaehlstand();
    leiste = document.createElement('div');
    leiste.id = 'zaehlung';
    leiste.className = 'zaehlung';
    leiste.setAttribute('role', 'region');
    leiste.setAttribute('aria-label', 'Besuche zählen');
    const text = absatz('zaehlung-text', 'Dein Browser merkt sich dann, dass du schon da warst. Keine Namen, keine Werbung, nichts an Dritte. ');
    const link = document.createElement('a');
    link.setAttribute('href', '/datenschutz/');
    link.textContent = 'Datenschutz';
    text.append(link);
    const wahl = document.createElement('div');
    wahl.className = 'zaehlung-wahl';
    wahl.append(knopf('Erlauben', () => entscheiden(titel, true)), knopf('Nein', () => entscheiden(titel, false)));
    leiste.append(absatz('zaehlung-frage', 'Besuche zählen?'), text);
    if (stand)
        leiste.append(absatz('zaehlung-stand', stand.ok ? 'Zurzeit erlaubt.' : 'Zurzeit nicht erlaubt.'));
    leiste.append(wahl);
    document.body?.append(leiste);
}
export function einwilligungAnbieten(titel, bereit = alterBestaetigt) {
    if (BRUECKE)
        return;
    try {
        localStorage.getItem(KEY);
    }
    catch {
        return;
    }
    if (zaehlstand() || warten)
        return;
    const pruefen = () => { if (zaehlstand()) {
        globalThis.clearInterval(warten);
        warten = 0;
        return;
    } if (!bereit())
        return; globalThis.clearInterval(warten); warten = 0; zeigen(titel); };
    warten = globalThis.setInterval(pruefen, 400);
    pruefen();
}
export function einwilligungAendern(titel) { if (BRUECKE)
    return; if (leiste) {
    schliessen();
    return;
} zeigen(titel); }
