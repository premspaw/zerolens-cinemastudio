import test from 'node:test';
import assert from 'node:assert/strict';
import { generateOpenAPISpec } from '../mcp/openapiSpec.js';

test('generateOpenAPISpec includes top-level x-service-info and x-payment-info on payable operations', () => {
    const spec = generateOpenAPISpec('https://zerolens.in/');

    assert.equal(spec.openapi, '3.0.1');
    assert.ok(Array.isArray(spec['x-service-info']?.categories));
    assert.ok(spec['x-service-info'].categories.length > 0);

    const imageOp = spec.paths['/api/mcp/action/generate_image']?.post;
    const videoOp = spec.paths['/api/mcp/action/generate_video']?.post;
    const usageOp = spec.paths['/api/mcp/action/get_usage']?.post;

    assert.ok(imageOp?.['x-payment-info']);
    assert.ok(videoOp?.['x-payment-info']);
    assert.equal(usageOp?.['x-payment-info'], undefined);

    for (const payment of [imageOp['x-payment-info'], videoOp['x-payment-info']]) {
        assert.ok(['charge', 'session'].includes(payment.intent));
        assert.ok(['tempo', 'stripe', 'lightning', 'card'].includes(payment.method));
        assert.ok(typeof payment.amount === 'string' && Number(payment.amount) > 0);
        assert.ok(payment.currency);
        assert.ok(payment.description);
    }
});
