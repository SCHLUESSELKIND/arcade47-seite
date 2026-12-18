import { setPresencePlaying } from './presence.js';
import { track } from './traffic.js';
import { ATTACK_ROSTER } from './attack-roster.js';
import { ATTACK_LABELS } from './combat.js';
import { ROSTER, CHARACTER_IDS, isCharacterId } from './roster.js';
import { loadFigures, loadImage } from './figures.js';
import { cleanAtlas } from './animation.js';
import { STAGE_IDS, STAGES, HOME_STAGES, WORLDS, isStageId, allowedStage, stageWorld } from './media.js';
import { SelectionVoice, SELECTION_QUOTES } from './selection-voice.js';
import { SIGNATURES } from './signatures.js';
import { guardGameGestures, requestGameFullscreen, usesMobileControls } from './mobile-mode.js';
import { TouchInput, bindTouchControls } from './touch-input.js';
import { bindPress } from './press.js';
import { controllerMenu } from './controller-menu.js';
import { GamepadInput } from './gamepad.js';
import { GameAudio } from './audio.js';
import { remainingSeconds } from './match.js';
import { isDifficulty } from './cpu.js';
import { GAME_KEYS } from './keyboard.js';
import { ProbeSession } from './session.js';
import { render } from './render.js';
import { FightIntro } from './intro.js';
import { TournamentIntro } from './tournament-intro.js';
import { Tournament } from './tournament.js';
import { ArcadeFlow } from './flow.js';
import { SelectionMenu } from './selection.js';
function element(id, kind) {
    const value = document.getElementById(id);
    if (!(value instanceof kind))
        throw new Error(`Fehlendes Element: ${id}`);
    return value;
}
const canvas = element('arena', HTMLCanvasElement);
const context = canvas.getContext('2d');
if (!context)
    throw new Error('Canvas 2D ist nicht verfügbar.');
const ctx = context;
const flow = new ArcadeFlow(), intro = new FightIntro();
const mobileInput = window.matchMedia?.('(hover: none) and (pointer: coarse)');
let mobileSession = false;
const compactHud = () => mobileSession || usesMobileControls(mobileInput?.matches ?? false, navigator.maxTouchPoints ?? 0);
let controllerConnected = false, rotationRequired = false;
let reviewFreeze = false, reviewPortrait = null, reviewPaused = false;
const portraitViewport = window.matchMedia?.('(orientation: portrait)');
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const skipReplayButton = element('skip-replay', HTMLButtonElement);
skipReplayButton.addEventListener('click', () => { session.replay.skip(); refreshTelemetry(); });
const skipIntroButton = element('skip-intro', HTMLButtonElement);
const modeScreen = element('mode-screen', HTMLElement);
const singleModeButton = element('single-mode', HTMLButtonElement), tournamentModeButton = element('tournament-mode', HTMLButtonElement);
const titleScreen = element('title-screen', HTMLElement), selectionScreen = element('selection-screen', HTMLElement), fightScreen = element('fight-screen', HTMLElement);
const openButton = element('open-game', HTMLButtonElement), fightButton = element('start-fight', HTMLButtonElement);
const selectionStatus = element('selection-status', HTMLElement);
const controlsLegend = element('controls-legend', HTMLElement);
const playerTab = element('pick-player', HTMLButtonElement), opponentTab = element('pick-opponent', HTMLButtonElement);
let wantsSound = true;
const pauseButton = element('pause', HTMLButtonElement);
const resetButton = element('reset', HTMLButtonElement);
const nextButton = element('next-round', HTMLButtonElement);
const matchStatus = element('match-status', HTMLOutputElement);
const worldSelect = element('world-select', HTMLSelectElement);
const stageLabel = element('stage-label', HTMLSpanElement);
const soundButton = element('sound-toggle', HTMLButtonElement);
const soundStatus = element('sound-status', HTMLSpanElement);
const audio = new GameAudio(), gamepad = new GamepadInput(), selectionVoice = new SelectionVoice();
const controllerStatus = element('controller-status', HTMLElement);
const touchInput = new TouchInput(), touchRoot = element('touch-controller', HTMLElement);
const touchEnabled = () => flow.canTick && !session.paused && !rotationRequired && !session.replay.active && session.match.phase === 'fighting';
const clearButtons = bindTouchControls(touchRoot, touchInput, touchEnabled, enableGameAudio);
const clearTouch = clearButtons;
const rotateDevice = element('rotate-device', HTMLElement);
element('rotate-back', HTMLButtonElement).addEventListener('click', () => openTitle());
element('mobile-home', HTMLButtonElement).addEventListener('click', () => openTitle());
guardGameGestures(document.body, () => compactHud() && flow.screen !== 'title', target => (flow.screen === 'selection' || flow.screen === 'stage') && target instanceof HTMLElement && selectionScreen.contains(target));
let stageId = 'qualmen';
let world = stageWorld(stageId);
let background = null;
worldSelect.replaceChildren();
for (const id of STAGE_IDS) {
    const option = document.createElement('option');
    option.value = id;
    option.textContent = `${STAGES[id].name} · ${WORLDS[stageWorld(id)].name}`;
    worldSelect.append(option);
}
worldSelect.value = world;
const playerSelect = element('player-figure', HTMLSelectElement);
let player = 'mandy';
let loadedPair = '';
let opponent = 'kevin';
let selectionRevision = 0;
const opponentSelect = element('opponent-figure', HTMLSelectElement);
for (const select of [playerSelect, opponentSelect]) {
    select.replaceChildren();
    for (const id of CHARACTER_IDS) {
        const option = document.createElement('option');
        option.value = id;
        option.textContent = `${ROSTER[id].name} · ${ROSTER[id].world}`;
        select.append(option);
    }
}
playerSelect.value = player;
opponentSelect.value = opponent;
const status = element('status', HTMLSpanElement);
const frameCount = element('frame-count', HTMLOutputElement);
const inputState = element('input-state', HTMLOutputElement);
const session = new ProbeSession();
const modeSelect = element('mode-select', HTMLSelectElement), tournamentStatus = element('tournament-status', HTMLElement);
modeSelect.value = 'single';
let tournament = null;
let tournamentLoading = false, tournamentLoadRevision = 0;
const roundsSelect = element('rounds-select', HTMLSelectElement), difficultySelect = element('difficulty-select', HTMLSelectElement);
roundsSelect.value = '3';
difficultySelect.value = 'kirmesboxer';
function configureMatch() {
    session.configure({ rounds: modeSelect.value === 'tournament' ? 1 : roundsSelect.value === '1' ? 1 : 3, difficulty: isDifficulty(difficultySelect.value) ? difficultySelect.value : 'kirmesboxer', tournament: modeSelect.value === 'tournament' });
    pause('Auswahl');
}
for (const select of [roundsSelect, difficultySelect, modeSelect])
    select.addEventListener('change', () => {
        tournament = null;
        menu.lockOpponent(modeSelect.value === 'tournament');
        configureMatch();
    });
