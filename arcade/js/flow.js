export class ArcadeFlow {
    current = 'title';
    get screen() { return this.current; }
    get canTick() { return this.current === 'fight'; }
    startIntro() { this.current = 'intro'; }
    openMode() { this.current = 'mode'; }
    startTournamentIntro() { if (this.current !== 'mode')
        return false; this.current = 'tournament-intro'; return true; }
    finishTournamentIntro() { if (this.current !== 'tournament-intro')
        return false; this.current = 'selection'; return true; }
    openStage() { this.current = 'stage'; }
    openSelection() { this.current = 'selection'; }
    title() { this.current = 'title'; }
    restartFight() {
        if (!this.canTick)
            return false;
        this.current = 'fight';
        return true;
    }
    finishIntro() {
        if (this.current !== 'intro')
            return false;
        this.current = 'mode';
        return true;
    }
    startFight(ready) {
        if ((this.current !== 'selection' && this.current !== 'stage') || !ready)
            return false;
        this.current = 'fight';
        return true;
    }
}
