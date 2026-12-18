# ZeroLens AI Studio — Claude MCP & Production Deployment Guide

Complete reference for ZeroLens's **Remote MCP Server** (`https://zerolens.in/api/mcp` & `https://zerolens.in/mcp`), covering OAuth 2.1 for Claude/ChatGPT, all 15 MCP tools, dynamic Skills & Templates discovery, `rea-video` reverse-engineering, Docker/Cloud Run setup, and how to extend it in the future.

---

## 1. Architecture Overview

```
Claude.ai / Claude Desktop / ChatGPT
        │  OAuth 2.1 + PKCE (S256) + Dynamic Client Registration
        ▼
https://zerolens.in/api/mcp  (Streamable HTTP + SSE)
        │
        ├── server/routes/mcpRoutes.js        (CORS for claude.ai, claude.com, chatgpt.com, openai.com)
        ├── server/mcp/auth/oauthHandler.js   (OAuth 2.1, DCR, Claude/ChatGPT consent UI, Redis persistence)
        ├── server/mcp/server.js              (MCP Server + Director instructions + Tools/Prompts/Resources)
        ├── server/mcp/directorGuides.js      (Automatic Director playbook, 3 guides, 6 production prompts)
        └── server/mcp/tools/
              ├── imageTools.js               (generate_image)
              ├── videoTools.js               (generate_video: Maya, HappyWan, Magi 2, Omni Flash, Seedance)
              ├── productionTools.js          (render_motion_video, stitch_movie_clips, decompose_video)
              ├── voiceTools.js               (generate_voiceover, generate_sfx, transcribe_audio)
              ├── skillTools.js               (list_creative_skills, load_creative_skill, list_templates)
              ├── statusTools.js              (check_generation)
              ├── projectTools.js             (list_projects, get_project)
              ├── usageTools.js               (get_usage)
              └── searchTools.js              (search, fetch)
```

### Discovery Endpoints (RFC 8414 & RFC 9728)
- `GET https://zerolens.in/api/mcp` — MCP health/status
- `GET https://zerolens.in/.well-known/oauth-protected-resource/api/mcp` (and `/mcp`)
- `GET https://zerolens.in/.well-known/oauth-authorization-server` (and `/api/mcp`, `/mcp`)
- `GET https://zerolens.in/.well-known/mcp/server-card.json`
- `POST https://zerolens.in/api/mcp/auth/register` — Dynamic Client Registration (allows `claude.ai`, `claude.com`, `chatgpt.com`, `openai.com`, plus any URI in `MCP_REDIRECT_URIS`)
- `GET/POST https://zerolens.in/api/mcp/auth/authorize` — OAuth consent screen (`ZeroLens ⇄ Claude` with `/public/claude-logo.png`, or `ZeroLens ⇄ ChatGPT` with `/public/chatgpt-logo.png`)
- `POST https://zerolens.in/api/mcp/auth/token` — Authorization code + PKCE `S256` exchange and `refresh_token` rotation (mirrored to shared Redis via `server/lib/redisConfig.js`)

---

## 2. Complete MCP Toolset (15 Tools)

| Tool | Purpose | Shorts Credits |
|---|---|---|
| `list_creative_skills` | Browse 40+ studio creative skills (`server/skills/` + `.agents/skills/`) | Free (`0⚡`) |
| `load_creative_skill` | Load full `SKILL.md` playbook on demand | Free (`0⚡`) |
| `list_templates` | Browse all Edit Page templates (incl. 12 `explainer-video` styles) or inspect one by `template_id` | Free (`0⚡`) |
| `decompose_video` | Run `JuneYaooo/rea-video` on a video URL → `VIDEO.md` blueprint + character/object/location swap contract | Free (`0⚡`) |
| `transcribe_audio` | Word-level timestamps (`start`/`end` sec) from any audio/video URL | Free (`0⚡`) |
| `generate_image` | Keyframes, character sheets, product shots, carousels (`nano-banana-2-lite` `0.5⚡` → `nano-banana-pro` `3⚡`) | `0.5–3⚡` |
| `generate_video` | AI video generation across all ZeroLens tiers (see Section 3) | Per-second |
| `generate_voiceover` | Google Gemini TTS (Kannada `kn-IN`, Hindi, Tamil, Telugu, Malayalam, Marathi, Bengali, Gujarati, English & 20+ languages) or ElevenLabs | `1⚡` (Google) / `2⚡` (ElevenLabs) |
| `generate_sfx` | ElevenLabs realistic sound effects / foley | `1⚡` |
| `render_motion_video` | Server-side HyperFrames HTML → MP4 animation (+ optional `audio_url` mux) | `10⚡` flat |
| `stitch_movie_clips` | FFmpeg normalize + stitch 2–12 video clips (+ optional `audio_url` replace/mix) into 1 MP4 | `5⚡` flat |
| `check_generation` | Poll async video/motion/stitch job status & get final MP4 URL | Free (`0⚡`) |
| `list_projects` / `get_project` | Inspect user's ZeroLens projects & uploaded/generated assets | Free (`0⚡`) |
| `get_usage` | Check Shorts balance, plan tier, and transactions | Free (`0⚡`) |
| `search` / `fetch` | Deep Research search & fetch over user resources | Free (`0⚡`) |

*All paid tools automatically refund deducted Shorts credits if an upstream render or API call fails.*

---

## 3. Video Engine Tier Ladder (`generate_video`)