let lastTelemetry = 0;
let figures = null;
let figureError = false;
const menu = new SelectionMenu({ grid: element('fighter-grid', HTMLElement), worlds: element('world-grid', HTMLElement),
    playerPortrait: element('player-portrait', HTMLCanvasElement), opponentPortrait: element('opponent-portrait', HTMLCanvasElement),
    playerName: element('player-name', HTMLElement), opponentName: element('opponent-name', HTMLElement),
    playerWorld: element('player-world', HTMLElement), opponentWorld: element('opponent-world', HTMLElement),
    playerTab, opponentTab, hint: element('pick-hint', HTMLElement), worldHint: element('world-hint', HTMLElement) }, (side, id) => { if (wantsSound)
    selectionVoice.play(id); if (side === 'player') {
    player = id;
    playerSelect.value = id;
}
else {
    opponent = id;
    opponentSelect.value = id;
} void selectFigures(); }, id => { stageId = id; worldSelect.value = id; void selectFigures(); });
function syncMobileMode() {
    const active = compactHud() && flow.screen !== 'title';
    document.body.dataset['mobileGame'] = String(active);
    document.documentElement?.setAttribute('data-mobile-game', String(active));
    const rotate = active && (reviewPortrait ?? portraitViewport?.matches ?? false);
    const changed = rotate !== rotationRequired;
    rotationRequired = rotate;
    rotateDevice.hidden = !rotate;
    element('game-shell', HTMLElement).inert = rotate;
    if (changed) {
        clearTouch();
        if (rotate) {
            if (flow.canTick || flow.screen === 'tournament-intro')
                pause('Gerät ins Querformat drehen');
            element('rotate-back', HTMLButtonElement).focus();
        }
        else if (flow.screen === 'mode')
            singleModeButton.focus();
        else if (flow.screen === 'selection')
            menu.focusCurrent();
        else if (flow.screen === 'stage')
            menu.focusStage();
        else if (flow.canTick && session.paused)
            pauseButton.focus();
    }
}
window.addEventListener('resize', syncMobileMode);
window.visualViewport?.addEventListener('resize', syncMobileMode);
function showScreen() {
    clearTouch();
    element('tournament-screen', HTMLElement).hidden = flow.screen !== 'tournament-intro';
    modeScreen.hidden = flow.screen !== 'mode';
    titleScreen.hidden = flow.screen !== 'title';
    selectionScreen.hidden = flow.screen !== 'selection' && flow.screen !== 'stage';
    fightScreen.hidden = flow.screen !== 'fight' && flow.screen !== 'intro';
    skipIntroButton.hidden = flow.screen !== 'intro';
    element('selection-title', HTMLElement).textContent = flow.screen === 'stage' ? 'DEIN TREFFPUNKT' : 'WER GEGEN WEN?';
    document.body.dataset['screen'] = flow.screen;
    syncMobileMode();
}
function beginStart() {
    if (compactHud())
        mobileSession = true;
    if (compactHud() && document.documentElement)
        void requestGameFullscreen(document.documentElement);
    selectionVoice.stop();
    enableGameAudio();
    session.reset();
    openMode();
}
function openMode() { tournamentIntro.stop(); tournamentLoadRevision++; tournamentLoading = false; flow.openMode(); pause('Moduswahl'); showScreen(); singleModeButton.focus(); }
function chooseSingle() { modeSelect.value = 'single'; tournament = null; menu.lockOpponent(false); configureMatch(); openSelection(); }
const tournamentIntro = new TournamentIntro(element('tournament-clip', HTMLVideoElement), element('tournament-play', HTMLButtonElement), element('tournament-skip', HTMLButtonElement), element('tournament-message', HTMLElement), () => flow.screen === 'tournament-intro' && !rotationRequired && !document.hidden && (compactHud() || document.hasFocus()), () => {
    if (!flow.finishTournamentIntro())
        return;
    flow.startFight(true);
    showScreen();
    void prepareTournamentFight();
    enableGameAudio();
});
function chooseTournament() {
    if (tournamentLoading || !flow.startTournamentIntro())
        return;
    modeSelect.value = 'tournament';
    menu.lockOpponent(true);
    configureMatch();
    tournament = new Tournament(player);
    selectionVoice.stop();
    pause('Tournament-Intro');
    showScreen();
    element('tournament-opponents', HTMLElement).textContent = tournament.opponents.map(id => ROSTER[id].name.toLocaleUpperCase('de')).join(' · ');
    tournamentIntro.start(player, wantsSound);
    element('tournament-skip', HTMLButtonElement).focus();
}
singleModeButton.addEventListener('click', chooseSingle);
tournamentModeButton.addEventListener('click', chooseTournament);
function openSelection() {
    flow.openSelection();
    pause('Auswahl geöffnet');
    showScreen();
    menu.update(player, opponent, stageId);
    menu.focusCurrent();
}
function openStage() { flow.openStage(); pause('Treffpunkt wählen'); showScreen(); menu.focusStage(); }
function openTitle() { tournamentIntro.stop(); tournamentLoadRevision++; tournamentLoading = false; mobileSession = false; if (document.fullscreenElement && document.exitFullscreen)
    void document.exitFullscreen().catch(() => { }); selectionVoice.stop(); flow.title(); pause('Titelbildschirm'); showScreen(); openButton.focus(); }
