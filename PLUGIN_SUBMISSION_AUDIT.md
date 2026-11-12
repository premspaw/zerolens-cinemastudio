# ZeroLens OpenAI Plugin Submission Audit

> Consolidated long-term reference: [docs/OPENAI_PLUGIN_REFERENCE.md](docs/OPENAI_PLUGIN_REFERENCE.md). It combines this audit with the submission guide and capability map.

**Audit date:** 6 November 2026  
**Repository:** `SANDBOX-AI-STUDIO` (local workspace)  
**Package reviewed:** `zerolens-ai-studio-plugin.zip` (150,330 bytes; dated 21 October 2026); desktop submission reviewed separately was `zerolens-ai-studio-1.0.0.zip`  
**Source package:** `plugins/zerolens-ai-studio/`

## Scope and limitation

This audit reads the submitted ZIP, source plugin manifest and skills, application route/workspace inventory, and MCP tool registration/handlers. The pasted OpenAI document is general Plugin Guidelines, not the specific Package checks or MCP scan findings. No Plugin Creator `prepare-plugin-submission` skill is installed or available in this session. Therefore this report identifies source issues that are evident in the repository, but cannot map them to portal finding IDs or claim that a particular one caused the reported rejection.

## Package contents

The ZIP contains a root `plugin.json`, root `mcp.json`, `assets/icon.png`, `assets/logo.png`, and six skill directories: cinema, image generation, marketing, pricing, UGC, and video generation. It does not include app source, private credentials, or an actual MCP server implementation; the package connects to `https://zerolens.in/api/mcp`.

The `plugin.json` has identity, description, support/privacy/terms URLs, prompts, brand color, and icon/logo paths. The ZIP is dated before the current local source modifications may have occurred; prepare from the source directory and verify ZIP entry contents before uploading any replacement.

## App coverage observed

The React app routes/workspaces include: home, authentication, assets, avatar studio, living avatar, director's cut, marketing studio, ad studio, carousel, UGC, motion control, admin, settings, pricing, brand voice, agent, cinematic studio, general studio, YourVoice, MCP connection, storyboard, templates, edits, mobile record, remix/motion transfer, object swap, and AI influencer modes. Components/features also include podcast, canvas/nodes, and related editing workflows.

The MCP tool set returned by `server/mcp/server.js` is narrower: `search`, `fetch`, `generate_image`, `generate_video`, `check_generation`, `list_projects`, `get_project`, and `get_usage`. A separate `openapiSpec.js` additionally includes legacy Cinema, UGC, and Marketing tools. These integrations must be reconciled so the portal listing describes only the tools actually served, authenticated, and supported. A skill can explain a workflow; it cannot expose an application feature as a working tool by itself.

## Findings requiring attention before resubmission

### 1. Skills describe tools and features that do not match the registered MCP tools

Several skill files direct the model to call names such as `cinema_generate_video`, `cinema_generate_image`, `ugc_generate_ad_script`, `marketing_generate_carousel`, and other marketing operations. Those names are not in the primary `getAllMcpTools()` list; they appear in a separate legacy OpenAPI aggregator. Confirm which protocol endpoint the portal scans and remove or implement any skills that direct users to unavailable tools.

### 2. Generation confirmation is described but not enforced server-side

`generate_video` and `generate_image` descriptions instruct the model to obtain approval and pass `user_confirmed: true`, but the schema defaults that field to `true`, does not require it, and the handlers do not reject a missing/false confirmation before consuming credits. This is inconsistent with the package skills' mandatory confirmation protocol and can cause a generation/credit deduction without an enforced consent check. Enforce confirmation in the server and make the input required with a false/absent-safe default before advertising this guarantee.

### 3. Legacy MCP tools need authentication and ownership review

The legacy Cinema/UGC/Marketing handlers in `server/mcp/tools/*.js` make HTTP calls without visibly attaching the authenticated user's token. Some schemas accept a caller-supplied `userId`; other code uses literals such as `mcp_user` or `mcp_agent`. Legacy asset listing accepts an arbitrary `userId`. This requires a server-side authorization audit and ownership-scoped implementation before those tools are publicly exposed. Avoid publishing them in the OpenAPI scan until they are authenticated and scoped to the connected account.

### 4. Digital credits and service use must be described accurately

The current listing advertises credit budgeting, while generation tools deduct ZeroLens Shorts. The pasted guidelines state that plugins may not sell digital services or credits, and existing-account access must not present purchase/upgrade flows. Do not include checkout, upgrade promotion, plan sales, or unsupported free-credit claims in plugin flows. Confirm the eligible account-use model for credit-consuming generation with the OpenAI submission reviewer before publishing; this audit cannot determine eligibility from source code alone.

