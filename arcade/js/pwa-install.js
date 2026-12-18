import { track } from './traffic.js';
import { StudioIntro } from './studio-boot.js';
export function appTarget(game, origin) { return new URL(game === 'satisfaktion' ? '/satisfaktion/' : '/arcade/', origin).href; }
const DETAIL_PATH = { satisfaktion: '/mensur/', wutbuergaz: '/wutbuergaz/' };
export function detailTarget(game) { return new URL(DETAIL_PATH[game], 'https://arcade47.de').href; }
export function isStandalone() { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }
export async function shareLink(title, url, counted) {
    try {
        if (navigator.share) {
            await navigator.share({ title, url });
            counted?.('share');
            return true;
        }
        await navigator.clipboard.writeText(url);
        counted?.('copy');
        return true;
    }
    catch {
        return false;
    }
}
export async function shareGame(game) {
    return shareLink(game === 'satisfaktion' ? 'SATISFAKTION' : 'WUTBÜRGAZ', detailTarget(game) + '?via=teilen', way => track(`${way}-${game}`));
}
export function appleMobile(device) {
    return /iPhone|iPad|iPod/.test(device.userAgent) || (device.platform === 'MacIntel' && device.maxTouchPoints > 1);
}
export function installationGuide(apple) {
    return apple ? '<h3 tabindex="-1">AUF DEM IPHONE / IPAD</h3><p>Safari speichert die Diskette über sein eigenes Menü:</p><ol><li>In Safari <strong>Menü ≡ → Teilen ↑</strong> öffnen. Ist das Teilen-Symbol bereits sichtbar, direkt darauf tippen.</li><li><strong>„Zum Home-Bildschirm“</strong> antippen.</li><li>Falls vorhanden: <strong>„Als Web-App öffnen“</strong> einschalten. Dann <strong>„Hinzufügen“</strong>.</li></ol><p>Fehlt der Eintrag? Unter „Aktionen bearbeiten“ ergänzen.</p><p>Danach über die Diskette starten. Beim ersten Start mit Netz öffnen und DOWNLOAD abschließen.</p>' : '<h3 tabindex="-1">ALS APP SPEICHERN</h3><p>Im Browsermenü <strong>„App installieren“</strong> oder <strong>„Zum Startbildschirm hinzufügen“</strong> öffnen und bestätigen.</p><p>Falls dein Browser keine Installation anbietet, das Spiel in Chrome, Edge oder Safari öffnen.</p><p>Danach über die Diskette starten. Beim ersten Start mit Netz öffnen und DOWNLOAD abschließen.</p>';
}
export function initGameApp(game, download, logo, tools) {
    const dialog = document.createElement('dialog');
    if (typeof dialog.showModal !== 'function')
        return;
    dialog.className = 'pwa-dialog';
    dialog.setAttribute('aria-label', 'Spiel speichern');
    const guideId = 'pwa-guide-' + game;
    dialog.innerHTML = '<button class="pwa-close" type="button" aria-label="Schließen">×</button><h2>BESTE ERFAHRUNG:</h2><div class="pwa-save"><p>Spiel speichern. Danach auch ohne Netz spielen.</p><button class="pwa-download" type="button">DOWNLOAD</button><progress max="100" value="0" hidden aria-label="Download-Fortschritt"></progress></div><p class="pwa-status" role="status"></p><button class="pwa-install" type="button" hidden aria-controls="' + guideId + '" aria-expanded="false">INSTALLATIONSANLEITUNG</button><section class="pwa-instructions" id="' + guideId + '" hidden>' + installationGuide(appleMobile(navigator)) + '<button class="pwa-guide-back" type="button">ZURÜCK</button></section>';
    document.body.append(dialog);
    let prompt = null, busy = false, ready = false, installed = isStandalone(), installing = false;
    const button = dialog.querySelector('.pwa-download'), bar = dialog.querySelector('progress'), status = dialog.querySelector('.pwa-status'), install = dialog.querySelector('.pwa-install'), instructions = dialog.querySelector('.pwa-instructions'), savePanel = dialog.querySelector('.pwa-save');
    const refreshInstall = () => { install.hidden = installed || !ready || !instructions.hidden; install.textContent = prompt ? 'APP INSTALLIEREN' : appleMobile(navigator) ? 'SO GEHT’S AUF DEM IPHONE / IPAD' : 'INSTALLATIONSANLEITUNG'; install.disabled = installing; };
    const showGuide = () => { savePanel.hidden = true; install.hidden = true; install.setAttribute('aria-expanded', 'true'); instructions.hidden = false; instructions.querySelector('h3').focus(); };
    dialog.querySelector('.pwa-guide-back').addEventListener('click', () => { instructions.hidden = true; savePanel.hidden = false; install.setAttribute('aria-expanded', 'false'); refreshInstall(); install.focus(); });
    const key = 'arcade47.install-hint.' + game;
    const show = () => { if (!dialog.open)
        dialog.showModal(); };
    const dismissed = () => { try {
        return localStorage.getItem(key) === '1';
    }
    catch {
        return false;
    } };
    dialog.querySelector('.pwa-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => { try {
        localStorage.setItem(key, '1');
    }
    catch { } });
    window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); if (!installed) {
        prompt = event;
        refreshInstall();
    } });
    window.addEventListener('appinstalled', () => { installed = true; prompt = null; track(`install-${game}`); status.textContent = 'Auf dem Home-Bildschirm gespeichert.'; instructions.hidden = true; savePanel.hidden = false; refreshInstall(); });
    button.addEventListener('click', () => {
        if (busy)
            return;
        busy = true;
        button.disabled = true;
        bar.hidden = false;
        status.textContent = 'Spiel wird gespeichert …';
        track(`download-${game}`);
        void download(percent => { bar.value = percent; status.textContent = 'Spiel wird gespeichert … ' + percent + ' %'; }).then(() => { ready = true; bar.value = 100; status.textContent = 'Offline bereit.'; button.textContent = 'ERNEUT SPEICHERN'; refreshInstall(); track(`offline-${game}`); }).catch(error => { status.textContent = error instanceof Error ? error.message : 'Speichern fehlgeschlagen. Erneut versuchen.'; }).finally(() => { busy = false; button.disabled = false; });
    });
    install.addEventListener('click', () => {
        if (installing || installed)
            return;
        if (!prompt) {
            showGuide();
            return;
        }
        const chosen = prompt;
        prompt = null;
        installing = true;
        refreshInstall();
        void (async () => { try {
            await chosen.prompt();
            const choice = await chosen.userChoice;
            if (!installed)
                status.textContent = choice.outcome === 'accepted' ? 'Installation bestätigt. Die Diskette wird hinzugefügt.' : 'Installation abgebrochen. Du kannst die Anleitung öffnen.';
        }
        catch {
            if (!installed) {
                status.textContent = 'Bitte über das Browsermenü installieren.';
                showGuide();
            }
        }
        finally {
            installing = false;
            refreshInstall();
        } })();
    });
    if (tools) {
        const save = document.createElement('button');
        save.type = 'button';
        save.textContent = 'DOWNLOAD';
        save.addEventListener('click', () => { show(); if (!ready && !busy)
            button.click(); });
        const share = document.createElement('button');
        share.type = 'button';
        share.textContent = 'TEILEN';
        let shareReset = 0;
        share.addEventListener('click', () => { clearTimeout(shareReset); share.textContent = 'TEILEN …'; void shareGame(game).then(ok => { share.textContent = !ok ? 'NICHT GETEILT' : !navigator.share ? 'LINK KOPIERT' : 'TEILEN'; shareReset = window.setTimeout(() => { share.textContent = 'TEILEN'; }, 2000); }); });
        tools.append(save, share);
    }
    const requested = new URL(location.href).searchParams.get('download') === '1';
    if (isStandalone()) {
        const splash = document.createElement('div');
        splash.className = 'pwa-intro';
        const image = document.createElement('img');
        image.src = logo;
        image.alt = 'ARCADE47 STUDIO';
        const claim = document.createElement('p');
        claim.textContent = 'NO COINS. NO MASTERS. NO MERCY.';
        splash.append(image, claim);
        document.body.append(splash);
        const sequence = new StudioIntro({ schedule: (fn, ms) => window.setTimeout(fn, ms), cancel: id => clearTimeout(id) }, { phase: value => { splash.dataset.phase = value; }, shot: () => { }, finished: () => splash.remove() }, window.matchMedia('(prefers-reduced-motion: reduce)').matches);
        sequence.start();
        window.setTimeout(() => sequence.gesture(), 1100);
        splash.addEventListener('click', () => sequence.gesture());
    }
    else if (requested || !dismissed()) {
        show();
        if (requested)
            button.click();
    }
}
