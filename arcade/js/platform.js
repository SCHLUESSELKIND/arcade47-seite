import { startPresence } from './presence.js';
import { shareGame, shareLink } from './pwa-install.js';
import { track } from './traffic.js';
import { besuchMelden, einwilligungAendern, einwilligungAnbieten } from './einwilligung.js';
import { LadeEinheit } from './lade-einheit.js';
import { MachineSound } from './machine-sound.js';
import { StudioIntro } from './studio-boot.js';
import { APPSTORE, APPSTORE_PREIS, GAMES, isGameId } from './game-catalog.js';
const AGE_KEY = 'arcade47.alter';
let ageInMemory = false;
export function ageConfirmed() { if (ageInMemory)
    return true; try {
    const value = JSON.parse(localStorage.getItem(AGE_KEY) ?? 'null');
    return value?.ok === true;
}
catch {
    return false;
} }
export function confirmAge() { ageInMemory = true; try {
    localStorage.setItem(AGE_KEY, JSON.stringify({ ok: true, v: 1 }));
}
catch { } }
const machine = document.getElementById('machine');
if (machine) {
    const disks = [...document.querySelectorAll('.disk')];
    const requested = document.documentElement?.dataset['open'] ?? new URLSearchParams(window.location?.search ?? '').get('spiel');
    const deepLink = disks.find(disk => disk.dataset['game'] === requested && (isGameId(requested) || Boolean(disk.dataset['zugang']))) ?? null;
    const zugangsSeite = Boolean(deepLink?.dataset['zugang']);
    if (!zugangsSeite) {
        track('studio');
        startPresence('studio');
    }
    if (!zugangsSeite) {
        const offen = document.documentElement?.dataset['open'], titel = offen === 'wutbuergaz' || offen === 'satisfaktion' || offen === 'klbn8' ? offen : 'studio';
        besuchMelden(titel, titel === 'studio' ? 'regal' : `lp-${titel}`);
        einwilligungAnbieten(titel, () => ageConfirmed() && (document.getElementById('studio-intro')?.hidden ?? true) === true);
        document.getElementById('zaehlung-oeffnen')?.addEventListener('click', () => einwilligungAendern(titel));
    }
    const geteilt = document.documentElement?.dataset['open'];
    if (!zugangsSeite && (geteilt === 'satisfaktion' || geteilt === 'wutbuergaz') && new URLSearchParams(window.location?.search ?? '').get('via') === 'teilen') {
        track(`via-teilen-${geteilt}`);
        try {
            const adresse = new URL(window.location.href);
            adresse.searchParams.delete('via');
            window.history.replaceState(window.history.state, '', adresse.pathname + adresse.search + adresse.hash);
        }
        catch { }
    }
    const error = document.getElementById('machine-error'), message = document.getElementById('machine-error-text'), status = document.getElementById('machine-status');
    const retry = document.getElementById('machine-retry'), cancel = document.getElementById('machine-cancel');
    const details = document.getElementById('game-details'), controls = document.getElementById('detail-controls'), title = document.getElementById('detail-title');
    const description = document.getElementById('detail-description'), availability = document.getElementById('detail-availability'), age = document.getElementById('detail-age');
    const play = document.getElementById('detail-play'), back = document.getElementById('detail-back');
    const video = document.getElementById('detail-clip'), ladeDisk = document.getElementById('lade-disk');
    const loading = document.getElementById('machine-loading'), progress = document.getElementById('machine-progress'), percentLabel = document.getElementById('machine-percent');
    const sound = new MachineSound();
    let selected = null;
    let ageGateLocked = false;
    const prefetched = new Set();
    let zugangLaeuft = false, zugangFehler = false;
    const UNREACHABLE = 'Das Spiel ist momentan nicht erreichbar. Bitte erneut versuchen.';
    const media = (query) => { try {
        return window.matchMedia?.(query).matches ?? false;
    }
    catch {
        return false;
    } };
    const reduced = () => media('(prefers-reduced-motion: reduce)');
    machine.dataset['lade'] = '2';
    const playable = new Set((document.documentElement?.dataset['spielbar'] ?? '').split(/\s+/).filter(isGameId));
    const available = (id) => GAMES[id].available || playable.has(id);
    const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;
    const selectedGame = () => { const id = selected?.dataset['game']; return isGameId(id) ? id : null; };
    const spielVon = (disk) => {
        const id = disk?.dataset['game'];
        if (!disk || !id)
            return null;
        if (isGameId(id)) {
            const game = GAMES[id];
            return { name: game.name, description: id === 'satisfaktion' ? 'Fünf Kreise. Zehn Paukanten. Kein Schritt zurück.' : game.description, clip: game.clip, poster: game.poster, age: game.age, ready: available(id) };
        }
        const data = disk.dataset;
        if (!data['zugang'] || !data['name'] || !data['clip'])
            return null;
        return { name: data['name'], description: data['beschreibung'] ?? '', clip: data['clip'], poster: data['poster'] ?? '', age: Number(data['alter']) || null, ready: true };
    };
    const showProgress = (percent) => { if (progress)
        progress.value = percent; if (percentLabel)
        percentLabel.textContent = `${percent} %`; machine.style.setProperty('--fortschritt', String(percent / 100)); };
    const prefetch = (disk) => { if (disk.dataset['zugang'])
        return; if (prefetched.has(disk.href))
        return; prefetched.add(disk.href); const link = document.createElement('link'); link.rel = 'prefetch'; link.href = disk.href; link.as = 'document'; document.head.append(link); };
    const say = (text) => { if (status)
        status.textContent = text; };
    let lpZiel = null;
    const LP_HALT_MS = 420;
    const LP_HALT_HOCHKANT_MS = 1100;
    const lpHalt = () => media('(orientation: portrait)') && !reduced() ? LP_HALT_HOCHKANT_MS : LP_HALT_MS;
    const phase = (value) => {
        machine.dataset['ladung'] = value;
        const spiel = spielVon(selected), ready = spiel?.ready === true, name = spiel?.name ?? '';
        machine.dataset['ohneLaden'] = String(spiel !== null && !ready);
        if (play) {
            play.disabled = value !== 'geladen' || !ready;
            play.setAttribute('aria-disabled', String(value !== 'geladen'));
            play.setAttribute('aria-label', spiel === null ? 'Spiel starten' : !ready ? 'Noch in Entwicklung' : value === 'geladen' ? `${name} starten` : `${name} wird geladen`);
        }
        if (loading)
            loading.hidden = true;
        if (value === 'salve') {
            machine.dataset['view'] = 'launch';
            if (details)
                details.hidden = true;
            if (controls)
                controls.hidden = true;
        }
        const busy = value === 'salve' || value === 'start';
        for (const disk of disks) {
            disk.tabIndex = busy ? -1 : 0;
            disk.setAttribute('aria-disabled', String(busy));
        }
        if (error)
            error.hidden = value !== 'fehler';
        if (value === 'einfahren')
            say('Diskette wird eingesteckt.');
        else if (value === 'eingesteckt')
            say(lpZiel ? 'Diskette eingerastet. Seite wird geöffnet.' : ready ? 'Diskette eingerastet. Spiel wird geladen.' : 'Diskette eingerastet. Noch in Entwicklung.');
        else if (value === 'geladen')
            say('Geladen. START drücken.');
        else if (value === 'salve')
            say('Spiel startet.');
        else if (value === 'auswerfen')
            say('Diskette wird ausgeworfen.');
        else if (value === 'fehler') {
            say('Spiel momentan nicht erreichbar.');
            if (message)
                message.textContent = UNREACHABLE;
            retry?.focus({ preventScroll: true });
        }
        if (value === 'eingesteckt' && machine.dataset['zugang'] === 'wartet')
            void zugangPruefen();
        if (value === 'eingesteckt' && lpZiel) {
            const ziel = lpZiel;
            window.setTimeout(() => { if (lpZiel === ziel)
                window.location.assign(ziel); }, lpHalt());
        }
    };
    const ZUGANG_TIMEOUT_MS = 10000;
    function zugangFetch(url, init, outer) {
        const controller = new AbortController(), abort = () => controller.abort();
        outer?.addEventListener('abort', abort, { once: true });
        return new Promise((resolve, reject) => {
            const timer = window.setTimeout(() => { controller.abort(); reject(new Error('Zeitlimit')); }, ZUGANG_TIMEOUT_MS);
            fetch(url, { ...init, signal: controller.signal }).then(resolve, reject).finally(() => { window.clearTimeout(timer); outer?.removeEventListener('abort', abort); });
        });
    }
    function requestAccess(name, login, signal) {
        return new Promise(resolve => {
            const dialog = document.createElement('dialog');
            dialog.className = 'zugang-dialog';
            dialog.innerHTML = '<form><h2></h2><p>Geschlossene Spielvorschau.</p><label>Passwort<input type="password" name="password" autocomplete="current-password" required></label><p role="status"></p><button type="submit">ÖFFNEN</button><button type="button" class="zugang-cancel">ZURÜCK</button></form>';
            const heading = dialog.querySelector('h2');
            if (heading)
                heading.textContent = name;
            document.body.append(dialog);
            let ended = false;
            const finish = (ok) => { if (ended)
                return; ended = true; signal.removeEventListener('abort', abort); dialog.close(); dialog.remove(); resolve(ok); };
            const abort = () => finish(false);
            signal.addEventListener('abort', abort, { once: true });
            dialog.addEventListener('cancel', () => finish(false));
            dialog.querySelector('.zugang-cancel').addEventListener('click', () => finish(false));
            dialog.querySelector('form').addEventListener('submit', async (event) => { event.preventDefault(); const input = dialog.querySelector('input'), button = dialog.querySelector('button[type=submit]'); button.disabled = true; try {
                const res = await zugangFetch(login, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ password: input.value }), credentials: 'same-origin' }, signal);
                input.value = '';
                if (res.ok) {
                    finish(true);
                    return;
                }
                dialog.querySelector('[role=status]').textContent = res.status === 401 ? 'Passwort nicht erkannt.' : res.status === 429 ? 'Bitte später erneut versuchen.' : UNREACHABLE;
            }
            catch {
                if (!signal.aborted)
                    dialog.querySelector('[role=status]').textContent = 'Verbindung fehlgeschlagen.';
            } button.disabled = false; });
            if (signal.aborted)
                finish(false);
            else
                dialog.showModal();
        });
    }
    const einheit = new LadeEinheit({ schedule: (fn, ms) => window.setTimeout(fn, ms), cancel: id => window.clearTimeout(id) }, { phase, cue: value => sound.play(value), fortschritt: showProgress, navigate: url => window.location.assign(url), visible: () => !document.hidden }, async (url, signal, fortschritt) => {
        const zugang = selected?.dataset['zugang'];
        if (zugang) {
            if (isOffline())
                return false;
            const status = await zugangFetch(zugang + 'status', { cache: 'no-store' }, signal);
            if (!status.ok)
                return false;
        }
        const response = await fetch(url, { method: 'HEAD', cache: 'no-store', signal });
        if (!response.ok)
            return false;
        fortschritt(100);
        return true;
    });
    phase('bereit');
    function stopClip() { video?.pause(); }
    function showShelf() {
        stopClip();
        lpZiel = null;
        delete machine.dataset['lp'];
        machine.dataset['view'] = 'shelf';
        if (details)
            details.hidden = true;
        if (controls)
            controls.hidden = true;
        for (const disk of disks) {
            disk.classList.remove('focused');
            disk.setAttribute('aria-expanded', 'false');
        }
    }
    function zurueck() {
        if ((machine.dataset['view'] !== 'details' && machine.dataset['view'] !== 'launch') || einheit.phase === 'start')
            return;
        if (einheit.phase === 'salve') {
            sound.stop();
            machine.dataset['view'] = 'details';
            if (details)
                details.hidden = false;
            if (controls)
                controls.hidden = false;
        }
        stopClip();
        lpZiel = null;
        if (zugangFehler) {
            zugangFehler = false;
            if (error)
                error.hidden = true;
        }
        einheit.auswerfen(() => { if (zugangsSeite) {
            window.location.assign('/');
            return;
        } showShelf(); selected?.focus({ preventScroll: true }); }, reduced());
    }
    function ladeBild(disk) {
        const image = disk.querySelector('img');
        if (image && ladeDisk)
            ladeDisk.src = image.src;
        if (image)
            document.getElementById('loaded-disk')?.setAttribute('href', image.src);
        const id = disk.dataset['game'];
        machine.style.setProperty('--spark', id === 'satisfaktion' ? '#e8dfc9' : id === 'klbn8' ? '#a0141a' : id === 'korporation' ? '#a88a4a' : '#b9b5ab');
        showProgress(0);
    }
    function mitteSetzen() {
        const mech = machine.querySelector('.mechanism');
        if (!mech || typeof getComputedStyle !== 'function')
            return;
        machine.style.setProperty('--mitte-x', '0px');
        machine.style.setProperty('--mitte-y', '0px');
        const [ox = 0, oy = 0] = getComputedStyle(mech).transformOrigin.split(' ').map(parseFloat), box = mech.getBoundingClientRect(), flaeche = machine.getBoundingClientRect();
        if (!mech.offsetWidth || !mech.offsetHeight)
            return;
        const x = box.left + ox / mech.offsetWidth * box.width, y = box.top + oy / mech.offsetHeight * box.height;
        machine.style.setProperty('--mitte-x', `${Math.round(flaeche.left + flaeche.width / 2 - x)}px`);
        machine.style.setProperty('--mitte-y', `${Math.round(flaeche.top + flaeche.height / 2 - y)}px`);
    }
    function einlegenUndWeiter(disk) {
        if (lpZiel || einheit.phase !== 'bereit')
            return;
        selected = disk;
        stopClip();
        lpZiel = disk.href;
        for (const item of disks)
            item.classList.toggle('focused', item === disk);
        machine.dataset['lp'] = '1';
        machine.dataset['view'] = 'details';
        if (details) {
            details.hidden = false;
            details.scrollTop = 0;
        }
        if (controls)
            controls.hidden = false;
        mitteSetzen();
        ladeBild(disk);
        einheit.einstecken(disk.href, { spielbar: false, reduziert: reduced() });
        phase(einheit.phase);
    }
    function insert(disk) {
        const spiel = spielVon(disk);
        if (selected !== disk || !spiel || einheit.phase !== 'bereit')
            return;
        mitteSetzen();
        ladeBild(disk);
        einheit.einstecken(disk.href, { spielbar: spiel.ready && !disk.dataset['zugang'], reduziert: reduced(), anlegen: zugangsSeite });
    }
    function zeigeClip(spiel) { if (!video)
        return; video.hidden = false; video.src = spiel.clip; video.poster = spiel.poster; video.style.backgroundImage = spiel.poster ? `url("${spiel.poster}")` : ''; video.setAttribute('aria-label', `Spielvorschau ${spiel.name}`); video.load(); }
    function zugangGestoert() { zugangFehler = true; say('Spiel momentan nicht erreichbar.'); if (message)
        message.textContent = UNREACHABLE; if (error)
        error.hidden = false; retry?.focus({ preventScroll: true }); }
    async function zugangPruefen() {
        const disk = selected, zugang = disk?.dataset['zugang'], spiel = spielVon(disk);
        if (!disk || !zugang || !spiel || zugangLaeuft)
            return;
        if (isOffline()) {
            zugangGestoert();
            return;
        }
        zugangLaeuft = true;
        const check = document.getElementById('zugang-check');
        if (check)
            check.hidden = false;
        say('Zugang wird geprüft.');
        let frei = false;
        try {
            const status = await zugangFetch(zugang + 'status', { cache: 'no-store' });
            if (check)
                check.hidden = true;
            if (status.status === 401) {
                if (!await requestAccess(spiel.name, zugang + 'login', new AbortController().signal)) {
                    zurueck();
                    return;
                }
                frei = true;
            }
            else if (status.ok)
                frei = true;
        }
        catch { }
        finally {
            zugangLaeuft = false;
            if (check)
                check.hidden = true;
        }
        if (selected !== disk || machine.dataset['zugang'] !== 'wartet')
            return;
        if (!frei) {
            zugangGestoert();
            return;
        }
        delete machine.dataset['zugang'];
        zeigeClip(spiel);
        title?.focus({ preventScroll: true });
        einheit.nachladen();
    }
    let tippLaeuft = false;
    const TON_WARTEN_MS = 500;
    function einlegenBereit(an) {
        const hinweis = document.getElementById('einlegen-hinweis');
        if (!an) {
            delete machine.dataset['einlegen'];
            if (hinweis)
                hinweis.hidden = true;
            return;
        }
        machine.dataset['einlegen'] = 'tippen';
        if (hinweis) {
            hinweis.textContent = media('(pointer: coarse)') ? 'ZUM EINLEGEN ANTIPPEN' : 'ZUM EINLEGEN KLICKEN';
            hinweis.hidden = false;
        }
    }
    async function openDetails(disk) {
        const spiel = spielVon(disk), id = disk.dataset['game'];
        if (!spiel || einheit.phase === 'salve' || einheit.phase === 'start')
            return;
        if (selected === disk && machine.dataset['view'] === 'details' && einheit.phase !== 'auswerfen')
            return;
        selected = disk;
        stopClip();
        prefetch(disk);
        const gesperrt = Boolean(disk.dataset['zugang']);
        if (title)
            title.textContent = spiel.name;
        if (description)
            description.textContent = spiel.description;
        const download = document.getElementById('detail-download');
        if (download) {
            download.href = disk.href + '?download=1';
            download.hidden = !spiel.ready || id === 'klbn8';
        }
        const appstore = document.getElementById('detail-appstore');
        if (appstore) {
            const ziel = id && isGameId(id) ? APPSTORE[id] : undefined;
            appstore.hidden = !ziel;
            if (ziel) {
                const preis = id && isGameId(id) ? APPSTORE_PREIS[id] : undefined;
                appstore.href = ziel;
                appstore.textContent = preis ? `APP STORE · ${preis}` : 'APP STORE';
                appstore.setAttribute('aria-label', `${spiel.name} im App Store öffnen${preis ? `, ${preis}` : ''}`);
            }
        }
        const youtube = document.getElementById('detail-youtube');
        if (youtube)
            youtube.hidden = id !== 'wutbuergaz';
        const share = document.getElementById('detail-share');
        if (share)
            share.hidden = gesperrt;
        const bald = id === 'klbn8' && !spiel.ready;
        if (play && (bald || play.dataset['bald'])) {
            if (bald) {
                play.dataset['bald'] = '1';
                play.textContent = 'SOON';
                play.setAttribute('aria-label', 'Bald spielbar');
            }
            else {
                delete play.dataset['bald'];
                play.textContent = 'START';
                play.setAttribute('aria-label', 'Spiel starten');
            }
        }
        const nurStore = !spiel.ready && Boolean(id && isGameId(id) && APPSTORE[id]);
        if (play)
            play.hidden = nurStore;
        if (availability)
            availability.hidden = spiel.ready || bald || nurStore;
        if (age) {
            age.textContent = spiel.age ? `AB ${spiel.age}` : '';
            age.hidden = !spiel.age;
        }
        for (const item of disks) {
            item.classList.toggle('focused', item === disk);
            item.setAttribute('aria-expanded', String(item === disk));
        }
        machine.dataset['view'] = 'details';
        if (details) {
            details.hidden = false;
            details.scrollTop = 0;
        }
        if (controls)
            controls.hidden = false;
        if (gesperrt)
            machine.dataset['zugang'] = 'wartet';
        else {
            zeigeClip(spiel);
            title?.focus({ preventScroll: true });
        }
        if (einheit.phase === 'bereit')
            insert(disk);
        else
            einheit.auswerfen(() => insert(disk), reduced());
        phase(einheit.phase);
    }
    function verdrahte(disk) {
        const storeZiel = disk.dataset['game'] && isGameId(disk.dataset['game']) ? APPSTORE[disk.dataset['game']] : undefined;
        if (storeZiel && !disk.querySelector('.disk-app')) {
            const aufkleber = document.createElement('span');
            aufkleber.className = 'disk-app';
            aufkleber.textContent = 'APP STORE';
            aufkleber.setAttribute('aria-hidden', 'true');
            aufkleber.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); window.open(storeZiel, '_blank', 'noopener'); });
            disk.append(aufkleber);
        }
        disk.addEventListener('pointerenter', () => { prefetch(disk); if (machine.dataset['view'] !== 'details')
            sound.play('plastic'); });
        disk.addEventListener('focus', () => prefetch(disk));
        disk.addEventListener('pointerdown', () => { void sound.unlock(); });
        disk.addEventListener('click', event => {
            if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
                return;
            event.preventDefault();
            if (disk.dataset['extern'] === 'lp') {
                void sound.unlock();
                einlegenUndWeiter(disk);
                return;
            }
            if (machine.dataset['einlegen'] === 'tippen') {
                if (tippLaeuft)
                    return;
                tippLaeuft = true;
                const hinweis = document.getElementById('einlegen-hinweis');
                if (hinweis)
                    hinweis.hidden = true;
                void Promise.race([sound.unlock(), new Promise(resolve => { setTimeout(resolve, TON_WARTEN_MS); })]).then(() => { tippLaeuft = false; einlegenBereit(false); void openDetails(disk); });
                return;
            }
            void sound.unlock();
            openDetails(disk);
        });
    }
    for (const disk of disks)
        verdrahte(disk);
    const REGAL_STATUS = '/rwk/status', REGAL_TIMEOUT_MS = 1200;
    async function weitereDiskette(signal) {
        const status = await fetch(REGAL_STATUS, { credentials: 'same-origin', cache: 'no-store', signal });
        if (status.status !== 204)
            return null;
        const statusUrl = new URL(REGAL_STATUS, window.location.href), bereich = new URL('./', statusUrl).pathname;
        const imBereich = (value, basis) => { if (!value)
            return null; try {
            const url = new URL(value, basis);
            return url.origin === statusUrl.origin && url.pathname.startsWith(bereich) ? url.pathname + url.search : null;
        }
        catch {
            return null;
        } };
        const angabe = imBereich(status.headers?.get('x-regal'), statusUrl);
        if (!angabe)
            return null;
        const quelle = new URL(angabe, statusUrl);
        const response = await fetch(quelle.href, { credentials: 'same-origin', cache: 'no-store', signal });
        if (!response.ok)
            return null;
        const data = await response.json();
        const text = (key) => typeof data[key] === 'string' && data[key].length > 0 && data[key].length <= 200 ? data[key] : null;
        const pfad = (key) => imBereich(text(key), quelle);
        const game = text('game'), name = text('name'), href = pfad('href'), zugang = pfad('zugang'), clip = pfad('clip'), bild = pfad('bild');
        if (!game || !/^[a-z]{2,20}$/.test(game) || isGameId(game) || !name || !href || !zugang || !zugang.endsWith('/') || !clip || !bild)
            return null;
        const disk = document.createElement('a');
        disk.className = 'disk disk-drei';
        disk.href = href;
        Object.assign(disk.dataset, { game, zugang, name, beschreibung: text('beschreibung') ?? '', clip, poster: pfad('poster') ?? '', alter: text('alter') ?? '' });
        disk.setAttribute('aria-label', `${name} ansehen`);
        disk.setAttribute('aria-controls', 'game-details');
        disk.setAttribute('aria-expanded', 'false');
        const image = document.createElement('img');
        image.width = 720;
        image.height = 740;
        image.alt = name;
        image.draggable = false;
        image.src = bild;
        disk.append(image);
        return signal.aborted ? null : disk;
    }
    const REGAL_FENSTER = 5;
    let regalStart = 0;
    function regalPlaetze() {
        const n = disks.length;
        machine.dataset['regal'] = n >= 3 ? 'drei' : 'zwei';
        machine.dataset['anzahl'] = String(Math.min(n, REGAL_FENSTER));
        if (n > REGAL_FENSTER)
            regalStart = ((regalStart % n) + n) % n;
        else
            regalStart = 0;
        disks.forEach((d, i) => { const k = n > REGAL_FENSTER ? ((i - regalStart + n) % n) : i; if (d.dataset)
            d.dataset['platz'] = k < REGAL_FENSTER ? String(k + 1) : '0'; d.tabIndex = k < REGAL_FENSTER ? 0 : -1; });
        for (const id of ['regal-zurueck', 'regal-weiter']) {
            const b = document.getElementById(id);
            if (b)
                b.hidden = n <= REGAL_FENSTER;
        }
    }
    const blaettern = (schritt) => { if (disks.length <= REGAL_FENSTER || machine.dataset['view'] !== 'shelf')
        return; regalStart += schritt; regalPlaetze(); sound.play('plastic'); };
    document.getElementById('regal-zurueck')?.addEventListener('click', () => blaettern(-1));
    document.getElementById('regal-weiter')?.addEventListener('click', () => blaettern(1));
    {
        const flaeche = document.querySelector?.('.disks');
        let x0 = null;
        flaeche?.addEventListener('pointerdown', e => { x0 = e.clientX; });
        flaeche?.addEventListener('pointerup', e => { if (x0 === null)
            return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 50)
            blaettern(dx < 0 ? 1 : -1); });
    }
    function regalSetzen() {
        if (zugangsSeite) {
            delete machine.dataset['regal'];
            return;
        }
        if (isOffline()) {
            regalPlaetze();
            return;
        }
        machine.dataset['regal'] = 'prueft';
        const controller = new AbortController();
        let fertig = false;
        const ende = (disk) => {
            if (fertig)
                return;
            fertig = true;
            window.clearTimeout(timer);
            const shelf = disks[disks.length - 1]?.parentElement;
            const wut = disks.find(item => item.dataset['game'] === 'wutbuergaz'), satis = disks.find(item => item.dataset['game'] === 'satisfaktion');
            if (disk && shelf) {
                disk.querySelector('img')?.addEventListener('error', () => { if (selected === disk && machine.dataset['view'] !== 'shelf')
                    return; const index = disks.indexOf(disk); if (index >= 0)
                    disks.splice(index, 1); disk.parentElement?.removeChild(disk); regalPlaetze(); }, { once: true });
                machine.dataset['regalNeu'] = '1';
                window.setTimeout(() => { delete machine.dataset['regalNeu']; }, 120);
                if (wut && satis && disks.indexOf(wut) > disks.indexOf(satis))
                    shelf.insertBefore(wut, satis);
                shelf.append(disk);
                disks.push(disk);
                verdrahte(disk);
                const busy = einheit.phase === 'salve' || einheit.phase === 'start';
                disk.tabIndex = busy ? -1 : 0;
            }
            regalPlaetze();
        };
        const timer = window.setTimeout(() => { controller.abort(); ende(null); }, REGAL_TIMEOUT_MS);
        weitereDiskette(controller.signal).then(ende, () => ende(null));
    }
    try {
        regalSetzen();
    }
    catch {
        regalPlaetze();
    }
    play?.addEventListener('click', () => { if (einheit.phase !== 'geladen')
        return; stopClip(); void sound.unlock().then(() => { einheit.start(); }); });
    document.getElementById('detail-share')?.addEventListener('click', () => { const id = selectedGame(); if (id === 'klbn8')
        void shareLink('KLBN8', new URL('/klbn8/', 'https://arcade47.de').href);
    else if (id)
        void shareGame(id); });
    back?.addEventListener('click', zurueck);
    retry?.addEventListener('click', () => { void sound.unlock(); if (zugangFehler) {
        zugangFehler = false;
        if (error)
            error.hidden = true;
        void zugangPruefen();
        return;
    } einheit.nochmal(); });
    cancel?.addEventListener('click', zurueck);
    window.addEventListener('keydown', event => { if (event.key === 'Escape' && !ageGateLocked)
        zurueck(); });
    const reset = () => { einheit.reset(); showShelf(); if (zugangsSeite && !ageGateLocked)
        einlegenBereit(true); };
    window.addEventListener('pagehide', reset);
    window.addEventListener('pageshow', event => { if (event.persisted)
        reset(); });
    const needGate = !ageConfirmed();
    if (deepLink && zugangsSeite) {
        if (!needGate)
            einlegenBereit(true);
    }
    else if (deepLink)
        openDetails(deepLink);
    else if (!deepLink) {
        selected = disks.find(disk => disk.dataset['game'] === 'satisfaktion') ?? null;
        selected?.classList.add?.('preferred');
        selected?.setAttribute('aria-current', 'true');
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden)
        stopClip();
    else
        einheit.resume(); });
    const intro = document.getElementById('studio-intro'), hint = document.getElementById('intro-hint'), gate = document.getElementById('intro-gate'), ageOk = document.getElementById('intro-age-ok');
    const INTRO_KEY = 'a47-intro-gesehen';
    const introSeen = () => { try {
        return sessionStorage.getItem(INTRO_KEY) === '1';
    }
    catch {
        return false;
    } };
    if (intro && (needGate || (!deepLink && !introSeen() && !document.hidden))) {
        ageGateLocked = needGate;
        const blocked = new Map();
        if (needGate)
            for (const child of Array.from(machine.children ?? []))
                if (child !== intro) {
                    blocked.set(child, child.inert);
                    child.inert = true;
                }
        const media = (query) => { try {
            return window.matchMedia?.(query).matches ?? false;
        }
        catch {
            return false;
        } };
        if (hint)
            hint.textContent = '';
        if (gate)
            gate.hidden = !needGate;
        intro.dataset['gate'] = needGate ? '1' : '0';
        const sequence = new StudioIntro({ schedule: (fn, ms) => window.setTimeout(fn, ms), cancel: id => window.clearTimeout(id) }, {
            phase: value => { intro.dataset['phase'] = value; },
            shot: () => { void sound.unlock().then(() => sound.play('shot')); },
            finished: () => { intro.hidden = true; ageGateLocked = false; for (const [child, wasInert] of blocked)
                child.inert = wasInert; if (zugangsSeite && needGate && deepLink)
                einlegenBereit(true); try {
                sessionStorage.setItem(INTRO_KEY, '1');
            }
            catch { } intro.removeEventListener('pointerdown', onPointerDown); intro.removeEventListener('pointerup', onPointerUp); window.removeEventListener('keydown', onKey, true); document.removeEventListener('visibilitychange', onVisibility); ageOk?.removeEventListener('click', onAgeOk); }
        }, media('(prefers-reduced-motion: reduce)') || Boolean(deepLink), needGate);
        const onPointerDown = (event) => { if (!needGate && event.pointerType === 'mouse' && event.button === 0)
            sequence.gesture(); };
        const onPointerUp = (event) => { if (!needGate && event.pointerType !== 'mouse')
            sequence.gesture(); };
        const onKey = (event) => { if (needGate)
            return; if (event.key === 'Escape')
            sequence.skip();
        else if (!['Shift', 'Control', 'Alt', 'Meta'].includes(event.key))
            sequence.gesture(); };
        const onVisibility = () => { if (document.hidden)
            sequence.hidden(); };
        const onAgeOk = (event) => { event.preventDefault(); event.stopPropagation(); confirmAge(); sequence.gesture(); };
        intro.hidden = false;
        sequence.start();
        intro.addEventListener('pointerdown', onPointerDown);
        intro.addEventListener('pointerup', onPointerUp);
        window.addEventListener('keydown', onKey, true);
        document.addEventListener('visibilitychange', onVisibility);
        ageOk?.addEventListener('click', onAgeOk);
        if (needGate)
            ageOk?.focus?.({ preventScroll: true });
    }
}
