import { assetUrl } from './asset-url.js';
export class TournamentIntro {
    video;
    playButton;
    message;
    canPlay;
    finish;
    active = false;
    revision = 0;
    pendingEnd = false;
    constructor(video, playButton, skipButton, message, canPlay, finish) {
        this.video = video;
        this.playButton = playButton;
        this.message = message;
        this.canPlay = canPlay;
        this.finish = finish;
        playButton.addEventListener('click', () => this.play());
        skipButton.addEventListener('click', () => this.skip());
        video.addEventListener('click', () => this.skip());
        video.addEventListener('ended', () => { if (!this.active || !video.ended)
            return; if (this.canPlay())
            this.skip();
        else {
            this.pendingEnd = true;
            this.suspend();
        } });
        video.addEventListener('error', () => {
            if (!this.active)
                return;
            this.message.textContent = 'INTRO NICHT VERFÜGBAR. DU KANNST DIREKT STARTEN.';
            this.message.hidden = false;
            this.playButton.hidden = true;
        });
    }
    start(player, sound) {
        this.stop();
        this.active = true;
        this.pendingEnd = false;
        this.video.src = assetUrl(`/clips/tournament-v4-ohne-${player}.mp4`);
        this.video.muted = !sound;
        this.message.hidden = true;
        this.playButton.textContent = 'INTRO ABSPIELEN';
        this.playButton.hidden = false;
        this.play();
    }
    play() {
        if (!this.active || !this.canPlay())
            return;
        if (this.pendingEnd) {
            this.skip();
            return;
        }
        const revision = ++this.revision;
        this.message.hidden = true;
        this.playButton.hidden = true;
        try {
            void this.video.play().catch(() => {
                if (!this.active || revision !== this.revision)
                    return;
                this.playButton.hidden = false;
                this.message.textContent = 'ZUM ABSPIELEN TIPPEN ODER ÜBERSPRINGEN.';
                this.message.hidden = false;
            });
        }
        catch {
            this.playButton.hidden = false;
        }
    }
    suspend() {
        if (!this.active)
            return;
        this.revision++;
        this.video.pause();
        this.playButton.textContent = 'INTRO FORTSETZEN';
        this.playButton.hidden = false;
    }
    skip() {
        if (!this.active || !this.canPlay())
            return;
        this.stop();
        this.finish();
    }
    stop() {
        this.active = false;
        this.revision++;
        this.pendingEnd = false;
        this.video.pause();
        this.video.removeAttribute('src');
        this.video.load();
    }
}
