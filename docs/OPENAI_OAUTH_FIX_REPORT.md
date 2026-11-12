# ZeroLens OpenAI Plugin OAuth Fix Report

**Date:** 6 November 2026  
**Package:** `zerolens-ai-studio-openai-1.0.7.zip`  
**Scope:** Follow-up to the pasted OpenAI Plugin Guidelines, Authentication, Connect and Test, and Build Skills guides, plus the repeated package diagnostic asking for OAuth auth settings and `client.mode`.

## What caused the repeated problem

There were two separate layers involved:

1. **Plugin ZIP metadata:** the portal needs the auth declaration in the plugin manifest. The current manifest declares OAuth, DCR, and both endpoints under `extensions.com.openai.auth`. The MCP manifest stays limited to fields allowed by its schema; putting `extensions` in `mcp.json` caused the earlier JSON/schema errors.
2. **Live MCP server behavior:** the local server previously lacked a protected-resource metadata document and `WWW-Authenticate` discovery challenge, did not carry the requested OAuth `resource` through authorization and token exchange, and signed tokens for a generic audience instead of the canonical MCP URL. A corrected ZIP alone cannot change the deployed server.

## Changes made

### Plugin package

- Bumped the manifest to version `1.0.7` so the portal can distinguish this upload from the previous archive.
- Kept `type: "oauth"`, `client.mode: "dcr"`, and explicit authorization/token URLs at `plugin.json` → `extensions.com.openai.auth`.
- Kept `mcp.json` schema-valid with a Streamable HTTP server at `https://zerolens.in/api/mcp`.
- Retained the six focused skills for onboarding, image creation, video creation, finding assets, Instagram Reels script drafting, and ZeroEdits workflow guidance. Skills provide workflows and boundaries; the MCP server provides authenticated live account data and actions. The package does not claim to edit or export footage through an MCP tool.

### Server source

- Added RFC 9728 protected-resource metadata at `/.well-known/oauth-protected-resource` (and the path-qualified discovery URL).
- Added a `WWW-Authenticate` challenge on unauthenticated requests, pointing to that metadata. Unauthenticated MCP `tools/call` requests now receive an MCP error result containing `_meta["mcp/www_authenticate"]`, as described in the Authentication guide.
- Bound issued tokens to the canonical resource URL `https://zerolens.in/api/mcp`, and validate issuer, audience, expiration, and each tool's required scope.
- Carry `resource` through the authorize form, authorization code, token exchange, and refresh exchange; mismatches are rejected.
- Advertise issuer identification and return the issuer (`iss`) on success and OAuth error redirects.
- Add OAuth `securitySchemes` metadata to each listed tool.
- Removed an unauthenticated development mock-user fallback from MCP tool dispatch.

Files changed: `server.js`, `server/mcp/server.js`, `server/mcp/auth/oauthHandler.js`, `server/mcp/auth/mcpAuthMiddleware.js`, `plugins/zerolens-openai-ready/plugin.json`, and `docs/OPENAI_PLUGIN_REFERENCE.md`.

## Package inspection performed

- Opened the rebuilt ZIP and parsed `plugin.json` and `mcp.json`.
- Confirmed version `1.0.7`, OAuth/DCR auth values, and MCP URL.
- Confirmed all ten ZIP entries have relative forward-slash paths, with no backslashes, absolute paths, or `..` path segments.
- Ran Node syntax checks on the changed JavaScript files. These checks do not exercise the live OAuth flow or replace MCP Inspector/portal scans.
- Did not run the project test suite.

## What still has to happen before the server-side fix is live

The code changes are local to this workspace. Deploy the server before expecting the public endpoint or OpenAI MCP scan to see them. Then:

1. Confirm `PUBLIC_APP_URL=https://zerolens.in` in production and configure `ZEROLENS_MCP_SECRET` with at least 32 random bytes.
2. Confirm the DCR endpoint is reachable and that the exact redirect URI displayed by the OpenAI connection page is accepted. The deployment currently reads its allowed predefined-client redirect URIs from `MCP_REDIRECT_URIS`; DCR registrations are stored in process memory, so a restart clears those registrations.
3. Use MCP Inspector to walk through registration, authorize, token exchange, protected-resource discovery, and an authenticated tool call. Verify the token audience is exactly `https://zerolens.in/api/mcp`.
4. Rescan the deployed MCP server in the OpenAI plugin portal and resolve any actual tool findings it reports.
5. Upload the new ZIP and wait for package checks. If the portal still says `Declare client.mode`, check that the portal shows version `1.0.7` and that the uploaded file is this ZIP, not a previous archive.

The OpenAI scan and human review decide acceptance; this report and ZIP cannot guarantee approval. The existing generation handlers also still need the separate source-audit remediation for enforcing explicit user confirmation before credit-consuming image/video generation.
