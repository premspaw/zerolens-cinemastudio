# ZeroLens — Master Pricing Reference (all prices in one file)

> **Purpose:** one consolidated index of every price the platform charges, each row traced to the
> file that actually computes it. If code and this document disagree, **the code wins** — fix this doc.
>
> **Currency:** 1 Short (⚡) = ₹1. All customer prices below are in Shorts unless marked ₹ / $.
> **FX basis:** **₹96 / US$1** — `VOICE_USD_TO_SHORTS` (`src/config/shortsConfig.js`) and
> `usd_to_inr` (`server/config/pricing.json`).
> **Billing model:** one-time credit packs, no auto-renew (see §1).
> **Last verified against code:** the tables were read out of the files linked in each section, not copied
> from older docs. Several older docs in `docs/` still quote ₹95/USD and a flat 30%/15% markup — those are
> **outdated**, see §14.

## Source of truth map

| What | File | Key export |
| :--- | :--- | :--- |
| Flat credit constants + per-second calculators | [`src/config/shortsConfig.js`](../src/config/shortsConfig.js) | `SHORTS_COST`, `calculateEngineCredits`, `getOmniFlashRatePerSec`, `calculateVoiceShorts` |
| MAYA / Vivix (W1.2 Auto) | [`src/config/vivixVideo.js`](../src/config/vivixVideo.js) | `VIVIX_VIDEO_QUALITIES`, `filmCredits`, `vivixReferenceCredits` |
| Magic 2 (Tein) server-side charge | [`server/routes/magi2Routes.js`](../server/routes/magi2Routes.js) | `MAGI2_SHORTS_RATES`, `calculateMagi2ShortsCost` |
| HappyWan Prime (Tein) server-side charge | [`server/routes/magi2Routes.js`](../server/routes/magi2Routes.js) | `HAPPYWAN_SHORTS_RATES`, `calculateHappyWanShortsCost` |
| Motion Transfer / Motion Control engines | [`server/config/motionTransferModels.js`](../server/config/motionTransferModels.js) | `MOTION_TRANSFER_ENGINES`, `MOTION_TRANSFER_PREP_FEE`, `estimateMotionTransferShorts` |
| LLM token catalogue (USD/1M tok) | [`server/config/pricing.json`](../server/config/pricing.json) | `models.*` |
| ZeroEdits (Z-Animator / Z-Editor) | [`src/features/ZeroEdits/lib/pricing.ts`](../src/features/ZeroEdits/lib/pricing.ts), [`PRICING.md`](../src/features/ZeroEdits/PRICING.md) | `calcReelShorts`, `calcAutoEditUpfrontShorts` |
| Credit packs shown in Settings | [`src/components/settings/settingsConstants.js`](../src/components/settings/settingsConstants.js) | `CREDIT_PACKS` |
| Credit packs shown on the landing page | [`src/components/pages/PricingPage.jsx`](../src/components/pages/PricingPage.jsx) | pack cards + `$` equivalents |

---

## 1. Credit packs (customer-facing)

| Pack | Price | List price | Credits | Bonus | Validity | Concurrent jobs |
| :--- | ---: | ---: | ---: | ---: | :--- | ---: |
| **Starter Fuel** | ₹299 (`$4`) | ₹399 | 300 ⚡ | — | 3 months | 1 |
| **Creator Pro** | ₹999 (`$11`) | ₹1,499 | 1,000 ⚡ | — | 6 months | 2 |
| **Studio Master** | ₹2,499 (`$27`) | ₹3,499 | 2,600 ⚡ | +100 | 1 year | 3 |
| **Director** | ₹4,999 (`$55`) | ₹6,999 | 5,500 ⚡ | +500 | 1 year | 4 |
| **Agency Max** | ₹9,999 (`$109`) | ₹14,999 | 11,500 ⚡ | +1,500 | 1 year | 8 VIP |

- Effective rate: **₹0.87–₹1.00 per Short** (best at Agency Max ≈ ₹0.8695/⚡), i.e. the pack price is
  priced close to `1 ⚡ ≈ ₹1` with volume discounts.
- Tier gates (Motion Control ₹999+, Motion Transfer / Remix ₹2,499+, Voice Clone / 4K Cinema / MCP
  ₹4,999+) are in `PricingPage.jsx` and `src/config/planTiers.js` (`FEATURE_MIN_TIER`).

