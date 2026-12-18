export const WORLD_IDS = ['qualmen', 'amn', 'gfh', 'junkfurt'];
export const WORLDS = {
    qualmen: { name: 'QUALMEN', stage: 'TRINKHALLE', source: 'assets/buehnen/qualmen-trinkhalle-v1.png', song: 'Warehouse Click' },
    amn: { name: 'AM NEUKÖLLNSTEN', stage: 'BAQUEERY', source: 'assets/buehnen/amn-hartebemmen-v1.png', song: 'Warehouse Click 2' },
    gfh: { name: 'GANZFINSTERHAUSEN', stage: 'MARKTPLATZ', source: 'assets/buehnen/ganzfinsterhausen-kulturhaus-v1.png', song: 'Coin Crash' },
    junkfurt: { name: 'JUNKFURT AM SCHEIN', stage: 'HOTELZIMMER', source: 'assets/buehnen/junkfurt-hotel-v1.png', song: 'Arcade Rush' },
};
export const STAGE_IDS = ['qualmen', 'amn', 'gfh', 'junkfurt', 'junkfurt-strasse', 'qualmen-stadion', 'amn-apotheke', 'gfh-schuppen', 'qualmen-zeche', 'gfh-buero'];
export const STAGES = {
    qualmen: { world: 'qualmen', name: 'TRINKHALLE', source: WORLDS.qualmen.source },
    amn: { world: 'amn', name: 'BAQUEERY', source: WORLDS.amn.source },
    gfh: { world: 'gfh', name: 'MARKTPLATZ', source: WORLDS.gfh.source },
    junkfurt: { world: 'junkfurt', name: 'HOTELZIMMER', source: WORLDS.junkfurt.source },
    'junkfurt-strasse': { world: 'junkfurt', name: 'SONNENSCHATTENSEITE', source: 'assets/buehnen/junkfurt-strasse-ladenschilder-v2.png' },
    'qualmen-stadion': { world: 'qualmen', name: 'STADION', source: 'assets/buehnen/qualmen-stadion-bierbude-v1.png' },
    'amn-apotheke': { world: 'amn', name: 'APOTHEKE', source: 'assets/buehnen/amn-apotheke-v1.png', music: { key: 'amn-apotheke', song: 'Pixelated Rush 2' } },
    'gfh-schuppen': { world: 'gfh', name: 'HINTER ALIS SCHUPPEN', source: 'assets/buehnen/ganzfinsterhausen-alis-schuppen-v1.png', music: { key: 'gfh-schuppen', song: 'Chaos Circuit 2' } },
    'qualmen-zeche': { world: 'qualmen', name: 'ZECHE', source: 'assets/buehnen/qualmen-zeche-v1.png' },
    'gfh-buero': { world: 'gfh', name: 'BERNDS BÜRO', source: 'assets/buehnen/ganzfinsterhausen-bernds-buero-v1.png' },
};
export function isStageId(value) { return STAGE_IDS.some(id => id === value); }
export function stageWorld(stage) { return STAGES[stage].world; }
export function allowedStage(stage, _player, _opponent) {
    return stage;
}
export function isWorldId(value) { return WORLD_IDS.some(id => id === value); }
export function allowedWorld(world, _player, _opponent) {
    return world;
}
export function stageSong(stage) {
    const definition = STAGES[stage];
    return 'music' in definition ? definition.music.song : WORLDS[definition.world].song;
}
export function musicUrl(stage, round) {
    const definition = STAGES[stage], key = 'music' in definition ? definition.music.key : definition.world;
    return `/audio/${key}-r${Math.min(3, Math.max(1, Math.trunc(round)))}.mp3`;
}
export const EFFECT_IDS = ['hit-light', 'hit-heavy', 'block', 'ko'];
export const AUDIO_TEST_VALUES = Object.freeze({ fadeSeconds: .35, musicGain: .45, effectsGain: .7, maxEffects: 8,
    compressorThreshold: -4, compressorKnee: 3, compressorRatio: 8, compressorAttack: .003, compressorRelease: .15 });
export const HOME_STAGES = {
    mandy: 'qualmen', kevin: 'qualmen-stadion', andi: 'qualmen-zeche', dennis: 'amn', karla: 'amn-apotheke',
    ronnie: 'gfh', ali: 'gfh-schuppen', bernd: 'gfh-buero', brudi: 'junkfurt-strasse', karlo: 'junkfurt',
};
export const MENU_MUSIC_URL = musicUrl('gfh-schuppen', 1);