function startFight() {
    selectionVoice.stop();
    if (!flow.startFight(Boolean(figures) && !figureError))
        return;
    track('wut-start');
    if (modeSelect.value === 'tournament') {
        tournament = new Tournament(player);
        void prepareTournamentFight();
    }
    else {
        tournament = null;
        configureMatch();
        presentMatch();
    }
    enableGameAudio();
}
function enableGameAudio() {
    if (wantsSound)
        void audio.enable().then(refreshTelemetry).catch(() => { soundStatus.textContent = 'Audio wird hier nicht unterstützt.'; });
}
async function prepareTournamentFight() {
    if (!tournament || tournamentLoading)
        return;
    const run = tournament, revision = ++tournamentLoadRevision;
    tournamentLoading = true;
    opponent = run.opponent;
    opponentSelect.value = opponent;
    stageId = HOME_STAGES[opponent];
    worldSelect.value = stageId;
    difficultySelect.value = run.difficulty;
    configureMatch();
    showScreen();
    try {
        await selectFigures();
        if (revision === tournamentLoadRevision && tournament === run && flow.canTick && figures && !figureError)
            presentMatch();
    }
    finally {
        if (revision === tournamentLoadRevision) {
            tournamentLoading = false;
            refreshTelemetry();
        }
    }
}
function presentMatch() {
    session.reset();
    intro.reset();
    showScreen();
    resume();
}
function restartMatch() {
    if (!flow.restartFight())
        return;
    if (modeSelect.value === 'tournament') {
        tournament = new Tournament(player);
        void prepareTournamentFight();
    }
    else
        presentMatch();
}
function skipIntro() {
    if (document.hidden || !document.hasFocus() || !flow.finishIntro())
        return;
    showScreen();
    pause('Moduswahl');
    singleModeButton.focus();
}
skipIntroButton.addEventListener('click', skipIntro);
function pause(reason) {
    tournamentIntro.suspend();
    clearTouch();
    session.pause(reason);
    setPresencePlaying(flow.canTick && !session.paused && session.match.phase === 'fighting');
    audio.suspend();
    refreshTelemetry();
}
function resume() {
    if (rotationRequired)
        return;
    clearTouch();
    if (!flow.canTick || !figures || figureError || document.hidden || (!compactHud() && !document.hasFocus()))
        return;
    enableGameAudio();
    session.resume();
    canvas.focus({ preventScroll: true });
    refreshTelemetry();
}
function refreshTelemetry() {
    const state = session.state;
    const match = session.match, ended = match.phase !== 'fighting';
    const inTournament = modeSelect.value === 'tournament';
    const shown = session.replay.frame ?? match;
    element('hud-player-name', HTMLElement).textContent = ROSTER[player].name.toLocaleUpperCase('de');
    element('hud-opponent-name', HTMLElement).textContent = ROSTER[opponent].name.toLocaleUpperCase('de');
    element('hud-player-health', HTMLElement).value = shown.playerHealth;
    element('hud-opponent-health', HTMLElement).value = shown.opponentHealth;
    element('hud-player-score', HTMLElement).textContent = `${shown.playerHealth} · ${shown.playerWins} SIEGE`;
    element('hud-opponent-score', HTMLElement).textContent = `${shown.opponentHealth} · ${shown.opponentWins} SIEGE`;
    element('hud-time', HTMLElement).textContent = shown.suddenDeath ? 'SD' : String(remainingSeconds(shown)).padStart(2, '0');
    element('hud-round', HTMLElement).textContent = `RUNDE ${shown.round}`;
    const cooldown = shown.signatures.player.cooldown;
    element('hud-signature', HTMLElement).textContent = `${SIGNATURES[player].name} · ${cooldown ? Math.ceil(cooldown / 60) + ' S' : 'BEREIT'}`;
    const padLegend = element('controller-legend', HTMLElement);
    padLegend.hidden = !controllerConnected || (flow.canTick && !session.paused && match.phase === 'fighting');
    padLegend.textContent = flow.canTick ? 'STICK / STEUERKREUZ BEWEGEN · UNTERE TASTE SPRUNG / WEITER · LINKE TASTE SCHLAG · RECHTE TASTE TRITT · OBERE TASTE SIGNATURE · L1/LB BLOCK · MENÜ PAUSE' : 'STICK / STEUERKREUZ AUSWÄHLEN · UNTERE TASTE BESTÄTIGEN · RECHTE TASTE ZURÜCK';
    roundsSelect.disabled = difficultySelect.disabled = opponentTab.disabled = inTournament;
    tournamentStatus.hidden = !inTournament;
    tournamentStatus.textContent = tournament ? tournament.label : 'NEUN GEGNER · DREI WIEDERHOLUNGEN JE GEGNER';
    element('player-quote', HTMLElement).textContent = SELECTION_QUOTES[player];
    element('opponent-quote', HTMLElement).textContent = SELECTION_QUOTES[opponent];
    stageLabel.textContent = `${STAGES[stageId].name} · ${WORLDS[world].name}`;
    soundButton.textContent = wantsSound ? 'SOUND AN' : 'SOUND AUS';
    soundButton.setAttribute('aria-pressed', String(wantsSound));
    soundStatus.textContent = !flow.canTick && wantsSound && !audio.enabled ? 'Ton startet mit START' : audio.status;
    fightButton.disabled = compactHud() && flow.screen === 'selection' ? false : !figures || figureError;
    fightButton.textContent = compactHud() && flow.screen === 'selection' ? 'WEITER' : 'START';
    element('selection-back', HTMLButtonElement).hidden = !compactHud();
    tournamentModeButton.disabled = tournamentLoading;
    element('asset-overlay', HTMLElement).hidden = !flow.canTick || Boolean(figures);
    element('asset-message', HTMLElement).textContent = figureError ? 'SPIELBILDER KONNTEN NICHT GELADEN WERDEN.' : 'SPIEL LÄDT …';
    element('asset-retry', HTMLButtonElement).hidden = !figureError;
    selectionStatus.textContent = figureError ? 'Bild fehlt. Bitte erneut wählen.' : !figures ? 'Bühne und Kämpfer laden …' : `${ROSTER[player].name} gegen ${ROSTER[opponent].name} · ${STAGES[stageId].name}`;
    status.textContent = figureError ? 'Bühnen- oder Kämpferbild fehlt. Bitte neu wählen oder Seite laden.' : !figures ? 'Kämpferbilder laden' : ended ? `${match.phase === 'matchOver' ? 'Match' : 'Runde'} ${match.winner === null ? 'unentschieden' : 'entschieden'} · ${match.playerWins}:${match.opponentWins}` : session.paused ? session.status : 'Kampf läuft';
    pauseButton.disabled = !figures || flow.screen === 'intro';
    resetButton.disabled = !figures;
    nextButton.hidden = session.replay.active || !ended;
    nextButton.disabled = !figures;
    nextButton.textContent = inTournament && ended ? match.winner === 'player' ? tournament?.index === 8 ? 'TOURNAMENT GEWONNEN · NEU STARTEN' : 'NÄCHSTER GEGNER · ENTER' : tournament?.retries === 3 ? 'TOURNAMENT NEU STARTEN · ENTER' : 'NOCHMAL · ENTER' : match.phase === 'matchOver' ? 'Neues Match · Enter' : 'Nächste Runde · Enter';
    matchStatus.value = `Runde ${match.round} · ${match.playerWins}:${match.opponentWins} · LP ${match.playerHealth}:${match.opponentHealth} · ${remainingSeconds(match)} s`;
    if (inTournament && tournament)
        matchStatus.value = `${tournament.label} · ${matchStatus.value}`;
    pauseButton.setAttribute('aria-label', session.paused ? 'Fortsetzen' : 'Pausieren');
    pauseButton.setAttribute('aria-pressed', String(session.paused));
    pauseButton.textContent = flow.screen === 'intro' ? 'INTRO' : session.paused ? 'FORTSETZEN · ESC / P' : 'PAUSE · ESC / P';
    if (compactHud()) {
        pauseButton.textContent = session.paused ? '▶' : 'Ⅱ';
        nextButton.textContent = nextButton.textContent.replace(/ · Enter| · ENTER/g, '');
    }
    document.body.dataset['paused'] = String(session.paused);
    controlsLegend.hidden = !(flow.screen === 'selection' || flow.screen === 'intro' ||
        (flow.screen === 'fight' && session.paused));
    frameCount.value = String(state.tick);
    inputState.value = ended ? match.endReason === 'timeout' ? 'ZEIT ABGELAUFEN' : 'KO' : session.paused ? 'PAUSE' : state.hitstopTicks ? 'TREFFERSTOPP' :
        state.guarding ? 'BLOCK' : state.attackTicks > 0 ? ATTACK_LABELS[state.attackKind] : state.y < 0 ? 'SPRUNG' : state.crouching ? 'GEDUCKT' : 'BEREIT';
}
window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey)
        return;
    if (flow.screen === 'title') {
        if (event.code === 'Enter' && document.activeElement === openButton && !event.repeat) {
            event.preventDefault();
            beginStart();
        }
        return;
    }
    if (flow.screen === 'mode') {
        if (event.code === 'Escape' && !event.repeat) {
            event.preventDefault();
            openTitle();
        }
        return;
    }
    if (flow.screen === 'tournament-intro') {
        if (['Enter', 'Space', 'Escape'].includes(event.code)) {
            event.preventDefault();
            if (!event.repeat)
                tournamentIntro.skip();
        }
        else if (GAME_KEYS.has(event.code))
            event.preventDefault();
        return;
    }
    if (flow.screen === 'stage') {
        if (event.code === 'Escape' && !event.repeat) {
            event.preventDefault();
            openSelection();
        }
        return;
    }
    if (flow.screen === 'selection') {
        if (event.code === 'Escape' && !event.repeat) {
            event.preventDefault();
            openTitle();
        }
        return;
    }
    if (session.replay.active && ['Enter', 'Space', 'Escape'].includes(event.code)) {
        event.preventDefault();
        if (!event.repeat) {
            session.replay.skip();
            refreshTelemetry();
        }
        return;
    }
    if (flow.screen === 'intro') {
        if (['Enter', 'Space', 'Escape'].includes(event.code)) {
            event.preventDefault();
            if (!event.repeat)
                skipIntro();
        }
        else if (GAME_KEYS.has(event.code))
            event.preventDefault();
        return;
    }
    const active = document.activeElement;
    const editing = active?.tagName === 'SELECT' || active?.tagName === 'INPUT' || active?.tagName === 'TEXTAREA' || (active instanceof HTMLElement && active.isContentEditable);
    const pauseKey = event.code === 'Escape' || event.code === 'KeyP' || event.code === 'Pause';
    if (pauseKey && !editing) {
        event.preventDefault();
        if (!event.repeat) {
            if (session.paused)
                resume();
            else
                pause('Manuell pausiert');
        }
        return;
    }
    if (GAME_KEYS.has(event.code) && !editing) {
        event.preventDefault();
        if (!session.paused && active !== canvas)
            canvas.focus({ preventScroll: true });
        session.keyDown(event.code, event.repeat);
        return;
    }
    if (active !== canvas)
        return;
    if (event.code === 'Enter' && session.match.phase !== 'fighting') {
        event.preventDefault();
        if (!event.repeat)
            continueMatch();
        return;
    }
});
window.addEventListener('keyup', (event) => session.keyUp(event.code));
window.addEventListener('blur', () => pause('Fokus verloren'));
window.addEventListener('pagehide', () => pause('Seite verlassen'));
document.addEventListener('visibilitychange', () => { if (document.hidden)
    pause('Tab ausgeblendet'); });
