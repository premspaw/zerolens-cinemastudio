import test from 'node:test';
import assert from 'node:assert/strict';
import { createWebMcpTools, registerWebMcpTools } from '../../src/utils/webMcp.js';

test('registerWebMcpTools registers tools on document.modelContext with AbortController signal', async () => {
    const registered = [];
    const doc = {
        modelContext: {
            async registerTool(tool, options) {
                registered.push({ tool, options });
            }
        }
    };

    const cleanup = registerWebMcpTools({ doc, nav: {} });
    assert.equal(registered.length, 3);

    for (const { tool, options } of registered) {
        assert.ok(tool.name);
        assert.ok(tool.description);
        assert.equal(tool.inputSchema.type, 'object');
        assert.equal(typeof tool.execute, 'function');
        assert.ok(options.signal instanceof AbortSignal);
        assert.equal(options.signal.aborted, false);
    }

    cleanup();
    for (const { options } of registered) {
        assert.equal(options.signal.aborted, true);
    }
});

test('registerWebMcpTools falls back to navigator.modelContext when document.modelContext is absent', async () => {
    const registered = [];
    const nav = {
        modelContext: {
            async registerTool(tool, options) {
                registered.push({ tool, options });
            }
        }
    };

    const cleanup = registerWebMcpTools({ doc: {}, nav });
    assert.equal(registered.length, 3);
    cleanup();
    assert.equal(registered[0].options.signal.aborted, true);
});

test('registerWebMcpTools safely no-ops when WebMCP is unavailable and tool callbacks execute cleanly', async () => {
    const cleanup = registerWebMcpTools({ doc: {}, nav: {} });
    assert.equal(typeof cleanup, 'function');
    cleanup();

    let navigatedTab = null;
    let assignedPath = null;
    const tools = createWebMcpTools({
        onNavigateTab: (tab) => {
            navigatedTab = tab;
        },
        win: {
            location: {
                origin: 'https://zerolens.in',
                pathname: '/',
                assign: (p) => {
                    assignedPath = p;
                }
            }
        }
    });

    const searchTool = tools.find((t) => t.name === 'search_zerolens_workflows');
    const searchRes = JSON.parse(await searchTool.execute({ query: 'food' }));
    assert.equal(searchRes.count, 1);
    assert.equal(searchRes.results[0].url, 'https://zerolens.in/food');

    const navTool = tools.find((t) => t.name === 'navigate_zerolens');
    await navTool.execute({ destination: 'ugc' });
    assert.equal(navigatedTab, 'ugc');

    await navTool.execute({ destination: 'cinema' });
    assert.equal(assignedPath, '/cinema');

    const infoTool = tools.find((t) => t.name === 'get_zerolens_info');
    const infoRes = JSON.parse(await infoTool.execute());
    assert.equal(infoRes.name, 'ZeroLens AI Studio');
    assert.equal(infoRes.discovery.mcpServerCard, 'https://zerolens.in/.well-known/mcp/server-card.json');
});