| Tier | Engine ID | Resolutions | Rate | Best For |
|---|---|---|---|---|
| **Low-Cost / Everyday** | `maya` | `720p`, `1080p`, `1440p`/`2K`, `4K` | `720p`: `1⚡/s`, `1080p`: `2⚡/s`, `2K`: `3⚡/s` | Cheapest Full HD `1080p`, drafts, everyday scenes |
| **Cinematic Look (Budget)** | `happywan-standard` | `480p`, `720p`, `1080p` | Server-quoted (`happyWanPricing.js`) | Cinematic visuals & smooth camera moves |
| **Cinematic Look (Flagship)** | `happywan-prime` | `480p`, `720p`, `1080p` | Server-quoted (`happyWanPricing.js`) | Flagship cinema quality, up to 45s |
| **Cinematic Drama** | `magi-2` | `720p`, `1080p` | `720p`: `6.5⚡/s`, `1080p`: `18⚡/s` | Dramatic acting, storytelling, dialogue scenes |
| **Gemini Omni Flash 1.2** | `omni-flash-1.2` (alias `omni-flash-1.1`) | 360p, 720p, 1080p, 4K | 1.35, 4, 6.5, 13.5 coins/s respectively, rounded up per clip | 3–15s, 16:9 or 9:16, first and last frames, optional audio at the same rate |
| **ByteDance** | `seedance-fast`, `seedance-2.5` | `480p`, `720p` | `5–10⚡/s` | ByteDance motion |

---

## 4. Built-in MCP Prompts & Resources

### Prompts (Slash-Command Workflows in Claude)
- `make_movie` — Multi-scene short film (treatment → keyframes → video clips → `stitch_movie_clips`)
- `create_motion_animation` — HyperFrames motion graphic rendered directly to MP4
- `make_product_ad` — 5-beat commercial ad + packshot + stitch
- `make_ugc_reel` — 9:16 vertical UGC reel + stitch
- `edit_video_director` — Assemble & edit user/project clips + audio
- `remake_from_rea_video` — Reverse-engineer & remake any video from `rea-video` `VIDEO.md` with entity swaps
- Plus: `create_video`, `create_image`, `create_carousel`, `create_product_shot`

### Resources
- `zerolens://guides/director-playbook`
- `zerolens://guides/hyperframes-contract`
- `zerolens://guides/models-and-credits`
- `zerolens://skills/<skill_id>` (any discovered creative skill)
- `ui://zerolens/image-result.html`, `ui://zerolens/video-result.html`

---

## 5. How to Add New Skills or Templates in the Future

### Adding a New Creative Skill (Zero Code Changes)
1. Create a folder in either `server/skills/<my-skill-id>/SKILL.md` or `.agents/skills/<my-skill-id>/SKILL.md` with YAML frontmatter:
   ```markdown
   ---
   name: my-skill-id
   description: Short description of what this skill directs and when Claude should pick it.
   ---
   # Full skill instructions...
   ```
2. Deploy to Cloud Run (`Dockerfile` already copies `server/`, `.agents/`, and `.agent/`).
3. `list_creative_skills` and `load_creative_skill` pick it up automatically!

### Adding a New Edit Page Template (Zero MCP Code Changes)
1. Register the template via `registerTemplateManifest({ id, label, category, tagline, theme, skill, direction, samplePrompt })` in `server/routes/edits/templates/templateManifests.js` (or `explainerVideoManifests.js`).
2. `list_templates` exposes it to Claude automatically!

---

## 6. Dockerfile & Cloud Run Environment

### Included in `Dockerfile`
- **Node 22** + production deps (`hyperframes`, `@modelcontextprotocol/sdk`, `ffmpeg-static`)
- **Playwright Chromium** + system fonts (for HyperFrames / exact-preview MP4 rendering)
- **Python 3** + `ffmpeg` + `git` + `faster-whisper` + `pillow` + **`rea-video`** (`pip3 install "rea-video @ git+https://github.com/JuneYaooo/rea-video"`)
- **Copied assets:** `server/` (including `server/skills/`), `.agents/`, `.agent/`, `public/` (including `claude-logo.png`, `chatgpt-logo.png`, `zerolens-logo.png`), `src/config/`

### Required Production Environment Variables
- `PUBLIC_APP_URL=https://zerolens.in`
- `ZEROLENS_MCP_SECRET` (≥32 random bytes — signs OAuth JWTs & DCR client IDs)
- `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` (or `REDIS_URL`) — persists OAuth refresh tokens across Cloud Run restarts & instances
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- Provider keys: `VIVIX_API_KEY` (Maya), `TEIN_API_KEY` (HappyWan / Magi 2), `KIE_API_KEY` (Seedance), `ELEVENLABS_API_KEY` (ElevenLabs TTS & SFX), Google Vertex / `GOOGLE_API_KEY` (Google TTS & Nano Banana)

---

## 7. Verification & Rollout Checklist

### Before Pushing (Local)
```powershell
npm test
```
Expect **23/23 tests passing** in `server/mcp/tests/mcpServer.test.js`.

### After Deploying to Cloud Run (Live Check)
```powershell
Invoke-RestMethod https://zerolens.in/api/mcp
Invoke-RestMethod https://zerolens.in/.well-known/oauth-protected-resource/mcp
Invoke-RestMethod -Method Post -Uri https://zerolens.in/api/mcp/auth/register `
  -ContentType "application/json" `
  -Body '{"client_name":"Claude","redirect_uris":["https://claude.ai/api/mcp/auth_callback"]}'
```

### Connecting Users on Claude
- **Immediate (Custom Connector):** **Claude.ai / Claude Desktop → Settings → Connectors → Add custom connector** → `https://zerolens.in/api/mcp` → **Connect** → sign in on the **ZeroLens ⇄ Claude** screen.
- **Public 1-Click Directory:** Submit `https://zerolens.in/api/mcp` to Anthropic's **Connectors Directory** with your privacy policy URL, support contact, and a test ZeroLens account.
