export const NANO3_SHORTS = { '1K': 0.75, '2K': 1, '3K': 1.5, '4K': 1.25 };
export const NANO3_COINS = NANO3_SHORTS;

export function nano3Resolution({ imageSize, resolution, quality }) {
    const size = String(imageSize || resolution || quality || '').toUpperCase();
    if (size === '3K') return '3K';
    if (['HIGH', 'XHIGH', 'MAX', '4K'].includes(size)) return '4K';
    if (['MEDIUM', '2K'].includes(size)) return '2K';
    return '1K';
}
