import { SIGNATURES, signatureAge } from './signatures.js';
import { drawSignatureEffects } from './signature-render.js';
import { drawHitBursts } from './damage.js';
import { OUTCOME_ROSTER, oppositePose } from './outcome-roster.js';
import { ATTACK_ROSTER } from './attack-roster.js';
import { attackPhase, ATTACK_LABELS, ATTACK_TEST_TIMINGS } from './combat.js';
import { characterFrame, cleanAtlas } from './animation.js';
import { introCamera } from './intro.js';
import { mobileCameraFor } from './mobile-camera.js';
import { cameraFor, VIEW_TEST_VALUES } from './camera.js';
import { ROSTER } from './roster.js';
import { DIFFICULTY_LABELS } from './cpu.js';
import { TEST_VALUES } from './core.js';
import { MATCH_TEST_VALUES, remainingSeconds } from './match.js';
export function render(ctx, sourceState, paused, figures, player, opponent = 'kevin', preview = 'fight', match, background, debug = false, introProgress, canvasHud = true, hudBottomCss = 0) {
    const result = preview === 'fight' && match !== undefined && match.phase !== 'fighting';
    const tied = result && match.winner === null;
    const pose = result && !tied ? match.winner === 'player' ? 'winner' : 'loser' : preview;
    const state = pose === 'fight' ? sourceState : { ...sourceState, x: TEST_VALUES.startX, y: 0, crouching: false, guarding: false, attackTicks: 0, playerFlash: 0, opponentFlash: 0, blockFlash: 0 };
    const { width, height, bodyWidth, bodyHeight } = TEST_VALUES;
    const cpu = pose === 'fight' && match?.mode === 'cpu' ? match.opponent : null;
    const opponentX = cpu?.x ?? TEST_VALUES.opponentX;
    const floor = 680;
    const playerHeight = state.crouching ? TEST_VALUES.crouchHeight : bodyHeight;
    const playerBottom = floor + state.y;
    const playerTop = playerBottom - playerHeight;
    ctx.fillStyle = '#10110f';
    ctx.fillRect(0, 0, width, height);
    if (background) {
        const scale = Math.max(width / background.naturalWidth, height / background.naturalHeight);
        const w = background.naturalWidth * scale, h = background.naturalHeight * scale;
        ctx.drawImage(background, (width - w) / 2, (height - h) / 2, w, h);
        ctx.fillStyle = 'rgba(12,13,11,.28)';
        ctx.fillRect(0, 0, width, height);
        if (canvasHud) {
            ctx.fillStyle = 'rgba(12,13,11,.85)';
            ctx.fillRect(0, 0, width, 122);
        }
    }
    const mobile = canvasHud ? null : mobileCameraFor(ctx.canvas?.clientWidth ?? width, ctx.canvas?.clientHeight ?? height, Math.min(state.y, cpu?.y ?? 0), hudBottomCss);
    const camera = mobile ?? (introProgress === undefined ? cameraFor() : introCamera(introProgress));
    ctx.save();
    ctx.translate(width / 2, mobile?.floor ?? VIEW_TEST_VALUES.floor);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.centerX, -floor);
    ctx.strokeStyle = '#252620';
    ctx.lineWidth = 1;
    for (let x = 100; !background && x <= 1500; x += 100) {
        ctx.beginPath();
        ctx.moveTo(x, floor + 1);
        ctx.lineTo(x, floor + (x % 200 === 100 ? 15 : 26));
        ctx.stroke();
    }
    if (!background) {
        ctx.strokeStyle = '#57594d';
        ctx.beginPath();
        ctx.moveTo(100, floor);
        ctx.lineTo(1500, floor);
        ctx.stroke();
        ctx.fillStyle = '#33372e';
        ctx.fillRect(100, floor + 55, 1400, 1);
    }
    ctx.font = '19px ui-monospace, monospace';
    ctx.fillStyle = '#818576';
    const drawFighter = (image, attacks, id, x, bottom, pose, mirror) => {
        const special = match?.phase === 'fighting' ? match.signatures[mirror ? 'opponent' : 'player'] : undefined;
        const definition = SIGNATURES[id];
        const specialAge = special?.ticks ? signatureAge(special, definition) : -1;
        const specialPose = specialAge >= definition.windup - 5 && specialAge < definition.windup + 9 && !['ram', 'spin'].includes(definition.kind);
        const kind = specialPose ? 'punch' : pose.attackKind;
        const extended = attackPhase(pose) === 'extended' || specialPose;
        const frame = extended ? ATTACK_ROSTER[id].frames[kind] : characterFrame(pose, id);
        const scale = bodyHeight / (extended ? ATTACK_ROSTER[id].standingHeight : ROSTER[id].frames.idleA.height);
        const anchor = extended ? ATTACK_ROSTER[id].frames[kind].anchorX : frame.width / 2;
        const spriteWidth = frame.width * scale, spriteHeight = frame.height * scale;
        ctx.save();
        ctx.translate(x + bodyWidth / 2, bottom);
        if (mirror)
            ctx.scale(-1, 1);
        if (pose.playerFlash)
            ctx.rotate(-.05);
        if (special?.ticks) {
            if (definition.kind === 'spin')
                ctx.rotate(Math.sin(specialAge * .3) * .3);
            else if (definition.kind === 'ram')
                ctx.rotate((mirror ? 1 : -1) * .06);
            else
                ctx.rotate(Math.sin(specialAge * .12) * .035);
        }
        ctx.drawImage(cleanAtlas(extended ? attacks : image), frame.x, frame.y, frame.width, frame.height, -anchor * scale, -spriteHeight, spriteWidth, spriteHeight);
        ctx.restore();
    };
    const drawOutcome = (image, id, pose, x, mirror) => {
        const definition = OUTCOME_ROSTER[id], frame = definition.frames[pose];
        const scale = bodyHeight / definition.standingHeight;
        ctx.save();
        ctx.translate(x + bodyWidth / 2, floor);
        if (mirror)
            ctx.scale(-1, 1);
        ctx.drawImage(cleanAtlas(image), frame.x, frame.y, frame.width, frame.height, -frame.width * scale / 2, -frame.height * scale, frame.width * scale, frame.height * scale);
        ctx.restore();
    };
    if (pose !== 'fight' && figures?.playerOutcomes && figures.opponentOutcomes) {
        drawOutcome(figures.playerOutcomes, player, pose, state.x, false);
        drawOutcome(figures.opponentOutcomes, opponent, oppositePose(pose), opponentX, true);
    }
    else if (figures && pose === 'fight') {
        drawFighter(figures.playerAtlas, figures.playerAttacks, player, state.x, playerBottom, state, false);
        const cycle = state.tick % TEST_VALUES.pulsePeriod;
        const start = TEST_VALUES.pulseAt - (ATTACK_TEST_TIMINGS.punch.duration - ATTACK_TEST_TIMINGS.punch.impactAt);
        const opponentTicks = cycle >= start && cycle < start + ATTACK_TEST_TIMINGS.punch.duration ? ATTACK_TEST_TIMINGS.punch.duration - (cycle - start) : 0;
        drawFighter(figures.opponentAtlas, figures.opponentAttacks, opponent, opponentX, floor, cpu ?? { ...state, y: 0, crouching: false, guarding: false, attackKind: 'punch', attackTicks: opponentTicks, received: state.hits, playerFlash: state.opponentFlash }, true);
    }
    else {
        ctx.fillStyle = '#aaa99b';
        ctx.font = '24px ui-monospace, monospace';
        ctx.fillText('KÄMPFERBILDER LADEN …', 100, 330);
    }
    const action = state.blockFlash > 0 ? 'BLOCK BESTÄTIGT' : state.guarding ? 'BLOCK' :
        state.attackTicks > 0 ? ATTACK_LABELS[state.attackKind] : state.y < 0 ? 'SPRUNG' : state.crouching ? 'GEDUCKT' : 'BEREIT';
    if (pose === 'fight' && !result) {
        const opponentHeight = cpu?.crouching ? TEST_VALUES.crouchHeight : bodyHeight;
        const opponentBottom = floor + (cpu?.y ?? 0);
        if (debug) {
            ctx.save();
            ctx.setLineDash([7, 7]);
            ctx.strokeStyle = '#666b59';
            ctx.lineWidth = 1;
            ctx.strokeRect(state.x, playerTop, bodyWidth, playerHeight);
            ctx.strokeRect(opponentX, opponentBottom - opponentHeight, bodyWidth, opponentHeight);
            ctx.restore();
            if (attackPhase(state) === 'extended') {
                const contact = ATTACK_ROSTER[player].contacts[state.attackKind];
                ctx.strokeStyle = '#b7bda7';
                ctx.lineWidth = 1;
                ctx.strokeRect(state.x + bodyWidth, playerBottom + contact.top, contact.reach, contact.height);
            }
            if (state.guarding || state.blockFlash > 0) {
                ctx.strokeStyle = state.blockFlash > 0 ? '#eee9dc' : '#d5ad67';
                ctx.lineWidth = state.blockFlash > 0 ? 11 : 7;
                ctx.strokeRect(state.x + bodyWidth + 10, playerTop - 8, 16, playerHeight + 16);
            }
            if (cpu) {
                if (attackPhase(cpu) === 'extended') {
                    const contact = ATTACK_ROSTER[opponent].contacts[cpu.attackKind];
                    ctx.strokeStyle = '#b7bda7';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(opponentX - contact.reach, opponentBottom + contact.top, contact.reach, contact.height);
                }
                if (cpu.guarding || cpu.blockFlash > 0) {
                    ctx.strokeStyle = cpu.blockFlash > 0 ? '#eee9dc' : '#d5ad67';
                    ctx.lineWidth = cpu.blockFlash > 0 ? 11 : 7;
                    ctx.strokeRect(opponentX - 26, opponentBottom - opponentHeight - 8, 16, opponentHeight + 16);
                }
            }
            else {
                const cycle = state.tick % TEST_VALUES.pulsePeriod;
                ctx.fillStyle = '#2c211d';
                ctx.fillRect(opponentX, floor - bodyHeight - 55, bodyWidth, 5);
                ctx.fillStyle = cycle >= 90 && cycle < 120 ? '#d5ad67' : '#793a32';
                ctx.fillRect(opponentX, floor - bodyHeight - 55, bodyWidth * cycle / TEST_VALUES.pulsePeriod, 5);
            }
        }
        const blockSpark = (x, y, direction) => {
            ctx.save();
            ctx.strokeStyle = '#eee9dc';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(x + direction * 12, y - 17);
            ctx.lineTo(x, y);
            ctx.lineTo(x + direction * 12, y + 17);
            ctx.stroke();
            ctx.restore();
        };
        if (state.blockFlash > 0)
            blockSpark(state.x + bodyWidth + 10, playerTop + playerHeight / 2, 1);
        if (cpu && cpu.blockFlash > 0)
            blockSpark(opponentX - 10, opponentBottom - opponentHeight / 2, -1);
        if (state.opponentFlash > 0) {
            const impactY = floor + state.opponentHitY;
            ctx.strokeStyle = '#eee9dc';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(opponentX - 10, impactY - 18);
            ctx.lineTo(opponentX - 34, impactY - 28);
            ctx.moveTo(opponentX - 12, impactY);
            ctx.lineTo(opponentX - 41, impactY);
            ctx.moveTo(opponentX - 10, impactY + 18);
            ctx.lineTo(opponentX - 34, impactY + 28);
            ctx.stroke();
        }
        if (cpu && cpu.opponentFlash > 0) {
            const impactY = floor + cpu.opponentHitY, impactX = state.x + bodyWidth;
            ctx.strokeStyle = '#eee9dc';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(impactX + 10, impactY - 18);
            ctx.lineTo(impactX + 34, impactY - 28);
            ctx.moveTo(impactX + 12, impactY);
            ctx.lineTo(impactX + 41, impactY);
            ctx.moveTo(impactX + 10, impactY + 18);
            ctx.lineTo(impactX + 34, impactY + 28);
            ctx.stroke();
        }
    }
    if (preview === 'fight' && match) {
        drawSignatureEffects(ctx, match);
        drawHitBursts(ctx, match);
    }
    ctx.restore();
    if (canvasHud) {
        ctx.fillStyle = '#eee9dc';
        ctx.font = 'bold 27px system-ui, sans-serif';
        ctx.fillText(`${ROSTER[player].name.toLocaleUpperCase('de')} / ${tied ? 'UNENTSCHIEDEN' : result ? pose === 'winner' ? 'SIEGER' : 'NIEDERLAGE' : preview === 'fight' ? action : preview === 'winner' ? 'SIEGERPOSE · VORSCHAU' : 'NIEDERLAGE · VORSCHAU'}`, 100, 28);
        ctx.fillText(`${ROSTER[opponent].name.toLocaleUpperCase('de')} / ${tied ? 'UNENTSCHIEDEN' : pose === 'fight' ? cpu ? `CPU ${DIFFICULTY_LABELS[match?.rules.difficulty ?? 'kirmesboxer'].toLocaleUpperCase('de')}` : 'PRÜFGEGNER' : pose === 'winner' ? 'NIEDERLAGE' : 'SIEGERPOSE'}`, 950, 28);
    }
    if (preview === 'fight' && match) {
        ctx.save();
        if (canvasHud) {
            const barWidth = 550;
            ctx.font = 'bold 16px ui-monospace,monospace';
            ctx.fillStyle = '#b9a875';
            ctx.fillText(`W · ${SIGNATURES[player].name} · ${match.signatures.player.cooldown ? Math.ceil(match.signatures.player.cooldown / 60) + ' S' : 'BEREIT'}`, 100, 140);
            ctx.fillText(SIGNATURES[opponent].name, 950, 140);
            for (const [x, health, wins, right] of [[100, match.playerHealth, match.playerWins, false], [950, match.opponentHealth, match.opponentWins, true]]) {
                ctx.fillStyle = '#39382e';
                ctx.fillRect(x, 55, barWidth, 22);
                const filled = barWidth * health / MATCH_TEST_VALUES.health;
                ctx.fillStyle = health <= 25 ? '#c83f30' : '#d5ad67';
                ctx.fillRect(right ? x + barWidth - filled : x, 55, filled, 22);
                ctx.font = '18px ui-monospace, monospace';
                ctx.fillStyle = '#eee9dc';
                ctx.fillText(`${health} / ${MATCH_TEST_VALUES.health} · SIEGE ${wins}/${match.rules.rounds === 1 ? 1 : 2}`, x, 106);
            }
            ctx.textAlign = 'center';
            ctx.fillStyle = remainingSeconds(match) <= 10 ? '#e75b47' : '#eee9dc';
            ctx.font = 'bold 48px ui-monospace, monospace';
            ctx.fillText(match.suddenDeath ? 'SD' : String(remainingSeconds(match)).padStart(2, '0'), width / 2, 63);
            ctx.font = '16px ui-monospace, monospace';
            ctx.fillStyle = '#aaa99b';
            ctx.fillText(`RUNDE ${match.round}`, width / 2, 91);
            ctx.font = '12px ui-monospace, monospace';
            ctx.fillText(match.rules.rounds === 1 ? 'EINE RUNDE' : 'BEST OF 3', width / 2, 114);
        }
        ctx.textAlign = 'center';
        if (result) {
            const resultY = mobile ? mobile.cropTop + 100 / mobile.scale : 182;
            const roundWinner = match.roundWinner ?? match.winner;
            const winner = roundWinner === 'player' ? player : opponent;
            ctx.font = 'bold 44px system-ui, sans-serif';
            ctx.fillStyle = '#d5ad67';
            ctx.fillText(match.endReason === 'suddenDeath' ? `SUDDEN DEATH · ${ROSTER[winner].name.toLocaleUpperCase('de')}` : match.endReason === 'timeout' ? match.roundWinner === null ? 'ZEIT ABGELAUFEN · UNENTSCHIEDEN' : `ZEITSIEG · ${ROSTER[winner].name.toLocaleUpperCase('de')}` : `KO · ${ROSTER[winner].name.toLocaleUpperCase('de')} GEWINNT`, width / 2, resultY);
            ctx.font = '24px ui-monospace, monospace';
            ctx.fillStyle = '#eee9dc';
            ctx.fillText(`${match.phase === 'matchOver' ? 'MATCH ENTSCHIEDEN' : 'RUNDE ENTSCHIEDEN'} · ${match.playerWins}:${match.opponentWins}`, width / 2, resultY + 41);
            if (match.phase === 'matchOver') {
                ctx.font = '22px ui-monospace, monospace';
                ctx.fillText(match.winner === null ? 'MATCH UNENTSCHIEDEN' : `MATCHSIEG: ${ROSTER[match.winner === 'player' ? player : opponent].name.toLocaleUpperCase('de')}`, width / 2, resultY + 80);
            }
            ctx.font = '20px ui-monospace, monospace';
            if (canvasHud)
                ctx.fillText(match.rules.tournament ? 'ENTER · WEITER' : match.phase === 'matchOver' ? 'ENTER · NEUES MATCH' : 'ENTER · NÄCHSTE RUNDE', width / 2, resultY + (match.phase === 'matchOver' ? 118 : 80));
        }
        ctx.restore();
    }
    if (paused && preview === 'fight') {
        ctx.fillStyle = 'rgba(12,13,11,.82)';
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = '#eee9dc';
        ctx.font = 'bold 64px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('PAUSE', width / 2, height / 2);
        ctx.font = '22px ui-monospace, monospace';
        ctx.fillStyle = '#aaa99b';
        ctx.fillText(canvasHud ? 'SPIELFELD ANKLICKEN · ESC / P · FORTSETZEN' : '▶ FORTSETZEN', width / 2, height / 2 + 53);
        ctx.textAlign = 'left';
    }
}
