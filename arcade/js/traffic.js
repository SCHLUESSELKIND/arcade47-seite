const BRUECKE = true;
export function track(event) {
    if (BRUECKE)
        return;
    try {
        void fetch('/satisfaktion/api/traffic', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event }), credentials: 'omit', keepalive: true }).catch(() => { });
    }
    catch { }
}