---

## 2. Image generation (flat, per image)

From `SHORTS_COST` and the `imgMap` inside `calculateEngineCredits`:

| Engine / model id | Shorts per image |
| :--- | ---: |
| `nano-banana` (NB Lite / 2 Lite) | **1** |
| `nano-banana-2`, `nano-banana-2.1` | **2** |
| `nano-banana-pro` (Gemini 3 Pro Image) | **3** |
| `gpt-image`, `gpt-image-standard` | **2** |
| `gpt-image-hd` | **4** |
| `sunburst` (Flare/Sunburst 2.6) | **2** |
| `flare` | **2** |
| Image upscale to 4K | **2** (`image_upscale_4k`) |
| Multi-shot image grid | **2** (`image_grid_multishot`) |

Marketing-tier prices quoted on `PricingPage`/`docs/zerolens_prices.md` (NB2 1K/2K/4K = 2/4/6 ⚡,
NB Pro 1K/2K/4K = 5/10/15 ⚡) are **not** what `calculateEngineCredits` charges — the code charges the
flat values above. See §14.

---

## 3. Gemini Omni 1.2 Flash (per second)

`getOmniFlashRatePerSec()` — the single rate used by Omni video, Omni keyframe transitions, video
extension, Motion Control "Easy" and non-Seedance Remix:

| Resolution | Shorts / sec | Wholesale+margin note in code |
| :--- | ---: | :--- |
| 360p / 320p | **2.7** | ₹2.22/s × 1.20 |
| 720p (default) | **8** | ₹6.67/s × 1.20 |
| 1080p | **13** | ₹10.01/s × 1.30 |
| 4K | **27** | ₹20.02/s × 1.30 |

Anything not in that list (e.g. `480p`) falls through to the **720p = 8 ⚡/s** default.

---

## 4. Veo 3.1 (per second of output)

`calculateEngineCredits` → `panelTab === 'veo'` branch.

| Engine | Res | With audio | Silent |
| :--- | :--- | ---: | ---: |
| **Veo 3.1** (standard / full) | 720p, 1080p | **27** | 15 |
| | 4K | **40** | 27 |
| **Veo 3.1 Fast** | 720p | **6** | 5 |
| | 1080p | **8** | 6 |
| | 4K | **19** | 15 |
| **Veo 3.1 Lite** | 720p | **3** | 2 |
| | 1080p, 4K | **5** | 3 |

Flat legacy constants also exist: `veo_fast` 10, `veo_full` 40, `kling` 7.

---

## 5. Seedance family (per second, reference-video aware)

Formula (all Seedance tiers):

```
effectiveSeconds = duration
                 + totalInputVideoSeconds            (any attached reference video)
                 + max(0, imageRefCount − 3)         (1 extra second per image beyond 3)
charge           = ceil(ratePerSecond × effectiveSeconds)
```

| Engine | Ref video? | 480p | 720p | 1080p | 4K |
| :--- | :--- | ---: | ---: | ---: | ---: |
| **Seedance 2.5** | no | **9** | **20** | **48** | — |
| | yes | **6** | **12** | **29** | — |
| **Seedance 2.0 Fast** | no | **6** | **12** | — | — |
| | yes | **3.5** | **7** | — | — |
| **Seedance 2.0 Mini** | no | **2.2** | **4.8** | — | — |
| | yes | **1.4** | **2.9** | — | — |
| **Seedance 2.0 Pro / Seedace** | no | **11** | **24** | **59** | **120** |
| | yes | **6.7** | **14.5** | **36** | **72** |

Transition tab (Seedance-based, per second): mini → 480p **2.1**, else **4.6**; non-mini → 480p **7**,
720p **14**, 1080p **70**.

---

## 6. Flash Pro — Wan 3.0 Prime (Higgsfield, per second)

| Resolution | Shorts / sec |
| :--- | ---: |
| 480p | **5.8** |
| 720p (and default) | **11.5** |
| 1080p / 4K | **23** |

---

## 7. Magic 2 — `magi-2` (Tein AI Starter Tier, +40% margin)

Wholesale is per **frame at 24 fps**; images, audio and SFX add ₹0.

