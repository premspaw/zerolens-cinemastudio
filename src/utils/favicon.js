/**
 * Favicon Utility
 * Keeps the browser tab favicon synced with the crisp, safe-padded ZeroLens brand icon.
 */

const LIME = '#D5FF40';
const DARK_BG = '#0A0B0E';
const INNER_BG = '#11141B';
const RED_REC = '#FF3B5C';

export const initFaviconAnimation = () => {
    const link = document.querySelector("link[rel~='icon'][type='image/svg+xml']")
        || document.querySelector("link[rel~='icon']")
        || document.createElement('link');
    link.rel = 'icon';
    link.type = 'image/svg+xml';
    if (!link.parentNode) document.head.appendChild(link);

    const brandLogoSvg = `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
            <rect x="0" y="0" width="160" height="160" rx="36" fill="${DARK_BG}"/>
            <circle cx="80" cy="80" r="62" fill="${INNER_BG}"/>
            <circle cx="80" cy="80" r="58" fill="none" stroke="${LIME}" stroke-width="8.5"/>
            <path d="M55 56 H105 L55 104 H105" fill="none" stroke="${LIME}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
            <circle cx="121" cy="39" r="8" fill="${RED_REC}" stroke="${DARK_BG}" stroke-width="3"/>
        </svg>
    `.trim();

    const blob = new Blob([brandLogoSvg], { type: 'image/svg+xml' });
    link.href = URL.createObjectURL(blob);
};
