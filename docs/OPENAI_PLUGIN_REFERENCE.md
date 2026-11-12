# ZeroLens OpenAI Plugin Reference

**Last reviewed:** 6 November 2026  
**Purpose:** One durable reference for the ZeroLens plugin package, source audit, app capability map, remaining server work, and OpenAI upload process.

## Current files

| File | Purpose |
|---|---|
| `zerolens-ai-studio-openai-1.0.8.zip` | Updated package with explicit extensions.com.openai.auth.type OAuth configuration |
| `plugins/zerolens-openai-ready/` | Editable source used to build the replacement ZIP |
| `docs/OPENAI_OAUTH_FIX_REPORT.md` | Findings from the pasted guides, OAuth source fixes, ZIP inspection, and remaining deployment steps |
| `zerolens-ai-studio-plugin.zip` | Existing workspace archive, version 1.0.0 content |
| `PLUGIN_SUBMISSION_AUDIT.md` | Earlier detailed source audit |
| `OPENAI_PLUGIN_SUBMISSION_GUIDE.md` | Earlier upload guide and app-to-plugin capability map |

The desktop ZIP provided for review was `C:\Users\Hemanth\Desktop\muse\zerolens-ai-studio-1.0.0.zip`, 150,208 bytes, dated 6 November 2026. Its file list and listing manifest matched the workspace's 1.0.0 archive, but its SHA-256 differed. Replacement ZIPs 1.0.1 through 1.0.6 were created separately; they do not overwrite either original archive.

## What the replacement ZIP contains

- Root `plugin.json` and root `mcp.json` for the Agent Plugins package format.
- Existing ZeroLens icon and logo PNG assets.
- `skills/get-started/SKILL.md` for onboarding and safe use.
- `skills/create-image/SKILL.md` for the image generation tool.
- `skills/create-video/SKILL.md` for video generation and status follow-up.
- `skills/find-assets/SKILL.md` for asset search/fetch, projects, and account usage.
- `skills/write-instagram-reels-script/SKILL.md` for drafting Reels scripts in conversation.
- `skills/zeroedits-workflow/SKILL.md` for guidance on using ZeroEdits without claiming the plugin edited a file.

The manifest has a new version number, a narrower description of the connected MCP, positive and negative review cases, and an onboarding skill reference. The old separate pricing, cinema, UGC, and marketing skill files were not copied because their model rates or tool names do not consistently match the primary MCP registry. This avoids claiming capabilities that the connected tool list may not expose.

