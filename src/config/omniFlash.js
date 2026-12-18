// Shared by the studio quote, the website route, and the MCP tools and guides.
const version = '1.2';
export const OMNI_ENGINE = `omni-flash-${version}`;
export const OMNI_MODEL = `gemini-omni-${version}-flash`;
export const OMNI_NAME = `Gemini Omni Flash ${version}`;
export const OMNI_ENGINES = Object.freeze([
    OMNI_ENGINE, 'omni-flash-1.1', 'omni-flash', OMNI_MODEL, 'gemini-omni-1.1-flash', 'omni'
]);
export const OMNI_ASPECTS = Object.freeze(['16:9', '9:16']);
export const OMNI_DURATION = Object.freeze({ min: 3, max: 15, default: 8, mcpDefault: 10 });
export const OMNI_RATES = Object.freeze({ '360p': 1.35, '720p': 4, '1080p': 6.5, '4k': 13.5 });
export const OMNI_RESOLUTIONS = Object.freeze(Object.keys(OMNI_RATES));

export function getOmniFlashQuote({ resolution = '720p', duration = OMNI_DURATION.default, aspectRatio = '16:9' } = {}, strict = false) {
    const res = String(resolution).trim().toLowerCase();
    const normalized = res === '320p' ? '360p' : res;
    const seconds = Number(duration);
    const validDuration = seconds >= OMNI_DURATION.min && seconds <= OMNI_DURATION.max;
    if (strict) {
        if (!validDuration) throw new Error(`Omni duration must be ${OMNI_DURATION.min}–${OMNI_DURATION.max} seconds.`);
        if (!OMNI_ASPECTS.includes(aspectRatio)) throw new Error(`Omni supports aspect ratios ${OMNI_ASPECTS.join(' or ')}.`);
        if (!OMNI_RESOLUTIONS.includes(normalized)) throw new Error(`Omni supports resolutions ${OMNI_RESOLUTIONS.join(', ')}.`);
    }
    const outputResolution = OMNI_RESOLUTIONS.includes(normalized) ? normalized : '720p';
    const rate = OMNI_RATES[outputResolution];
    const outputDuration = validDuration ? seconds : OMNI_DURATION.default;
    return {
        duration: outputDuration,
        resolution: outputResolution,
        aspectRatio: OMNI_ASPECTS.includes(aspectRatio) ? aspectRatio : '16:9',
        rate,
        credits: Math.ceil(rate * outputDuration)
    };
}

export function getOmniFlashRatePerSec(resolution) {
    return getOmniFlashQuote({ resolution }).rate;
}