canvas.addEventListener('blur', () => {
    if (!compactHud())
        pause('Spielfläche ohne Fokus');
});
canvas.addEventListener('pointerdown', () => {
    if (session.replay.active) {
        session.replay.skip();
        refreshTelemetry();
        return;
    }
    if (flow.screen === 'intro') {
        skipIntro();
        return;
    }
    canvas.focus({ preventScroll: true });
    if (flow.canTick && session.paused)
        resume();
});
for (const button of [resetButton, nextButton, soundButton]) {
    button.addEventListener('pointerdown', event => event.preventDefault());
}
bindPress(pauseButton, () => { if (session.paused)
    resume();
else
    pause('Manuell pausiert'); });
resetButton.addEventListener('click', restartMatch);
function continueMatch() {
    if (!flow.canTick || !figures || document.hidden)
        return;
    if (session.match.phase === 'matchOver') {
        if (tournament && session.match.winner !== null) {
            if (tournament.complete || (session.match.winner === 'player' && tournament.index === tournament.opponents.length - 1)) {
                restartMatch();
                return;
            }
            const action = tournament.advance(session.match.winner);
            if (action === 'champion') {
                refreshTelemetry();
                return;
            }
            if (flow.restartFight())
                void prepareTournamentFight();
        }
        else
            restartMatch();
        return;
    }
    else if (!session.nextRound())
        return;
    canvas.focus({ preventScroll: true });
    resume();
    refreshTelemetry();
}
nextButton.addEventListener('click', continueMatch);
soundButton.addEventListener('click', () => {
    wantsSound = !wantsSound;
    if (!wantsSound) {
        audio.disable();
        selectionVoice.stop();
    }
    else
        void audio.enable().then(refreshTelemetry).catch(() => { soundStatus.textContent = 'Audio wird hier nicht unterstützt.'; });
    refreshTelemetry();
});
openButton.addEventListener('click', beginStart);
element('start-game', HTMLButtonElement).addEventListener('click', beginStart);
fightButton.addEventListener('click', () => { if (compactHud() && flow.screen === 'selection')
    openStage();
else
    startFight(); });
