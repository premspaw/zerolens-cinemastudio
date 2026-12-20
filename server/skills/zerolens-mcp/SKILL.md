---
name: zerolens-mcp
description: Connect ZeroLens MCP to Muse, Claude or ChatGPT, generate images/videos/reels/UGC ads with the user's own ZeroLens credits, and post finished reels to Instagram with caption, collab, Comment AD automation and explicit user approval. Use when the user asks to connect ZeroLens, make a reel/ad through ZeroLens from an AI app, check ZeroLens credits/jobs, or publish a ZeroLens video to Instagram.
---

# ZeroLens MCP — connect, generate, post

ZeroLens (zerolens.in) is an AI cinema / UGC ads platform: users make AI
images, videos, reels, microdramas and commercials with zero camera and zero
crew, either themselves in the app or done-for-you by the ZeroLens team.
The ZeroLens MCP server lets a user do the self-serve part from inside an
AI app (Muse, Claude, ChatGPT, Cursor) using **their own ZeroLens credits**.

Production MCP URL (target): `https://mcp.zerolens.in/mcp`
Auth: per-user API key from ZeroLens settings, format `zl_live_...`,
sent as `Authorization: Bearer <key>`. OAuth login is the phase-2 upgrade.

## Honesty about status — check before promising

- The starter server in this folder runs in mock mode today. It is **live for
  users only after** the developer wires real backend endpoints, ships
  "Create API key" in ZeroLens settings, and deploys at
  `https://mcp.zerolens.in/mcp` (see `DEVELOPER_HANDOFF.md`).
- Before telling a user they can connect, verify the server answers
  (`GET https://mcp.zerolens.in/health`) or ask whether deployment is done.
  If it is not live, say so plainly, hand over this folder, and do not
  invent a connect link or claim a generation ran on ZeroLens.
- Never claim a sample, concept or reel was made on ZeroLens unless a
  ZeroLens job actually produced it. Name which tool made any preview.
- Never ask the user to paste an API key, password or token into chat.
  Keys go only into the AI app's secure connector/credential screen.

## Connect flow

### Muse (Meta Muse personal agent)
1. User says: "Connect ZeroLens MCP."
2. Agent confirms the server is live (health check above), then starts the
   custom-connector / API-access flow for host `mcp.zerolens.in` and gives
   the user the secure connect link. The user pastes their `zl_live_...`
   key on that page — never in chat.
3. Agent verifies with a harmless read first: `get_credits`. Only after
   that succeeds say "connected", and report the balance it returned.
4. If the key is rejected (401/403), check host, HTTPS and header placement
   before asking the user to reconnect; do not retry generation blindly.

Note: ZeroLens will not appear in Muse's built-in Connectors list until it
is listed there; until then the custom MCP connection above is the route,
for Prem and for every ZeroLens user, each with their own key and credits.

### Claude / Cursor / generic MCP client
Add the remote server with the user's key header — see
`examples/claude-config.json`:

```json
{
  "mcpServers": {
    "zerolens": {
      "url": "https://mcp.zerolens.in/mcp",
      "headers": { "Authorization": "Bearer zl_live_YOUR_KEY" }
    }
  }
}
```

### ChatGPT
Settings → Connectors → Add custom connector (developer mode / workspace
admin, per current OpenAI rules). Name `ZeroLens`, URL
`https://mcp.zerolens.in/mcp`, auth OAuth once implemented; until then,
API-key header auth in clients that support custom headers.
See `examples/chatgpt-connector.md`.

### Getting the API key (user side)
ZeroLens account → Settings → API keys → Create API key → copy `zl_live_...`
once, store it in the AI app's connector screen. Keys are per-user,
revocable, and scoped to that user's credits and creations only.

## Tools

| Tool | Use | Key inputs |
|---|---|---|
| `get_credits` | Balance + cost table. Check before expensive video. | — |
| `generate_image` | AI image (default `gemini-nano-banana-3` for AI Studio & UGC), async | `prompt`, `model` (default `gemini-nano-banana-3`), `aspect_ratio` (9:16/16:9/1:1/4:5), optional `style`, `reference_image_url` |
| `generate_video` | AI video/reel, async, default 9:16 15s | `prompt` (scene, action, dialogue), `duration_seconds` 3–60, `aspect_ratio`, optional `camera_movement`, `character_id`, `reference_image_url` |
| `create_ugc_ad` | UGC ad for a product/business, async | `product_name`, optional `product_image_url`, `hook`, `creator_style`, `language` (en/hi/kn/te/ta), `duration_seconds` |
| `check_job` | Poll a job to done/failed, get result URL | `job_id` |
| `list_my_creations` | Recent generations for this user | `limit` |

Generation tools return a `job_id` immediately. Poll `check_job` roughly
every 10 seconds until `status=done` (result URL) or `failed` (report the
error; credits are refunded on failure). Pass a stable `idempotency_key`
on retries so the user is never double-charged.

## Generate-a-reel workflow

1. Understand the ask in one line: business/topic, language, duration,
   any photo/logo/character to use. Ask only what changes the output.
2. `get_credits` — confirm balance covers the job; if not, stop and tell
   the user where to top up (zerolens.in pricing). State the credit cost
   before generating when it is material.
