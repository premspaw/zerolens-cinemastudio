import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
    buildAgentSkillsIndex,
    handleAgentSkillMarkdownRequest,
    handleAgentSkillsIndexRequest
} from '../http/agentSkills.js';

function createMockRes() {
    const headers = {};
    return {
        statusCode: 200,
        body: undefined,
        ended: false,
        headers,
        setHeader(name, value) {
            headers[name.toLowerCase()] = value;
        },
        getHeader(name) {
            return headers[name.toLowerCase()];
        },
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(payload) {
            this.body = payload;
            this.ended = true;
            return this;
        },
        send(payload) {
            this.body = payload;
            this.ended = true;
            return this;
        },
        end() {
            this.ended = true;
            return this;
        }
    };
}

test('buildAgentSkillsIndex conforms to Agent Skills Discovery RFC v0.2.0', () => {
    const index = buildAgentSkillsIndex('https://zerolens.in/');
    assert.equal(index.$schema, 'https://schemas.agentskills.io/discovery/0.2.0/schema.json');
    assert.ok(Array.isArray(index.skills) && index.skills.length >= 2);

    for (const skill of index.skills) {
        assert.match(skill.name, /^[a-z0-9-]+$/);
        assert.equal(skill.type, 'skill-md');
        assert.ok(skill.description.length > 10);
        assert.equal(skill.url, `/.well-known/agent-skills/${skill.name}/SKILL.md`);
        assert.match(skill.digest, /^sha256:[0-9a-f]{64}$/);
    }
});

test('skill SKILL.md artifacts match published sha256 digests and reject unknown skills', () => {
    const indexRes = createMockRes();
    handleAgentSkillsIndexRequest({}, indexRes);
    assert.equal(indexRes.statusCode, 200);
    assert.match(indexRes.getHeader('content-type'), /^application\/json/i);

    for (const entry of indexRes.body.skills) {
        const mdRes = createMockRes();
        handleAgentSkillMarkdownRequest({ method: 'GET', params: { skillName: entry.name } }, mdRes);
        assert.equal(mdRes.statusCode, 200);
        assert.equal(mdRes.getHeader('content-type'), 'text/markdown; charset=utf-8');
        assert.ok(Number(mdRes.getHeader('x-markdown-tokens')) > 0);

        const actualDigest = `sha256:${crypto.createHash('sha256').update(mdRes.body, 'utf8').digest('hex')}`;
        assert.equal(actualDigest, entry.digest);
    }

    const notFoundRes = createMockRes();
    handleAgentSkillMarkdownRequest({ method: 'GET', params: { skillName: '__proto__' } }, notFoundRes);
    assert.equal(notFoundRes.statusCode, 404);
});