element('selection-back', HTMLButtonElement).addEventListener('click', () => { if (flow.screen === 'stage')
    openSelection();
else
    openMode(); });
element('asset-retry', HTMLButtonElement).addEventListener('click', () => { if (tournament)
    void prepareTournamentFight();
else
    void selectFigures(); });
element('back-selection', HTMLButtonElement).addEventListener('click', () => modeSelect.value === 'tournament' ? openMode() : compactHud() ? openStage() : openSelection());
element('home', HTMLButtonElement).addEventListener('click', openTitle);
async function selectFigures(resetState = true) {
    stageId = allowedStage(stageId, player, opponent);
    world = stageWorld(stageId);
    worldSelect.value = stageId;
    menu.update(player, opponent, stageId);
    for (const option of worldSelect.options)
        if (isStageId(option.value))
            option.disabled = allowedStage(option.value, player, opponent) !== option.value;
    const revision = ++selectionRevision;
    const pair = `${player}/${opponent}`, shouldReset = resetState || loadedPair !== pair;
    figures = null;
    background = null;
    figureError = false;
    pause('Bühne und Kämpferbilder laden');
    try {
        const [loaded, stage] = await Promise.all([loadFigures(player, opponent, true), loadImage(`/backgrounds/${stageId}.png`)]);
        if (revision !== selectionRevision)
            return;
        for (const atlas of Object.values(loaded))
            cleanAtlas(atlas);
        figures = loaded;
        background = stage;
        session.setAttackContacts(ATTACK_ROSTER[player].contacts);
        session.setOpponentContacts(ATTACK_ROSTER[opponent].contacts);
        if (shouldReset)
            session.configure({ player, opponent });
        loadedPair = pair;
        if (!flow.canTick)
            pause('Start im Auswahlmenü');
        else if (document.hasFocus() && !document.hidden)
            resume();
        else
            pause('Zum Starten Spielfläche fokussieren und fortsetzen');
        refreshTelemetry();
    }
    catch {
        if (revision !== selectionRevision)
            return;
        figureError = true;
        pause('Bühnen- oder Kämpferbild fehlt');
    }
}
for (const select of [playerSelect, opponentSelect])
    select.addEventListener('change', () => {
        if (isCharacterId(playerSelect.value))
            player = playerSelect.value;
        if (isCharacterId(opponentSelect.value))
            opponent = opponentSelect.value;
        void selectFigures();
    });