| Tier key | Wholesale | ×1.40 | Charged |
| :--- | ---: | ---: | ---: |
| `magi2_720p` | ₹4.61/s (`$0.048`) | ₹6.45 | **6.5 ⚡/s** |
| `magi2_720p_video` | ₹2.79/billed s (`$0.02904`) | ₹3.90 | **4 ⚡/billed s** |
| `magi2_1080p` | ₹12.60/s (`$0.13128`) | ₹17.64 | **18 ⚡/s** |
| `magi2_1080p_video` | ₹25.21/s (`$0.26256`) | ₹35.29 | **36 ⚡/s** |

720p with a reference video is billed on
`billedSec = max(outputSec + refVideoSec, outputSec × 5/3)`; 1080p with a reference video is **flat 2×**
the 1080p rate and ignores the reference length.

**Clip totals (output only, no reference video)**

| Duration | 720p | 1080p |
| ---: | ---: | ---: |
| 4s | 26 ⚡ | 72 ⚡ |
| 5s | 33 ⚡ | 90 ⚡ |
| 8s | 52 ⚡ | 144 ⚡ |
| 10s | 65 ⚡ | 180 ⚡ |
| 15s | 98 ⚡ | 270 ⚡ |
| 20s | — (720p max 15s) | 360 ⚡ |
| 30s | — | 540 ⚡ |

Full derivation, input caps and the verified live `usage.cost` sample: [`MAGIC2_TEIN_PRICING.md`](MAGIC2_TEIN_PRICING.md).

---

## 8. HappyWan Prime — `happywan-prime` (Tein AI, +40% margin)

Flat per generated second, **1–45s**, at 480p / 720p / 1080p:

| Tier key | Wholesale | Charged |
| :--- | ---: | ---: |
| `happywan_480p` | ₹2.61/s (from the verified `$0.272 / 10s` sample) | **3.7 ⚡/s** |
| `happywan_720p` | ₹5.22/s *(derived = 2× the 480p pass)* | **7.3 ⚡/s** |
| `happywan_1080p` | **not quoted by the provider** | **12 ⚡/s — PROVISIONAL** |

Unknown resolutions bill at the **1080p** rate so a request can never undercharge.
Charge = `ceil(duration × rate)`.

**Clip totals**

| Duration | 480p | 720p | 1080p (prov.) |
| ---: | ---: | ---: | ---: |
| 5s | 19 ⚡ | 37 ⚡ | 60 ⚡ |
| 10s | 37 ⚡ | 73 ⚡ | 120 ⚡ |
| 30s | 111 ⚡ | 219 ⚡ | 360 ⚡ |
| 45s | 167 ⚡ | 329 ⚡ | 540 ⚡ |

No Topview fallback for HappyWan (Magic 2 keeps it). Contract details: [`HAPPYWAN_PRIME_TEIN.md`](HAPPYWAN_PRIME_TEIN.md).

---

## 9. MAYA — Vivix W1.2 Auto (`vivix-w1.2-auto`)

`VIVIX_VIDEO_QUALITIES` defines **100 / 200 / 300 Shorts per 15 seconds**; 5s and 10s are prorated
and rounded **up** to a whole Short.

| Resolution | 2 ⚡/s label | 5s | 10s | 15s |
| :--- | ---: | ---: | ---: | ---: |
| 720p HD | 2 (→ 6.67/s effective) | **34 ⚡** | **67 ⚡** | **100 ⚡** |
| 1080p Full HD | 4 (→ 13.33/s) | **67 ⚡** | **134 ⚡** | **200 ⚡** |
| 1440p (2K) | 6 (→ 20/s) | **100 ⚡** | **200 ⚡** | **300 ⚡** |

`filmCredits(res, dur, imageCount, motionSeconds, audioSeconds)`
= `ceil(per15 × dur / 15)` + `max(0, imageCount − 4)` + reference fees.

**Reference fees**

| Input | Charge |
| :--- | :--- |
| Reference images | First **4 included**; each extra image **+1 ⚡** |
| Reference video | **20 / 30 / 40 ⚡ per reference second** at 720p / 1080p / 1440p (rounded up) |
| Reference audio | **1 ⚡ per started 5 seconds** of combined audio |

