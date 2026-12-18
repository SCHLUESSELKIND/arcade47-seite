let report = null, playing = false;
const BRUECKE = true;
export function setPresencePlaying(value) { if (value === playing)
    return; playing = value; report?.(); }
export function startPresence(area) {
    if (BRUECKE)
        return;
    if (report || typeof window === 'undefined' || typeof window.setInterval !== 'function' || typeof document === 'undefined' || typeof crypto?.randomUUID !== 'function')
        return;
    let session = crypto.randomUUID();
    try {
        const saved = sessionStorage.getItem('arcade47.presence.session');
        if (saved && /^[a-f0-9-]{36}$/.test(saved))
            session = saved;
        else
            sessionStorage.setItem('arcade47.presence.session', session);
    }
    catch { }
    const page = crypto.randomUUID(), url = '/satisfaktion/api/presence';
    let leaving = false, inFlight = false, last = '';
    const send = (beacon = false) => {
        const visible = !document.hidden && !leaving, payload = JSON.stringify({ session, page, area, visible, playing: visible && playing });
        if (beacon && navigator.sendBeacon) {
            try {
                if (navigator.sendBeacon(url, new Blob([payload], { type: 'application/json' })))
                    return;
            }
            catch { }
        }
        if (inFlight && payload === last)
            return;
        last = payload;
        inFlight = true;
        try {
            void fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload, credentials: 'omit', keepalive: true }).catch(() => { }).finally(() => { inFlight = false; });
        }
        catch {
            inFlight = false;
        }
    };
    report = () => send();
    document.addEventListener('visibilitychange', () => send(document.hidden));
    window.addEventListener('pagehide', () => { leaving = true; send(true); });
    window.addEventListener('pageshow', () => { leaving = false; send(); });
    window.addEventListener('online', () => send());
    window.setInterval(() => { if (!document.hidden && !leaving)
        send(); }, 5000);
    send();
}