worldSelect.addEventListener('change', () => {
    if (isStageId(worldSelect.value))
        stageId = worldSelect.value;
    void selectFigures();
});
function frame(time) {
    syncMobileMode();
    let pads = [];
    try {
        pads = Array.from(navigator.getGamepads?.() ?? []);
    }
    catch { }
    const pad = gamepad.poll(pads);
    controllerConnected = pad.connected;
    controllerStatus.hidden = !pad.connected && !pad.unsupported;
    controllerStatus.textContent = pad.unsupported && !pad.connected ? 'CONTROLLER-BELEGUNG NICHT UNTERSTÜTZT' : 'CONTROLLER AN';
    if (pad.disconnected)
        pause('Controller getrennt');
    let controllerConsumed = false;
    if (pad.connected && !rotationRequired && !document.hidden && document.hasFocus()) {
        if (session.replay.active && (pad.confirm || pad.back || pad.pause)) {
            session.replay.skip();
            controllerConsumed = true;
        }
        else if (!flow.canTick) {
            controllerConsumed = true;
            if (flow.screen === 'title' && pad.confirm)
                beginStart();
            else if (flow.screen === 'mode') {
                if (pad.back)
                    openTitle();
                else
                    controllerMenu(modeScreen, document.activeElement, pad.navigation, pad.confirm);
            }
            else if (flow.screen === 'selection' || flow.screen === 'stage') {
                if (pad.back) {
                    if (flow.screen === 'stage')
                        openSelection();
                    else
                        openMode();
                }
                else
                    controllerMenu(selectionScreen, document.activeElement, pad.navigation, pad.confirm);
            }
            else if (flow.screen === 'tournament-intro' && (pad.confirm || pad.back || pad.pause))
                tournamentIntro.skip();
            else if (flow.screen === 'intro' && (pad.confirm || pad.back || pad.pause))
                skipIntro();
        }
        else if (pad.confirm && !session.replay.active && session.match.phase !== 'fighting') {
            continueMatch();
            controllerConsumed = true;
        }
        else if (pad.pause || (pad.confirm && session.paused)) {
            if (session.paused)
                resume();
            else
                pause('Controller-Pause');
            controllerConsumed = true;
        }
    }
    touchRoot.hidden = !compactHud() || rotationRequired || pad.connected || !flow.canTick || (reviewFreeze ? reviewPaused : session.paused) || session.replay.active || session.match.phase !== 'fighting';
    if (touchRoot.hidden)
        clearTouch();
    if (flow.canTick && !session.paused && !controllerConsumed) {
        const mobile = touchInput.read(), physical = pad.command;
        session.setExternalCommand({ axis: physical.axis || mobile.axis, attack: physical.attack || mobile.attack, kick: physical.kick || mobile.kick,
            jump: physical.jump || mobile.jump, crouch: physical.crouch || mobile.crouch, guard: physical.guard || mobile.guard,
            signature: Boolean(physical.signature || mobile.signature) });
    }
    if (flow.screen === 'intro') {
        intro.advance(time, !document.hidden && document.hasFocus());
        if (intro.complete)
            skipIntro();
        else
            render(ctx, session.state, false, figures, player, opponent, 'fight', session.match, background, false, reducedMotion ? 0 : intro.progress);
    }
    if (!reviewFreeze && flow.canTick && figures && !document.hidden)
        session.advanceFrame(time);
    session.replay.advance(time, !reviewFreeze && flow.canTick && !session.paused && !document.hidden && document.hasFocus());
    skipReplayButton.hidden = !flow.canTick || !session.replay.active;
    const replay = session.replay.frame;
    const hud = document.getElementById('mobile-hud'), hudBottom = compactHud() && hud ? Math.max(0, hud.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top) : 0;
    if (flow.canTick)
        render(ctx, replay?.fighter ?? session.state, reviewFreeze ? reviewPaused : session.paused, figures, player, opponent, 'fight', replay ?? session.match, background, false, undefined, !compactHud(), hudBottom);
    if (flow.canTick)
        audio.sync(session.match, session.paused || !figures || document.hidden, stageId);
    else
        audio.syncMenu(['title', 'mode', 'selection', 'stage'].includes(flow.screen) && !document.hidden && !rotationRequired && (compactHud() || document.hasFocus()));
    if (time - lastTelemetry > 100) {
        refreshTelemetry();
        lastTelemetry = time;
    }
    requestAnimationFrame(frame);
}
showScreen();
pause('Titelbildschirm');
openButton.focus();
refreshTelemetry();
requestAnimationFrame(frame);
export const initialAssets = selectFigures();
export async function selectionReady() { await selectFigures(); await menu.ready; if (!figures || !background)
    throw new Error("Bühne oder Kämpfer fehlen."); }