Limits: 8 images, 4 videos, 4 audios, 15s per clip, 20s totals per media type.
Vendor cost / margin analysis: [`FILM_VIVIX_PRICING.md`](FILM_VIVIX_PRICING.md).

> ℹ️ `vivixReferenceCredits()` (used by the non-Cinema Vivix routes and Real Estate Studio) charges
> **5 ⚡ per image beyond 4**, not 1 ⚡. The two image-reference fees are **intentional and frozen**
> (product decision, §14 item 3) — Cinema keeps 1 ⚡, the Vivix/Real-Estate routes keep 5 ⚡.

> 🔒 **MAYA pricing is frozen.** Do not re-price MAYA. Everything in this section is the live,
> unchanged rate card. The dynamic duration-based pricing engine built for this release is
> **HappyWan Standard / Prime only** (`server/config/happyWanPricing.js`, §8) and must never be
> wired into the MAYA/Vivix path (`src/config/vivixVideo.js`).

---

## 10. Motion Control (Cinema)

| Sub-engine | Rate |
| :--- | :--- |
| **Kling Motion** (std) | **14 ⚡ × clamped reference-video seconds** (3–30s) |
| **Kling Motion** (1080p / pro mode) | **18 ⚡/s** |
| **Motion Easy** (Omni Flash) | 10s fixed → `ceil(rate × 10)` = **80 ⚡** (720p) / **130 ⚡** (1080p) |
| **Video extension** (Omni Flash) | `ceil(rate × extensionSeconds)` (default 4s) |
| **Transition** (Omni keyframe) | `ceil(rate × duration)` |
| **Non-Seedance Remix** (Omni Flash) | `ceil(rate × clamp(refDur, 4, 10))` |

Flat legacy constants: `kling_motion_std` 7, `kling_motion_pro` 9.

---

## 11. Motion Transfer Studio

`estimateMotionTransferShorts()` = `ceil(clampedDuration × perSecond + 28)`

**Flat prep fee: 28 ⚡** (`MOTION_TRANSFER_PREP_FEE` — Video Vision + Forensics + 2× Nano Banana 2.1
+ Prompt Compiler, charged once per job and **waived on regeneration**).

| Engine (UI label) | Max | Resolutions honoured | 30s job total |
| :--- | ---: | :--- | ---: |
| `magi_2` — **Good Quality** | 30s | 1080p only → **32.4 ⚡/s** | **1,000 ⚡** |
| `seedance_pro` — **Best** | 30s | 480p **11.73 ⚡/s** · 720p **27.57 ⚡/s** · 1080p **68.73 ⚡/s** | **380 / 855 / 2,090 ⚡** |
| `gemini_omni` — **Budget** | 15s | 720p → **15 ⚡/s** | 15s = 253 ⚡ |
| `vivix_film` — **MAYA** | 15s | 720p **8 ⚡/s** · 1080p **16 ⚡/s** · 1440p `ceil((25 + 32×dur) × 1.2)` | — |
| `seedance_lite` — Fast | retired | 480p 8 · 720p 16 | — |

The MAYA row here (+20% margin, 40/80/120 for 5/10/15s) is a **deliberate** Motion-Transfer-only rate
card, not the Cinema one — **left exactly as-is** (frozen, §14 item 2).

---

## 12. Remix Studio, Object Swap, AI Influencer, Ads Studio

| Product | 480p | 720p | 1080p | Notes |
| :--- | ---: | ---: | ---: | :--- |
| **Genjutsu Motion Remix** (`remix_motion_transfer_*`) | **32 ⚡/s** | **57 ⚡/s** | **82 ⚡/s** | × clamped video duration 1–30s, +5% margin |
| **Genjutsu Object Swap** (`object_swap_*`) | **32 ⚡/s** | **57 ⚡/s** | **82 ⚡/s** | same |
| **AI Influencer** (`ai_influencer`) | — | — | — | **flat 6 ⚡** per generation |
| **Ads Studio** — Higgsfield | — | — | — | **3 ⚡** |
| Ads Studio — Sunburst | — | — | — | **2.5 ⚡** |
| Ads Studio — Flare | — | — | — | **1.5 ⚡** |
| Ads Studio — Nano Banana | — | — | — | **1 ⚡** |