After the first 1.0.2 archive was rejected because Windows backslashes appeared in ZIP member paths, it was rebuilt with forward-slash ZIP paths (for example, `assets/icon.png`). The portal then requested an explicit MCP auth type, OAuth endpoints, and `client.mode`. Version 1.0.7 declares `type: "oauth"`, `client.mode: "dcr"`, `authorizationUrl: "https://zerolens.in/api/mcp/auth/authorize"`, and `tokenUrl: "https://zerolens.in/api/mcp/auth/token"` at `plugin.json` -> `extensions.com.openai.auth`. DCR matches the registration endpoint advertised by the local ZeroLens OAuth metadata. The `mcp.json` files contain only schema-allowed server connection fields. The ZIP's paths and manifest were inspected after rebuilding. This follows the portal diagnostic and [OpenAI's plugin packaging documentation](https://developers.openai.com/plugins/build/plugins).

## What the app does and what this plugin currently exposes

The local React app has workspaces for home/authentication, assets, avatar studio, living avatar, director's cut, marketing and ad studios, carousel, UGC, motion control, admin, settings, pricing, brand voice, agent, cinematic studio, general studio, YourVoice, MCP connection, storyboard, templates, ZeroEdits/mobile recording, remix/motion transfer, object swap, AI influencer modes, podcast, and canvas/node workflows. ZeroEdits includes Script, Edit, and Post stages. Script Room writes and revises story/Reels scripts and can pass a finished script into its editing workflow. The standalone `src/components/pages/ScriptWriterPage.jsx` exists but was not found mounted from `src/App.jsx`; Script Room is the verified wired script workflow.

The primary tool list built by `server/mcp/server.js` contains these eight tools. Source changes now attach OAuth `securitySchemes` metadata to each public tool, publish RFC 9728 protected-resource metadata, issue resource-audience tokens, and attach an MCP auth challenge when an unauthenticated tool call arrives. The HTTP 401 path also sends `WWW-Authenticate`. These changes are local source edits only; they must be deployed before a live OpenAI MCP scan can observe them.

| User goal | Tool(s) | Described in 1.0.6 package |
|---|---|---|
| Create an image | `generate_image` | Yes |
| Create a video | `generate_video` | Yes |
| Check a render | `check_generation` | Yes |
| Search/fetch ZeroLens assets or supported knowledge entries | `search`, `fetch` | Yes |
| List projects or inspect one project | `list_projects`, `get_project` | Yes |
| View connected account usage | `get_usage` | Yes |
| Draft an Instagram Reels script in conversation | No MCP tool; package skill supplies writing guidance | Yes, text-only assistance |
| Get guidance for the ZeroEdits workflow | No MCP tool; package skill gives app navigation guidance | Yes, guidance only |
| Edit footage/timeline, clean speech, export a reel | No verified primary MCP tool | No |
| Generate carousels, ad campaigns, brand voice or UGC scripts | Legacy OpenAPI definitions exist, but these are not in the primary MCP list | No |
| Avatar, living avatar, podcast, storyboard, templates, motion transfer, object swap, influencer studio | App workspaces exist; no corresponding verified primary MCP tool | No |

A skill describes behavior; it does not add a callable MCP operation. `server/mcp/openapiSpec.js` also includes separate legacy Cinema, UGC, and Marketing definitions. Before listing those, reconcile them with the deployed endpoint and verify authentication, account ownership, tool annotations, and actual behavior.

### Instagram/Reels script writing

The ZeroEdits Script Room is wired into `src/features/ZeroEdits/ZeroEditsPage.tsx`; it calls `/api/script-brain` endpoints and supports script writing and revision. The replacement package adds a text-only skill for a timed Reel script, spoken lines, visual beats, and optional on-screen text using facts supplied by the user. It does not claim the ChatGPT plugin saved the script to the user's account.

### Code-based editing and silence removal

The source includes deterministic FFmpeg acoustic silence detection in `server/reels/media.js`, an authenticated analysis route at `/api/reels/projects/:id/analyze/silence`, and code-based render/export logic. Acoustic silence detection identifies low-audio intervals; it does not decide whether a pause is semantically unnecessary. ZeroEdits also contains AI-assisted transcript and cut-planning workflows, so the complete editing path should not be described as fully non-AI. This audit did not find a frontend caller for the dedicated `/analyze/silence` route in the ZeroEdits feature. Verify that UI path before promising a standalone non-AI silence-removal control. The replacement `zeroedits-workflow` skill directs users to the app and clearly states that the ChatGPT MCP cannot edit or export footage.

## Source audit findings

### Generation approval is not enforced by the local tool handlers

The `generate_image` and `generate_video` tool schemas describe `user_confirmed`, default it to `true`, and do not require it. Their handlers do not reject a missing/false confirmation before credit consumption. The replacement skills tell the assistant to ask before generation, but skill wording cannot enforce server behavior. Fix and deploy the server-side check, require an explicit approval value, avoid a true default, and rescan the deployed MCP before treating approval as enforced.

### Legacy tools need authentication and account ownership review

Some legacy Cinema/UGC/Marketing handlers call internal HTTP endpoints without visibly forwarding an authenticated user token. Some take a caller-supplied `userId`; some use literals such as `mcp_user` or `mcp_agent`. The legacy asset listing also accepts a user ID. Do not expose these until the deployed implementation derives identity from authenticated context and scopes reads/writes to the connected account.

### Credit billing needs careful, accurate treatment

Generation may deduct existing ZeroLens account credits. The submitted guidelines say plugins cannot sell digital services or credits and must not promote subscriptions or upgrades. The replacement listing does not provide checkout or upgrade flows and states that generation can consume credits already available in the connected account. Whether this account-use model is eligible remains for OpenAI review; a ZIP cannot decide that policy question.

### Old price guide was not carried over

The old `pricing-and-credits/SKILL.md` has fixed rates, a USD conversion, and model references that do not consistently match the current MCP schemas. Do not treat those values as authoritative. Pricing and the billing calculation need one source of truth in the app/server. If a generation tool omits or ambiguously describes a cost, do not guess.

### Old skills made unsupported or mismatched claims

The old package included terms like “viral,” “high-converting,” quality guarantees, and sample social-proof claims, plus tool names that are absent from the primary MCP registration. They were not carried into the replacement. Skills should report only capabilities and results supported by the live tools. Never invent testimonials, discounts, generated outputs, citations, or asset URLs.

### Search/fetch scope and links need live verification

The local `search` handler searches the authenticated user's assets and a built-in ZeroLens knowledge base; it is not general web search. Some knowledge-base entries link to `/docs/...` URLs that need verification. Check that results only include the connected user's data and that any URLs returned are valid and appropriate to cite.

### Publisher and legal URLs need verification

The replacement retains the URLs and publisher identity from the original manifest. Before submission, confirm the support, privacy, and terms pages are publicly accessible, current, identify the correct publisher, and explain collected data categories, uses, recipients, retention, and available user controls. The PNG assets are present; visually verify they are the intended icon/logo artwork.

## Package checks versus MCP checks

- Package metadata and skill findings are fixed under `plugins/zerolens-openai-ready/`, then require building and uploading a new ZIP.
- MCP tool findings are fixed in the deployed ZeroLens server and rescanned from the connected endpoint. Uploading a ZIP does not change live MCP tool schemas or behavior.
- The pasted OpenAI guideline page was general policy text. It was not the portal's actual **Package checks** output or **MCP tool scan** findings. Thus the exact blocking finding IDs and reasons are still unknown.
- No approval is guaranteed by preparing a clean package. The portal's new scan is authoritative for its checks.

## Submission steps

1. Verify the submission identity is the intended verified developer or organization.
2. Check the public support, privacy, and terms URLs and confirm the live MCP endpoint is the intended production service.
3. Deploy the server auth changes and confirm the production OAuth metadata/resource metadata and DCR callback allowlist are set for the exact redirect URI shown in the OpenAI connection screen.
4. In the Plugins portal, open the existing ZeroLens draft and upload `zerolens-ai-studio-openai-1.0.7.zip`.
5. Wait for package checks. In **Metadata & Skills**, copy every blocking and nonblocking issue and resolve the blocking package findings in the source files before another upload.
6. In **MCPs**, connect or rescan `https://zerolens.in/api/mcp`. Copy every flagged tool name and finding. Fix server issues in the deployed service, then rescan.
7. Submit for human review once all blocking findings are resolved. Explain any finding submitted for manual review accurately and specifically.
8. If the portal rejects the next version, copy its actual issues into a text file and add them to this reference so each remediation is tracked.

OpenAI's submission documentation says package checks and MCP scans are separate; package changes require a new ZIP, while the deployed MCP is scanned directly. It recommends listing metadata, an onboarding skill, review cases, and including all files referenced by the manifest. Read [Upload and submit your plugin](https://developers.openai.com/plugins/deploy/submission) and [Plugin guidelines](https://developers.openai.com/plugins/guidelines).

## Next server work before calling consent “enforced”

1. Make `user_confirmed` required for `generate_image` and `generate_video`, with no true default.
2. In both server handlers, return an error before any balance check/deduction or job creation if explicit approval is absent.
3. Confirm the selected engine, options, quantity/duration, and current cost estimate are calculated from the same source as billing.
4. Confirm every public tool is authenticated and account-scoped; remove or repair unsafe legacy tools from any endpoint scanned for submission.
5. Deploy the server changes, inspect the live tool list and annotations, then run the OpenAI MCP scan again.

