import { assetUrl } from './asset-url.js';
export const SELECTION_QUOTES = {
    kevin: 'Wer stört hier meine Frührente?', mandy: 'Einer muss dat hier ja machen.', andi: 'Glück auf, du Arsch!',
    dennis: 'Sorry vorab, für alles, wat passiert.', karla: 'Fachliche Weiterleitung.', bernd: 'Hausverbot, rechtskräftig!',
    ronnie: 'Isch frag ja nur!', ali: 'Mach kurz, um zwei fahr ich Bus.', brudi: 'Lan, komm her! Verzeihung, Ihr Termin?', karlo: 'Die Nase macht den Rest!',
};
export class SelectionVoice {
    factory;
    current = null;
    constructor(factory) {
        this.factory = factory;
    }
    stop() { if (this.current) {
        this.current.pause();
        this.current.currentTime = 0;
        this.current = null;
    } }
    play(id) {
        this.stop();
        const audio = this.factory ? this.factory() : typeof Audio !== 'undefined' ? new Audio() : null;
        if (!audio)
            return;
        audio.src = assetUrl(`/audio/voice-${id}.mp3`);
        audio.volume = .8;
        this.current = audio;
        void audio.play().catch(() => { if (this.current === audio)
            this.current = null; });
    }
}
