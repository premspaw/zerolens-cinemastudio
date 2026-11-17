import { paymentMiddleware, x402ResourceServer } from '@x402/express';
import { HTTPFacilitatorClient } from '@x402/core/server';
import { ExactEvmScheme } from '@x402/evm/exact/server';
import { MCP_ISSUER } from '../mcp/auth/oauthHandler.js';

const DEFAULT_FACILITATOR_URL = 'https://x402.org/facilitator';
const DEFAULT_NETWORK = 'eip155:84532';
const DEFAULT_PRICE = '$0.01';
const EVM_ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;

export function getX402Config(env = process.env) {
    const payTo = (env.X402_PAY_TO || '').trim();
    const facilitatorUrl = (env.X402_FACILITATOR_URL || DEFAULT_FACILITATOR_URL).trim();
    const network = (env.X402_NETWORK || DEFAULT_NETWORK).trim();
    const price = (env.X402_PRICE || DEFAULT_PRICE).trim();

    return {
        configured: EVM_ADDRESS_RE.test(payTo),
        payTo,
        facilitatorUrl,
        network,
        price
    };
}

export function buildX402Routes({ payTo, network = DEFAULT_NETWORK, price = DEFAULT_PRICE }) {
    return {
        'GET /api/x402/studio': {
            accepts: {
                scheme: 'exact',
                price,
                network,
                payTo
            },
            description: 'Pay-per-request access to ZeroLens AI Studio capabilities and workflow catalog.',
            mimeType: 'application/json'
        },
        'POST /api/x402/quote': {
            accepts: {
                scheme: 'exact',
                price,
                network,
                payTo
            },
            description: 'Generate a priced render quote for ZeroLens AI image and video workflows.',
            mimeType: 'application/json'
        }
    };
}

export function createX402PaymentMiddleware({
    env = process.env,
    facilitatorClient,
    syncFacilitatorOnStart = true
} = {}) {
    const config = getX402Config(env);
    if (!config.configured) {
        return function unconfiguredX402Middleware(req, res, next) {
            if (!req.path.startsWith('/api/x402')) {
                return next();
            }
            return res.status(503).json({
                error: 'x402_not_configured',
                message: 'Set a valid EVM address in X402_PAY_TO to enable x402 payments.'
            });
        };
    }

    const client = facilitatorClient || new HTTPFacilitatorClient({ url: config.facilitatorUrl });
    const resourceServer = new x402ResourceServer(client).register('eip155:*', new ExactEvmScheme());
    const routes = buildX402Routes(config);
    const middleware = paymentMiddleware(routes, resourceServer, undefined, undefined, syncFacilitatorOnStart);

    return function x402RouteMiddleware(req, res, next) {
        if (!req.path.startsWith('/api/x402')) {
            return next();
        }
        return middleware(req, res, next);
    };
}

export function handleX402DiscoveryRequest(_req, res) {
    const config = getX402Config(process.env);
    if (!config.configured) {
        return res.status(503).json({
            error: 'x402_not_configured',
            message: 'Set X402_PAY_TO and X402_FACILITATOR_URL to publish active x402 payment routes.'
        });
    }

    const origin = (MCP_ISSUER || 'https://zerolens.in').replace(/\/+$/, '');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).json({
        x402Version: 2,
        name: 'ZeroLens AI Studio',
        network: config.network,
        facilitator: config.facilitatorUrl,
        payTo: config.payTo,
        resources: [
            `${origin}/api/x402/studio`,
            `${origin}/api/x402/quote`
        ],
        services: [
            {
                method: 'GET',
                path: '/api/x402/studio',
                description: 'Pay-per-request access to ZeroLens AI Studio capabilities.',
                amount: config.price
            },
            {
                method: 'POST',
                path: '/api/x402/quote',
                description: 'Pay-per-request render quote for AI image and video workflows.',
                amount: config.price
            }
        ]
    });
}
