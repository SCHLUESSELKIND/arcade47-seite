export function controllerMenu(root, active, direction, confirm) {
    if (!direction && !confirm)
        return;
    const controls = Array.from(root.querySelectorAll('button:not([disabled]), select:not([disabled])'))
        .filter(control => control.getClientRects().length > 0);
    if (!controls.length)
        return;
    const index = controls.findIndex(control => control === active);
    const current = controls[Math.max(0, index)];
    if (direction) {
        controls[index < 0 ? 0 : (index + direction + controls.length) % controls.length].focus();
        return;
    }
    if (!confirm)
        return;
    if (current.tagName === 'SELECT') {
        const select = current;
        select.selectedIndex = (select.selectedIndex + 1) % select.options.length;
        select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    else
        current.click();
}
