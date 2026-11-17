import crypto from 'node:crypto';
import { MCP_ISSUER } from '../mcp/auth/oauthHandler.js';

let cachedKeyPair = null;

function computeJwkThumbprint(jwk) {
    const canonical = JSON.stringify({
        crv: jwk.crv,
        kty: jwk.kty,
        x: jwk.x
    });
    return crypto.createHash('sha256').update(canonical, 'utf8').digest('base64url');
}

function loadOrGenerateEd25519KeyPair() {
    if (cachedKeyPair) return cachedKeyPair;

    const configuredPem = (process.env.WEB_BOT_AUTH_PRIVATE_KEY || '').trim();
    let privateKey;
    let publicKey;

    if (configuredPem) {
        const normalizedPem = configuredPem.replace(/\\n/g, '\n');
        privateKey = crypto.createPrivateKey(normalizedPem);
        publicKey = crypto.createPublicKey(privateKey);
    } else {
        const generated = crypto.generateKeyPairSync('ed25519');
        privateKey = generated.privateKey;
        publicKey = generated.publicKey;
    }

    const exportedPublic = publicKey.export({ format: 'jwk' });
    const kid = (process.env.WEB_BOT_AUTH_KEY_ID || '').trim() || computeJwkThumbprint(exportedPublic);

    const publicJwk = {
        kty: exportedPublic.kty,
        crv: exportedPublic.crv,
        kid,
        x: exportedPublic.x,
        use: 'sig',
        alg: 'EdDSA'
    };

    cachedKeyPair = { privateKey, publicKey, publicJwk, kid };
    return cachedKeyPair;
}

export function resetWebBotAuthKeyCache() {
    cachedKeyPair = null;
}

/**
 * Build the IETF Web Bot Auth JWKS directory document.
 */
export function buildHttpMessageSignaturesDirectory() {
    const { publicJwk } = loadOrGenerateEd25519KeyPair();
    return {
        keys: [publicJwk]
    };
}

export function handleHttpMessageSignaturesDirectoryRequest(_req, res) {
    res.setHeader('Content-Type', 'application/http-message-signatures-directory+json');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('Access-Control-Allow-Origin', '*');
    return res.status(200).send(JSON.stringify(buildHttpMessageSignaturesDirectory(), null, 2));
}

function buildSignatureBase({ method, authority, pathWithQuery, signatureAgent, signatureParams }) {
    return [
        `"@method": ${method.toUpperCase()}`,
        `"@authority": ${authority}`,
        `"@path": ${pathWithQuery}`,
        `"signature-agent": ${signatureAgent}`,
        `"@signature-params": ${signatureParams}`
    ].join('\n');
}

/**
 * Sign an outbound HTTP request per RFC 9421 + Web Bot Auth.
 * Returns headers including Signature-Agent, Signature-Input, and Signature.
 */
export function signWebBotAuthRequest(targetUrl, options = {}) {
    const parsed = new URL(targetUrl);
    const method = (options.method || 'GET').toUpperCase();
    const baseOrigin = (options.agentOrigin || MCP_ISSUER || 'https://zerolens.in').replace(/\/+$/, '');
    const signatureAgent = `"${baseOrigin}/.well-known/http-message-signatures-directory"`;

    const created = Number.isFinite(options.created) ? Math.floor(options.created) : Math.floor(Date.now() / 1000);
    const ttlSeconds = Number.isFinite(options.expiresInSeconds) ? Math.max(1, Math.floor(options.expiresInSeconds)) : 300;
    const expires = created + ttlSeconds;

    const { privateKey, kid } = loadOrGenerateEd25519KeyPair();
    const params = `("@method" "@authority" "@path" "signature-agent");created=${created};expires=${expires};keyid="${kid}";alg="ed25519";tag="web-bot-auth"`;
    const signatureBase = buildSignatureBase({
        method,
        authority: parsed.host,
        pathWithQuery: parsed.pathname,
        signatureAgent,
        signatureParams: params
    });

    const signatureB64 = crypto.sign(null, Buffer.from(signatureBase, 'utf8'), privateKey).toString('base64');

    return {
        ...(options.headers || {}),
        'Signature-Agent': signatureAgent,
        'Signature-Input': `sig1=${params}`,
        Signature: `sig1=:${signatureB64}:`
    };
}

/**
 * Verify a signed Web Bot Auth request against the published public JWK.
 */
export function verifyWebBotAuthRequest(targetUrl, { method = 'GET', headers = {}, jwk } = {}) {
    const getHeader = (name) => {
        const lower = name.toLowerCase();
        for (const [k, v] of Object.entries(headers)) {
            if (k.toLowerCase() === lower) return v;
        }
        return undefined;
    };

    const signatureAgent = getHeader('signature-agent');
    const signatureInput = getHeader('signature-input');
    const signatureHeader = getHeader('signature');
    if (!signatureAgent || !signatureInput || !signatureHeader) return false;

    const inputMatch = signatureInput.match(/^sig1=(.+)$/);
    const sigMatch = signatureHeader.match(/^sig1=:([A-Za-z0-9+/=]+):$/);
    if (!inputMatch || !sigMatch) return false;

    const parsed = new URL(targetUrl);
    const signatureBase = buildSignatureBase({
        method,
        authority: parsed.host,
        pathWithQuery: parsed.pathname,
        signatureAgent,
        signatureParams: inputMatch[1]
    });

    const verifyJwk = jwk || buildHttpMessageSignaturesDirectory().keys[0];
    const publicKey = crypto.createPublicKey({ key: verifyJwk, format: 'jwk' });
    return crypto.verify(
        null,
        Buffer.from(signatureBase, 'utf8'),
        publicKey,
        Buffer.from(sigMatch[1], 'base64')
    );
}

