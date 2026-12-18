export function assetUrl(path) {
    const prefix = typeof location !== 'undefined' && /^\/(?:arcade|games|platform|wutbuergaz|mensur)(?:\/|$)/.test(location.pathname) ? '/arcade' : '';
    return prefix + path;
}