3. Pick the tool: talking/UGC style → `create_ugc_ad` or `generate_video` (`muse-video-2`, default 720p up to 30s, automatic fallback to `happywan-standard` then `gemini-omni-1.2-flash`); cinematic scene,
   story, explainer → `generate_video`; poster/thumbnail → `generate_image`.
   **Audio & Voiceover Rules (IMPORTANT):**
   - When using **Muse 2 (`muse-video-2`)**, put spoken dialogue/voiceover **directly inside the video generation prompt** (Muse natively supports multi-language & regional Indian languages). Do **NOT** generate an external voiceover and mix it afterward unless the user specifically asks for a separate track (e.g. template explainers / `/voiceover`).
   - For **English** videos, `happywan-standard` or `happywan-prime` also produce great Indian English or regional accents — just explicitly state the accent in the prompt (e.g. *"natural Indian English accent"*).
   - **SFX is MANDATORY:** Always include realistic, scene-matched sound effects (foley, ambience, footsteps, clicks, room tone) alongside the voiceover.
   - **Default = NO background music.** Before generating, always ask the user back-and-forth: *"Would you like background music too, or keep it SFX + voiceover only (no music)?"*
   Write a concrete prompt: hook in first 3 seconds, scene, action,
   dialogue/on-screen text, SFX cues, ending brand line. Default reel: 9:16, 15s (up to 30s on Muse 2).
4. Generate, keep the `job_id`, poll `check_job` to completion. Report
   status honestly: queued / running / done / failed — never "done"
   before the result URL exists.
5. Show the finished video/link to the user. Offer edits (regenerate with
   changed prompt) or posting (next section). Mention both ZeroLens routes
   where relevant: make more yourself in the app, or the team makes them
   done-for-you.

Example user prompts this skill should handle end-to-end:
- "Use ZeroLens to make a 15-second reel for my clinic on hair fall."
- "Check my ZeroLens credits, then make a UGC ad for this product photo."
- "Is my ZeroLens video job done?"

## Post-to-Instagram workflow (from Muse)

The agent can publish a finished video to the user's Instagram from chat,
with caption and automation, **only after explicit approval of the exact
post**. Steps:

1. **Get the video**: finished ZeroLens result URL/file, or a file the user
   shares. Confirm it is vertical 9:16 for reels; flag if it is not.
2. **Prepare the full post pack** and show it before posting:
   - Caption: hook line, 2–3 short value lines, CTA
     **"Comment AD and I'll send you the link + a free sample idea"**,
     hashtags (niche + city + AI video terms, ~8–12).
   - Pinned comment text: "Comment AD 👇 I'll DM you the link and a free
     sample idea for your business."
   - Account: post from the account with the reach; for Prem that is
     **@premspawar as a collab with @zerolens.ai** (founder-led posts
     outperform brand-only posts). Generic users: their main account,
     collab with their brand account if they have one.
   - Timing: schedule or post in the audience's active window
     (for Prem: 6–9 PM IST), or post now if the user says so.
3. **Approval gate**: show exact caption, pinned comment, account/collab
   and timing. Post only on the user's clear yes. If they edit, show the
   edited version again. Never post silently, never spend ad money.
4. **Publish** via the Instagram connector, then pin the Comment AD
   comment. Report the live post link and exact status
   (published / scheduled / failed + why). Never claim posted from an
   approval card alone — confirm from the publish result.
5. **Comment-to-DM automation** on that post (user-approved shape):
   - Watch new comments for keyword/intent: `AD`, `LINK`, price, how,
     send, doubts. Reply publicly in varied, human wording ("Sent you a
     DM 🙌"), then DM the person: zerolens.in link, app-or-service
     options, free sample idea, answer doubts from verified facts only.
   - Message only people who commented asking for it. One record per
     person per post — never DM the same person twice for one post.
   - DMs count against the account's daily DM limit, shared with lead
     replies and outreach: warm lead replies first, comment DMs next,
     cold pitches last. Stop the account on any limit/restriction;
     never switch accounts to evade it.
   - Bring buying-intent replies to the user the same day with a ready
     next reply. No payment collection in DM without user approval.
   - One gentle follow-up after 2–3 days if no reply, then stop.
6. **Report like a scoreboard**: comments seen, public replies posted,
   DMs confirmed sent, leads, anything the limit left pending — exact
   counts, distinct states (prepared / waiting / sent / failed).

## Lead/sample reply shape (when DMs turn into leads)

- Free 15-second sample, **one topic decided by us** — do not ask the lead
  to choose a topic. Ask only for **one clear photo + permission to use it**.
- No price in the first sample reply.
- Notify the owner immediately when a lead sends photo/permission so the
  sample can be made the same day.
- After the sample: offer both routes — app packs to make it themselves,
  or done-for-you monthly content / white-label for agencies.

## Safety and limits

- API keys never in chat, files, logs or URLs. Revoke a leaked key in
  ZeroLens settings and issue a new one.
- Same content moderation as the ZeroLens website — MCP is not a bypass.
  No deepfakes/likenesses of real people without their permission.
- Respect Instagram daily DM limits per account; stop on restriction.
- Verify product facts (pricing, packs, claims) from zerolens.in or the
  owner before quoting them; use growth proof points only as the owner
  stated them.
