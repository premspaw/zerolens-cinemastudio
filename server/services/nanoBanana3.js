export const NANO_3 = 'gemini-nano-banana-3';

export const NANO3_SAFETY_SETTINGS = [
    { category: 'HARM_CATEGORY_IMAGE_HATE', threshold: 'OFF' },
    { category: 'HARM_CATEGORY_IMAGE_DANGEROUS_CONTENT', threshold: 'OFF' },
    { category: 'HARM_CATEGORY_IMAGE_HARASSMENT', threshold: 'OFF' },
    { category: 'HARM_CATEGORY_IMAGE_SEXUALLY_EXPLICIT', threshold: 'OFF' },
];

const NANO3_ALIASES = new Set([
    NANO_3,
    'nano-banana-3',
    'nb3',
    'banana3',
    'banana-3',
    'nano-banana-2',
    'nano-banana-2.1',
    'gemini-nano-banana-2.1',
    'nb2',
    'banana2',
    'banana-2',
    'nano-banana-2-open',
    'nb2-open',
    'gemini-3.1-flash-image',
    'gemini-3.1-flash-image-preview',
    'nano-banana',
    'banana',
    'gemini',
]);

export function isNanoBanana3Model(model) {
    const m = String(model || '').trim().toLowerCase();
    return NANO3_ALIASES.has(m);
}

// API keys use the express endpoint. Never put credentials into logged URLs.
export function nano3Endpoint(project, token, cloudKey = process.env.GOOGLE_CLOUD_API_KEY) {
    const key = cloudKey?.trim();
    if (!token && !key) throw new Error('Nano Banana 3 requires Vertex credentials or a Cloud API key.');
    const path = token ? `v1beta1/projects/${project}/locations/global` : 'v1';
    return {
        url: `https://aiplatform.googleapis.com/${path}/publishers/google/models/${NANO_3}:generateContent`,
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : { 'x-goog-api-key': key }),
        },
    };
}

export { nano3Resolution } from '../../src/config/nano3Pricing.js';

// Vertex has no native 3K tier. Resize once before saving the final JPEG.
export async function resizeNano3Export(buffer) {
    const { Jimp } = await import('jimp');
    const image = await Jimp.read(buffer);
    image.resize(image.width >= image.height ? { w: 3072 } : { h: 3072 });
    return image.getBuffer('image/jpeg', { quality: 95 });
}

export function nano3Config(size, ratio) {
    return {
        maxOutputTokens: 65535,
        responseModalities: ['TEXT', 'IMAGE'],
        thinkingConfig: { thinkingLevel: 'MEDIUM' },
        imageConfig: {
            ...(ratio && ratio !== 'auto' ? { aspectRatio: ratio } : {}),
            ...(size ? { imageSize: size } : {}),
            imageOutputOptions: { mimeType: size ? 'image/jpeg' : 'image/png' },
        },
    };
}

// Binary edits require an opaque base and matching binary mask, at most 2K.
export async function nano3MaskParts(imageBuffer, maskBuffer) {
    const { Jimp, ResizeStrategy } = await import('jimp');
    const base = await Jimp.read(imageBuffer);
    const mask = await Jimp.read(maskBuffer);
    const scale = Math.min(1, 2048 / Math.sqrt(base.width * base.height));
    const w = Math.round(base.width * scale);
    const h = Math.round(base.height * scale);
    if (scale < 1) base.resize({ w, h });
    if (mask.width !== w || mask.height !== h) {
        mask.resize({ w, h, mode: ResizeStrategy.NEAREST_NEIGHBOR });
    }
    const opaque = new Jimp({ width: w, height: h, color: 0xffffffff }).composite(base, 0, 0);
    return Promise.all([opaque, mask].map(async (image, index) => ({
        inlineData: { mimeType: 'image/png', data: (await image.getBuffer('image/png')).toString('base64') },
        imageMetadata: { referenceType: index === 0 ? 'BASE_IMAGE' : 'MASK' },
    })));
}
