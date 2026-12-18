import { assetUrl } from './asset-url.js';
import { ROSTER, CHARACTER_IDS } from './roster.js';
import { OUTCOME_ROSTER } from './outcome-roster.js';
import { STAGE_IDS, STAGES, WORLDS, allowedStage } from './media.js';
import { cleanAtlas } from './animation.js';
import { loadImage } from './figures.js';
export class SelectionMenu {
    elements;
    target = 'player';
    revision = 0;
    cards = new Map();
    worlds = new Map();
    selection = { player: 'mandy', opponent: 'kevin', world: 'qualmen' };
    constructor(elements, pick, pickWorld) {
        this.elements = elements;
        for (const [index, id] of CHARACTER_IDS.entries()) {
            const button = document.createElement('button'), canvas = document.createElement('canvas');
            const name = document.createElement('span'), badge = document.createElement('span');
            button.type = 'button';
            button.className = 'fighter-card';
            button.setAttribute('aria-label', `${ROSTER[id].name} · ${ROSTER[id].world}`);
            canvas.width = 160;
            canvas.height = 170;
            canvas.setAttribute('aria-hidden', 'true');
            name.textContent = ROSTER[id].name;
            badge.className = 'fighter-badge';
            button.append(canvas, name, badge);
            elements.grid.append(button);
            this.cards.set(id, { button, canvas, badge });
            button.addEventListener('click', () => pick(this.target, id));
            button.addEventListener('keydown', event => {
                const delta = event.code === 'ArrowLeft' ? -1 : event.code === 'ArrowRight' ? 1 : event.code === 'ArrowUp' ? -5 : event.code === 'ArrowDown' ? 5 : 0;
                if (!delta)
                    return;
                event.preventDefault();
                const target = CHARACTER_IDS[(index + delta + CHARACTER_IDS.length) % CHARACTER_IDS.length];
                if (target)
                    this.cards.get(target)?.button.focus();
            });
        }
        for (const id of STAGE_IDS) {
            const button = document.createElement('button'), image = document.createElement('img'), name = document.createElement('span'), stage = document.createElement('small');
            button.type = 'button';
            button.className = 'world-card';
            image.src = assetUrl(`/backgrounds/${id}.png`);
            image.alt = '';
            image.width = 344;
            image.height = 192;
            name.textContent = STAGES[id].name;
            stage.textContent = WORLDS[STAGES[id].world].name;
            button.append(image, name, stage);
            elements.worlds.append(button);
            this.worlds.set(id, button);
            button.addEventListener('click', () => pickWorld(id));
            button.addEventListener('keydown', event => {
                const delta = event.code === 'ArrowLeft' ? -1 : event.code === 'ArrowRight' ? 1 : event.code === 'ArrowUp' ? -5 : event.code === 'ArrowDown' ? 5 : 0;
                if (!delta)
                    return;
                event.preventDefault();
                const index = STAGE_IDS.indexOf(id);
                for (let distance = 1; distance <= STAGE_IDS.length; distance++) {
                    const next = STAGE_IDS[(index + delta * distance + STAGE_IDS.length) % STAGE_IDS.length];
                    const target = next ? this.worlds.get(next) : undefined;
                    if (target && !target.disabled) {
                        target.focus();
                        break;
                    }
                }
            });
        }
        for (const [button, side] of [[elements.playerTab, 'player'], [elements.opponentTab, 'opponent']]) {
            button.addEventListener('click', () => { this.setTarget(side); this.focusCurrent(); });
            button.addEventListener('keydown', event => {
                if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.code))
                    return;
                event.preventDefault();
                this.setTarget(side);
                this.focusCurrent();
            });
        }
    }
    lockOpponent(locked) {
        this.elements.opponentTab.disabled = locked;
        if (locked)
            this.setTarget('player');
    }
    focusStage() { this.worlds.get(this.selection.world)?.focus(); }
    focusCurrent() { this.cards.get(this.target === 'player' ? this.selection.player : this.selection.opponent)?.button.focus(); }
    setTarget(side) { this.target = side; this.update(this.selection.player, this.selection.opponent, this.selection.world); }
    async portrait(canvas, id, winner, revision, mirror = false) {
        const ctx = canvas.getContext('2d');
        if (!ctx)
            return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const definition = winner ? OUTCOME_ROSTER[id] : ROSTER[id];
        const image = await loadImage(definition.url);
        if (revision !== this.revision)
            return;
        const frame = winner ? OUTCOME_ROSTER[id].frames.winner : ROSTER[id].frames.idleA;
        const scale = Math.min((canvas.width - 16) / frame.width, (canvas.height - 12) / frame.height);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.save();
        ctx.translate(canvas.width / 2, canvas.height - 4);
        if (mirror)
            ctx.scale(-1, 1);
        ctx.drawImage(cleanAtlas(image), frame.x, frame.y, frame.width, frame.height, -frame.width * scale / 2, -frame.height * scale, frame.width * scale, frame.height * scale);
        ctx.restore();
    }
    ready = Promise.resolve();
    update(player, opponent, world) {
        this.selection = { player, opponent, world };
        const revision = ++this.revision;
        this.elements.playerName.textContent = ROSTER[player].name;
        this.elements.opponentName.textContent = ROSTER[opponent].name;
        this.elements.playerWorld.textContent = ROSTER[player].world;
        this.elements.opponentWorld.textContent = ROSTER[opponent].world;
        this.elements.playerTab.setAttribute('aria-pressed', String(this.target === 'player'));
        this.elements.opponentTab.setAttribute('aria-pressed', String(this.target === 'opponent'));
        this.elements.hint.textContent = this.target === 'player' ? 'Dein Kämpfer · Pfeile navigieren, Enter wählt.' : 'CPU-Gegner · Pfeile navigieren, Enter wählt.';
        this.elements.worldHint.textContent = `Alle ${STAGE_IDS.length} Kampfplätze verfügbar.`;
        const drawing = [];
        const draw = (canvas, id, winner, mirror = false) => {
            const painting = this.portrait(canvas, id, winner, revision, mirror);
            drawing.push(painting);
            void painting.catch(() => {
                if (revision === this.revision)
                    this.elements.hint.textContent = 'Vorschaubild fehlt. Bitte erneut wählen.';
            });
        };
        for (const [id, card] of this.cards) {
            const p = id === player, o = id === opponent;
            card.button.dataset['player'] = String(p);
            card.button.dataset['opponent'] = String(o);
            card.button.setAttribute('aria-pressed', String(id === (this.target === 'player' ? player : opponent)));
            card.badge.textContent = p && o ? '1P + CPU' : p ? '1P' : o ? 'CPU' : '';
            draw(card.canvas, id, p || o);
        }
        draw(this.elements.playerPortrait, player, true);
        draw(this.elements.opponentPortrait, opponent, true, true);
        this.ready = Promise.all(drawing).then(() => { });
        void this.ready.catch(() => { });
        for (const [id, button] of this.worlds) {
            button.disabled = allowedStage(id, player, opponent) !== id;
            button.setAttribute('aria-pressed', String(id === world));
        }
    }
}
