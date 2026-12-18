export async function requestGameFullscreen(root) {
    if (typeof root.requestFullscreen !== 'function')
        return false;
    try {
        await root.requestFullscreen({ navigationUI: 'hide' });
        return true;
    }
    catch {
        return false;
    }
}
export function guardGameGestures(root, active, allowMenuScroll) {
    root.addEventListener('touchmove', event => {
        if (active() && !allowMenuScroll(event.target))
            event.preventDefault();
    }, { passive: false });
    root.addEventListener('gesturestart', event => { if (active())
        event.preventDefault(); }, { passive: false });
    root.addEventListener('contextmenu', event => { if (active())
        event.preventDefault(); });
}
export function usesMobileControls(coarseWithoutHover, maxTouchPoints) {
    return coarseWithoutHover && maxTouchPoints > 0;
}
