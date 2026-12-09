# HappyWan Prime (`happywan-prime`) — Tein AI Contract & Shorts Reference

> Part of the platform-wide rate card — see [`PRICING_MASTER.md`](PRICING_MASTER.md) for every price in one file.

> **Provider:** Tein AI (`POST https://api.tein.ai/v1/generate`, poll `GET https://api.tein.ai/v1/jobs/{id}`)
> **Model ID:** `happywan-prime`
> **Surface:** all-in-one — text, first/last frame and reference media in one request
> **Duration:** 1–45s · **Resolution:** `480p` / `720p` / `1080p`
> **Aspect ratios:** `16:9`, `9:16`, `1:1`, `4:3`, `3:4` (`21:9` is *not* supported)
> **FX Basis:** `₹96 / USD` · **ZeroLens margin:** +40% over wholesale (`1 Short ≈ ₹1`)

---

## 1. Upstream request

```json
POST https://api.tein.ai/v1/generate
Authorization: Bearer $TEIN_API_KEY

{
  "model": "happywan-prime",
  "prompt": "A slow dolly shot through a neon market in the rain …",
  "mode": "multi_reference",
  "duration": 10,
  "resolution": "480p",
  "aspect_ratio": "16:9"
}
```

### Modes

| Mode | Inputs | Notes |
| :--- | :--- | :--- |
| `text_to_video` | `prompt`, `aspect_ratio` | prompt is required |
| `image_to_video` | + `first_frame_image` (and optional `last_frame_image`) | output follows the start frame |
| `multi_reference` | + `images` / `videos` / `audios` | Tein's reference mode name for this model too |

`reference_to_video` is **not** a `happywan-prime` mode — `server/routes/magi2Routes.js` accepts it as an
alias from stale clients and rewrites it to `multi_reference`.

`generate_audio` is not part of the documented HappyWan surface, so the route never sends it (Magic 2 still does).

### Response

```json
{
  "id": "gen_8f2a3c1b",
  "model": "happywan-prime",
  "data": [{ "url": "https://media.tein.ai/g/8f2a3c1b.mp4", "duration": 10 }],
  "usage": { "cost": 0.272 }
}
```

`server/queues/magi2Queue.js` accepts both shapes: a finished `data[0].url` on the POST itself (job is
finalized immediately) or a bare `id` that is then polled through `GET /v1/jobs/{id}`.

---

## 2. Wholesale vs charged rate

Reference sample: `10s @ 480p` bills `usage.cost = $0.272` ⇒ **$0.0272 / sec** ⇒ ₹2.61 / sec.

| Tier Key | Wholesale INR | × 1.40 Target | Charged Rate (Shorts) |
| :--- | :---: | :---: | :---: |
| `happywan_480p` | ₹2.61 / sec | ₹3.66 / sec | **3.7 Shorts / sec** |
| `happywan_720p` | ₹5.22 / sec *(2× the 480p pass)* | ₹7.31 / sec | **7.3 Shorts / sec** |
| `happywan_1080p` | *pending* | — | **12 Shorts / sec — PROVISIONAL** |

Synced in:
- [src/config/shortsConfig.js](../src/config/shortsConfig.js) (`SHORTS_COST.happywan_*` & `calculateEngineCredits`)
- [server/routes/magi2Routes.js](../server/routes/magi2Routes.js) (`HAPPYWAN_SHORTS_RATES` & `calculateHappyWanShortsCost`)

An unknown resolution bills at the **1080p** rate so a request can never undercharge.

### Open item

`happywan_1080p = 12 Shorts/sec` is a placeholder chosen to sit above 720p — it is not backed by a
Tein quote yet. The 720p tier is also derived (2× the verified 480p sample) rather than measured.
Replace both with real `usage.cost` samples before publishing pricing.

---

## 3. Input limits (route-enforced)

| Input | Cap |
| :--- | ---: |
| `images` | 50 |
| `videos` | 10 (2–45s each, 45s total) |
| `audios` | 10 (must be paired with ≥1 image or video) |

Reference clips are uploaded as public HTTPS URLs (`cinemaEngineGenerate.js`) — 50 inline base64
images would exceed request limits.

---

## 4. Topview fallback

**None.** `TOPVIEW_API_PLATFORM_KEY` only ever stands in for `magi-2`. A `happywan-prime` submit
that fails is refunded and reported, never re-routed (`magi2Queue.js` `hasTopviewFallback`,
`canFallbackToTopview`).