---

## 13. Voice Studio, UGC, utilities, ZeroEdits

### 13.1 Your Voice Studio — `calculateVoiceShorts()`

Margin **×1.05**, FX **₹96**. Every result is floored at 0.5 ⚡ and rounded up to 0.1.

| Mode | Formula | Typical |
| :--- | :--- | ---: |
| Voice clone | flat | **5 ⚡** |
| SFX | `max(0.5, ceil10(usd × 1.05 × 96))`, `usd = dur × $0.008` or `$0.04` auto | **≈4.1 ⚡** auto (`voice_elevenlabs_sfx_auto` = 4 is the flat fallback) |
| Voice changer / Isolator | `$0.20/min` on estimated duration (file bytes ÷ 16 kB/s, clamped 5–300s) | floor **1.5 ⚡**; a 15s file ≈ **5.1 ⚡** |
| ElevenLabs TTS | `$0.10 / 1k chars` (flash/turbo) or `$0.20 / 1k chars` | min 0.5 ⚡ |
| Gemini TTS | input `$1.00/1M` (flash `$0.50`, pro `$5.00`), output `$20/1M` (flash `$3`, pro `$80`) | min 0.5 ⚡ |

### 13.2 UGC, product, storyboard, misc

| Item | Key | Shorts |
| :--- | :--- | ---: |
| UGC product scan | `ugc_product_scan` | 0.5 |
| UGC script | `ugc_script_gen` | 1 |
| UGC scene | `ugc_video_scene` | 5 |
| UGC full video | `ugc_full_video` | 10 |
| Product single | `product_single` | 3 |
| Product pack of 5 | `product_pack_5` | 6 |
| Product 360° | `product_360` | 4 |
| Storyboard | `storyboard_gen` | 5 |
| Identity kit | `identity_kit` | 7 |
| Movie matrix | `movie_matrix` | 5 |
| Prompt refine | `refine_prompt` | 1 |
| Video upscale | `video_upscale_per_second` | 5 ⚡ per second |
| Director reference clone | `director_reference_clone` | 2 |
| Director beat eval | `director_beat_eval` | 0.5 |
| Script brain | `script_brain_gen` | 1 |
| Transcribe | `script_transcribe` | 1 |
| Fallback (unmatched engine) | `calculateEngineCredits` tail | `round(dur × 2.5 × (audio ? 1.5 : 1))` |

### 13.3 ZeroEdits (Z-Animator / Z-Editor)

Margin **×1.70** over wholesale AI + ASR + GPU/R2; FX ₹96. Charged up-front from an estimate and then
**settled against real tokens** via `zeroedits_token_settle`.

| Key | Shorts |
| :--- | ---: |
| `zeroedits_script_gen` | 2.4 (min hold `MIN_REEL_SHORTS` = 2) |
| `zeroedits_story_render` | 6 |
| `zeroedits_scene_regen` | 1.2 |
| `zeroedits_spark_code` | 3.6 |
| `zeroedits_token_settle` | dynamic delta (±) |

Up-front estimate = `max(durationFloor, ceil(usd × 96 × 1.2))` where duration floor is
`max(2, ceil(seconds/15) × 2)` for reels and `max(2, ceil(seconds/20) × 2)` for auto-edit; style
reference adds **+1 ⚡ (image)** or **+2 ⚡ (video)**. Model token rates: [`PRICING.md`](../src/features/ZeroEdits/PRICING.md).

---

## 14. Known inconsistencies & open items (read before publishing prices)

1. **HappyWan 1080p = 12 ⚡/s is provisional**; 720p = 7.3 ⚡/s is derived (2× the verified 480p pass).
   Only 480p is backed by a real `usage.cost` sample. Needs provider quotes.
2. **Three MAYA rate cards coexist — ✅ DECIDED: leave all three unchanged.**
   Product decision: MAYA pricing is **frozen at the current rates**. The duration-based pricing
   engine shipped in this release covers **HappyWan Standard/Prime only**; MAYA is explicitly out
   of scope and must not be re-priced or refactored into that engine.
   - Cinema `filmCredits`: 100 / 200 / 300 per 15s (≈ 6.67 / 13.33 / 20 ⚡/s)
   - Non-cinema Vivix routes: `creditsPerSecond` 2 / 4 / 6 ⚡/s
   - Motion Transfer `vivix_film`: 8 / 16 ⚡/s, 1440p `ceil((25 + 32×d) × 1.2)`
   Each surface keeps its own card. **Do not "align" these without an explicit new product decision.**