### 5. Pricing reference has inconsistencies and should not be used as authoritative cost disclosure

`pricing-and-credits/SKILL.md` includes hard-coded model rates, a USD conversion, and models not consistently supported by current MCP schemas. For example, image tool rates and engine enums vary between MCP tool files. Derive any displayed cost from the exact selected model/options and server billing logic, keep the listing free of promotional pricing, and remove model/rate claims that cannot be verified. The app's live price/credit rules need one source of truth.

### 6. Some skill copy makes unsupported claims or instructs behavior outside tool capabilities

Examples include “viral,” “high-converting,” claimed durations/quality, “8k,” model capability assertions, fake social-proof/result examples, and instructions to create direct downloads or previews. Rewrite skills as neutral, task-scoped guidance that reflects returned tool fields. Never invent testimonials, discounts, product results, or generated assets. Replace old “always call” references with the real registered tool names and actual parameters.

### 7. Search/fetch behavior and citation sources need review

The `search` tool searches the authenticated user's assets plus an embedded knowledge base; the knowledge-base entries point to `/docs/...` URLs that may not exist. Verify every source URL and ensure search/fetch only returns the user's own data. Do not imply that the tool searches the public internet; it is a ZeroLens asset/knowledge search.

### 8. Verify public metadata and assets

Check that the support, privacy, and terms URLs in `plugin.json` load publicly, are current, identify the same publisher, and explain the required data categories, purposes, recipients, retention, and user controls. The source icon and logo are valid-size PNG files (69,891 bytes each), but should be visually checked to ensure both roles use the intended artwork. Confirm listing fields match the verified publisher identity.

## Package vs server checks

- Package metadata and skill findings are fixed in the source package, then require a new ZIP upload.
- MCP tool findings are fixed in the deployed `zerolens.in` server; a new ZIP does not change server tool schemas or behavior.
- After server fixes, reconnect/rescan the MCP endpoint. If a finding is intentionally valid but automated review still flags it, use the portal's manual-review path and explain the exact behavior.
- The submission portal's actual findings are still needed to confirm which items are blocking. This report is not a substitute for those findings.

## Recommended order

1. Copy the actual portal Package checks and MCP scan findings, including tool names and blocking labels.
2. Fix or disable legacy tools that lack authenticated, user-scoped handlers; then deploy and rescan.
3. Enforce consent before credit-consuming generation; make confirmation non-optional and non-defaulted to true.
4. Reconcile tool registration, schemas, billing rates, and skills against the deployed server's actual behavior.
5. Rewrite skill files and listing metadata; verify privacy/support/legal URLs and icon/logo assets.
6. Build a fresh ZIP from `plugins/zerolens-ai-studio/`, inspect its entries, upload it, and resolve every blocking check.

## Follow-up: Reels scripting and ZeroEdits

The app's `ZeroEditsPage.tsx` has a Script Room that writes and revises story/Reels scripts and can pass a finished script into the editing workflow. The replacement package version 1.0.6 includes `write-instagram-reels-script`, a text-only skill that drafts timed lines, visual beats, and on-screen text without inventing product claims or performance promises. A standalone `ScriptWriterPage.jsx` exists but was not found mounted from `src/App.jsx`; Script Room is the verified wired workflow.

The app source includes deterministic FFmpeg acoustic silence analysis, a code renderer/export pipeline, and also AI-assisted transcript/cut planning. Acoustic silence detection identifies low-audio intervals; it cannot judge whether a pause is semantically unnecessary. No frontend caller for the dedicated `/api/reels/projects/:id/analyze/silence` endpoint was found in the ZeroEdits feature during this audit. The replacement package includes a `zeroedits-workflow` skill to direct the user to the app, but it explicitly does not claim the ChatGPT MCP edited or exported footage. Verify and wire the silence-analysis UI before advertising a standalone non-AI silence-removal control.

The consolidated current reference is [docs/OPENAI_PLUGIN_REFERENCE.md](docs/OPENAI_PLUGIN_REFERENCE.md). The current replacement ZIP is `zerolens-ai-studio-openai-1.0.6.zip`; the older 1.0.1 through 1.0.5 ZIPs remain unchanged.

## Key source files reviewed

- `plugins/zerolens-ai-studio/plugin.json`
- `plugins/zerolens-ai-studio/mcp.json`
- `plugins/zerolens-ai-studio/skills/*/SKILL.md`
- `src/App.jsx`
- `server/mcp/server.js`
- `server/mcp/openapiSpec.js`
- `server/mcp/tools/{imageTools,videoTools,searchTools,projectTools,statusTools,usageTools,cinemaTools,ugcTools,marketingTools}.js`