export async function initializeMobilePreview(view) {
    if (!location.pathname.endsWith('/review-frame.html'))
        throw new Error('Vorschau nur auf eigener lokaler Route.');
    await initialAssets;
    reviewFreeze = true;
    reviewPaused = false;
    reviewPortrait = view === 'rotate';
    mobileSession = true;
    wantsSound = false;
    audio.disable();
    selectionVoice.stop();
    player = 'mandy';
    opponent = 'kevin';
    playerSelect.value = player;
    opponentSelect.value = opponent;
    stageId = 'qualmen';
    world = stageWorld(stageId);
    worldSelect.value = stageId;
    roundsSelect.value = '3';
    difficultySelect.value = 'kirmesboxer';
    if (view === 'title') {
        flow.title();
        showScreen();
        refreshTelemetry();
        return;
    }
    openMode();
    if (view === 'mode' || view === 'rotate')
        return;
    if (view === 'tournament-intro') {
        chooseTournament();
        tournamentIntro.suspend();
        showScreen();
        return;
    }
    chooseSingle();
    if (view === 'fighters')
        return;
    openStage();
    if (view === 'stages')
        return;
    if (view === 'tournament') {
        modeSelect.value = 'tournament';
        tournament = new Tournament(player);
        flow.startFight(true);
        await prepareTournamentFight();
        showScreen();
        refreshTelemetry();
        return;
    }
    flow.startFight(true);
    await selectFigures();
    presentMatch();
    if (view === 'loading' || view === 'error') {
        figures = null;
        figureError = view === 'error';
        showScreen();
        refreshTelemetry();
        return;
    }
    if (view === 'pause') {
        reviewPaused = true;
        pause('Vorschau');
        return;
    }
    if (view === 'round' || view === 'match' || view === 'replay') {
        session.configure({ rounds: 3, difficulty: 'auftragskiller', player, opponent, tournament: false });
        const runRound = () => {
            session.advanceFrame(0);
            for (let tick = 1; tick <= 5402 && session.match.phase === 'fighting'; tick++)
                session.advanceFrame(tick * 1000 / 60 + .001);
        };
        runRound();
        if (view === 'match') {
            session.replay.skip();
            session.nextRound();
            runRound();
        }
        if (view !== 'replay')
            session.replay.skip();
        else
            for (let i = 0; i < 26; i++)
                session.replay.advance(i * 100, true);
    }
    showScreen();
    refreshTelemetry();
}