3. **Two image-reference fees for MAYA — ✅ DECIDED: leave both unchanged.**
   `filmCredits` charges **1 ⚡** per image beyond 4 (Cinema); `vivixReferenceCredits` charges
   **5 ⚡** (Real Estate / Vivix routes). Both are final. Frozen with item 2.
4. **Image prices in marketing docs are not the code prices** — `docs/zerolens_prices.md` lists
   resolution-tiered NB2/NB Pro prices (2/4/6 and 5/10/15 ⚡); `calculateEngineCredits` charges a flat
   1–4 ⚡. Pick one and align.
5. **Outdated FX/margin in older docs** — `docs/zerolens_prices.md` uses ₹95/USD + 30% markup;
   `docs/pricing_details.md` uses ₹95 + 15% and quotes per-second rates that no longer exist in code.
   Current basis everywhere in code is **₹96/USD** with per-engine margins (15% Seedance 2.5, 20%
   Flash Pro/Seedance Mini & Seedace, 40% Tein, 70% ZeroEdits, 5% voice/Genjutsu, 20% MAYA motion).
6. **`SHORTS_RATE_GUIDE`** (`src/components/settings/settingsConstants.js`) still advertises
   "Voiceover & SFX — Included" while `calculateVoiceShorts` charges per use.
7. **Per-second rounding** — every generator uses `Math.ceil`, so the effective rate is always
   ≥ the table rate; a 1s overlap can cost a full extra Short.

---

## 15. Documentation index (deeper, provider-level references)

| File | Covers |
| :--- | :--- |
| [`MAGIC2_TEIN_PRICING.md`](MAGIC2_TEIN_PRICING.md) | Magic 2 wholesale frames, clip tables, input caps |
| [`HAPPYWAN_PRIME_TEIN.md`](HAPPYWAN_PRIME_TEIN.md) | HappyWan Prime contract, modes, limits, provisional pricing |
| [`FILM_VIVIX_PRICING.md`](FILM_VIVIX_PRICING.md) | MAYA / Vivix W1.2 rate card, reference fees, margins |
| [`../src/features/ZeroEdits/PRICING.md`](../src/features/ZeroEdits/PRICING.md) | ZeroEdits models, dual-brain settlement |
| [`GOOGLE_AI_STUDIO_PRICING.md`](GOOGLE_AI_STUDIO_PRICING.md) | Google token catalogue (see also `server/config/pricing.json`) |
| [`google_api_prices.md`](google_api_prices.md), [`gemini_omni_1.2_flash_pricing.md`](gemini_omni_1.2_flash_pricing.md), [`gemini_3.1_flash_lite.md`](gemini_3.1_flash_lite.md) | Google per-model USD sheets |
| [`seedance_2_pricing.md`](seedance_2_pricing.md), [`seedance_fast_pricing.md`](seedance_fast_pricing.md), [`seedance_mini_pricing.md`](seedance_mini_pricing.md), [`bytedance_pricing.md`](bytedance_pricing.md) | Seedance wholesale |
| [`topview_seedance_2_5_guide.md`](topview_seedance_2_5_guide.md), [`kling_kie_api.md`](kling_kie_api.md), [`higgsfield_pricing_list.md`](higgsfield_pricing_list.md) | Topview / Kie / Higgsfield wholesale |
| [`prices_motion_control.md`](prices_motion_control.md), [`ugc_pricing.md`](ugc_pricing.md) | Motion Control, UGC |
| [`prices_for_zerolens_new_update_prices.md`](prices_for_zerolens_new_update_prices.md), [`pricing_details.md`](pricing_details.md), [`zerolens_prices.md`](zerolens_prices.md), [`zerolens_pricing.md`](zerolens_pricing.md), [`price_implementation.md`](price_implementation.md) | Historical / marketing rate cards — **partly outdated**, see §14 |
| [`competitor_pricing_comparison.md`](competitor_pricing_comparison.md) | Competitor benchmarks |
