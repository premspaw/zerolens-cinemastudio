# ZeroLens OpenAI Plugin Submission Guide

> Consolidated long-term reference: [docs/OPENAI_PLUGIN_REFERENCE.md](docs/OPENAI_PLUGIN_REFERENCE.md). It includes this guide, the source audit findings, and the full app-to-plugin capability map.

## Deliverables

- Replacement package: `zerolens-ai-studio-openai-1.0.6.zip`
- Editable package source: `plugins/zerolens-openai-ready/`
- Package audit and app capability map: `PLUGIN_SUBMISSION_AUDIT.md`

This ZIP is a carefully scoped Agent Plugins package based on the uploaded 1.0.0 archive and the local app/MCP source. It is not an approval guarantee. The OpenAI submission portal's actual blocking findings and live MCP scan are not available in the pasted guideline document, so portal-side issues cannot be confirmed from this workspace.

## What is inside

The package includes the root `plugin.json`, root `mcp.json`, icon and logo PNGs, an onboarding skill, and skills for image/video generation, finding assets/projects, drafting Instagram Reels scripts, and guiding users to ZeroEdits. Script writing is text-only help; the ZeroEdits skill gives app directions only. The current MCP cannot directly edit or export footage.

The listing now describes the narrower verified MCP scope: generate images/videos, check render status, search/fetch ZeroLens assets, inspect projects, and view account usage. It says generations may use existing account credits and does not promote checkout or upgrades.

## Whole app map: app feature vs plugin package

The local React app includes home/authentication, assets library, avatar studio, living avatar, director's cut, marketing/ad studios, carousel, UGC, motion control, admin, settings, pricing, brand voice, agent, cinematic studio, general studio, YourVoice, MCP connection, storyboard, templates, edits/mobile recording, remix/motion transfer, object swap, AI influencer modes, podcast, and canvas/node workflows.

The submitted plugin package only documents the MCP capabilities that the primary local MCP server registers:

| User goal | MCP tool(s) | In this package? |
|---|---|---|
| Create an image | `generate_image` | Yes |
| Create a video | `generate_video` | Yes |
| Check a render | `check_generation` | Yes |
| Search/fetch own saved assets or supported knowledge entries | `search`, `fetch` | Yes |
| List projects or inspect one project | `list_projects`, `get_project` | Yes |
| View connected account usage | `get_usage` | Yes |
| Draft an Instagram Reels script in conversation | No MCP tool required | Yes, text-only skill |
| Guide a user to ZeroEdits for editing | No MCP tool | Yes, instructions only |
| Edit uploaded footage, timeline cleanup, video export | No verified primary MCP tool | No claim in listing |
| Carousel/ad campaign/brand voice/UGC script workflows | Legacy OpenAPI definitions exist, but are not in primary MCP registration | Not claimed |
| Avatar, living avatar, podcast, storyboard, templates, motion transfer, object swap, influencer studio | App workspaces exist; no corresponding verified primary MCP tool | Not claimed |

`server/mcp/openapiSpec.js` includes legacy Cinema/UGC/Marketing operations beyond the primary MCP registration. Keep them out of the package's claimed capability set until the deployed endpoint's tool list, authentication, user scoping, and behavior have been reconciled.

## Important limitation before upload

The local generation handlers currently describe a `user_confirmed` field but default it to `true`, do not require it in the schema, and do not enforce it before credit consumption. The new skills tell the model to obtain approval, but package text cannot enforce server behavior. Have the server owner fix and deploy this behavior, then rescan the MCP endpoint before treating generation consent as enforced. Also inspect live scan findings for account isolation, OAuth, and errors. A ZIP upload alone cannot fix MCP server findings.

The existing privacy/support/terms URLs and publisher identity were retained from the 1.0.0 package. Verify those pages are public, accurate, current, and match the submission identity before uploading. Confirm the plugin's credit-consuming generation model is eligible with the OpenAI reviewer; the ZIP cannot establish policy eligibility by itself.

## Upload steps

1. Open the OpenAI Plugins submission portal and the ZeroLens plugin draft.
2. Keep the same verified developer identity and select the new file `zerolens-ai-studio-openai-1.0.6.zip`.
3. Wait for package checks to finish. Open **Metadata & Skills**, copy every finding, and compare the exact blocking findings with this package.
4. Open **MCPs**, connect/rescan `https://zerolens.in/api/mcp`, and copy tool findings. Fix server-side findings in the deployed server, then rescan.
5. Resolve every blocking package finding and upload another ZIP if package files change. An updated ZIP does not replace or fix a server scan.
6. Submit for human review only after blocking findings are resolved. Include an accurate explanation for any nonblocking item you want reviewed.

OpenAI's current submission guidance says package checks and MCP scans are separate: package changes require a new ZIP, while MCP tool changes are scanned from the connected server. It also recommends including an onboarding skill, positive and negative review cases, listing details, and the files referenced by the manifest. See [Upload and submit your plugin](https://developers.openai.com/plugins/deploy/submission) and [Plugin guidelines](https://developers.openai.com/plugins/guidelines).

## What to paste back for exact repair

Use the portal's **Copy issues** action for both sections, then paste the full text:

- Package checks: each blocking and other finding, including skill path or manifest field.
- MCP scan: each flagged tool name, finding, and reason.

The generic guidelines page is policy context; it does not contain the actual diagnostic findings for the uploaded 1.0.0 ZIP.

