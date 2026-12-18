export function bindPress(button, action) {
    let skipClick = false, pointer = null;
    button.addEventListener('pointerdown', event => {
        if (button.disabled)
            return;
        if (event.pointerType === 'touch' || event.pointerType === 'pen') {
            event.preventDefault();
            event.stopPropagation();
            if (pointer !== null)
                return;
            pointer = event.pointerId;
            button.setPointerCapture(pointer);
            skipClick = true;
            action();
        }
        else {
            skipClick = false;
            event.preventDefault();
        }
    });
    const release = (event) => { if (pointer === event.pointerId)
        pointer = null; };
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
    button.addEventListener('keydown', event => { if (event.code === 'Enter' || event.code === 'Space')
        skipClick = false; });
    button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        if (skipClick) {
            skipClick = false;
            return;
        }
        if (!button.disabled)
            action();
    });
}
