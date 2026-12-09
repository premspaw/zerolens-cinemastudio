# Magic 2 (`magi-2`) — Tein AI Pricing & Shorts Reference

> Part of the platform-wide rate card — see [`PRICING_MASTER.md`](PRICING_MASTER.md) for every price in one file.

> **Provider:** Tein AI (`POST https://api.tein.ai/v1/generate`, poll `GET https://api.tein.ai/v1/jobs/{id}`)  
> **Model ID:** `magi-2`  
> **Tier:** Starter Tier (Plus User unlocks up to 17% off after `\$999` spend/top-up in 30 days)  
> **FX Basis:** `₹96 / USD` (matches `src/config/shortsConfig.js` forex & payment fee buffer)  
> **ZeroLens Margin:** **+40% over wholesale** (`1 Short ≈ ₹1`)  
> **Default Resolution:** `720p` (selectable `720p` or `1080p`)

---

## 1. Tein AI Starter Wholesale Rates (24 fps)

| Configuration | Per Frame (USD) | Per Second (USD) | Per Second (INR @ ₹96) | Billing Rule |
| :--- | :---: | :---: | :---: | :--- |
| **720p** *(Text / Image / Ref Images + Audio)* | `\$0.00200` | `\$0.04800` | **₹4.61 / sec** | Output frames only. Images, audio & SFX add ₹0. |
| **720p · with Ref Video** | `\$0.00121` | `\$0.02904` / billed sec | **₹2.79 / billed sec** | `billed_sec = max(output_sec + ref_video_sec, output_sec × 5/3)` (min `₹4.65 / output sec`). |
| **1080p** *(Text / Image / Ref Images + Audio)* | `\$0.00547` | `\$0.13128` | **₹12.60 / sec** | Output frames only. Images, audio & SFX add ₹0. |
| **1080p · with Ref Video** | `\$0.01094` | `\$0.26256` | **₹25.21 / sec** | 2× 1080p rate; counts **output frames only** (ref video length adds ₹0). |

---

## 2. ZeroLens Shorts Credit Rates (+40% Margin)

Synced identically in:
- [src/config/shortsConfig.js](../src/config/shortsConfig.js) (`SHORTS_COST.magi2_*` & `calculateEngineCredits`)
- [server/routes/magi2Routes.js](../server/routes/magi2Routes.js) (`MAGI2_SHORTS_RATES` & `calculateMagi2ShortsCost`)

| Tier Key | Wholesale INR | × 1.40 Target | Charged Rate (Shorts) | Formula | Effective Margin |
| :--- | :---: | :---: | :---: | :--- | :---: |
| `magi2_720p` | ₹4.61 / sec | ₹6.45 / sec | **6.5 Shorts / sec** | `Math.ceil(dur * 6.5)` | ~41–43% |
| `magi2_720p_video` | ₹2.79 / billed sec | ₹3.90 / billed sec | **4 Shorts / billed sec** | `Math.ceil(Math.max(dur + refVidDur, dur * 5/3) * 4)` | ~43–46% |
| `magi2_1080p` | ₹12.60 / sec | ₹17.64 / sec | **18 Shorts / sec** | `dur * 18` | ~42.8% |
| `magi2_1080p_video` | ₹25.21 / sec | ₹35.29 / sec | **36 Shorts / sec** | `dur * 36` | ~42.8% |

---

## 3. Clip-Length Quick Reference (Wholesale INR vs Charged Shorts)

### 720p (Max 15s, up to 9 images / 3 videos / 3 audios)

| Duration | 720p Wholesale | 720p Charged | 720p + 5s Ref Vid Wholesale | 720p + 5s Ref Vid Charged |
| :--- | :---: | :---: | :---: | :---: |
| **4s** | ₹18.43 (`\$0.192`) | **26 ⚡** | ₹25.09 (`\$0.261`, 9s billed) | **36 ⚡** |
| **5s** | ₹23.04 (`\$0.240`) | **33 ⚡** | ₹27.88 (`\$0.290`, 10s billed) | **40 ⚡** |
| **8s** | ₹36.86 (`\$0.384`) | **52 ⚡** | ₹37.17 (`\$0.387`, 13.33s min) | **54 ⚡** |
| **10s** | ₹46.08 (`\$0.480`) | **65 ⚡** | ₹46.46 (`\$0.484`, 16.67s min) | **67 ⚡** |
| **15s** | ₹69.12 (`\$0.720`) | **98 ⚡** | ₹69.70 (`\$0.726`, 25s min) | **100 ⚡** |

### 1080p (Max 30s, up to 10 images / 5 videos / 5 audios)

| Duration | 1080p Wholesale | 1080p Charged | 1080p + Ref Vid Wholesale | 1080p + Ref Vid Charged |
| :--- | :---: | :---: | :---: | :---: |
| **4s** | ₹50.41 (`\$0.525`) | **72 ⚡** | ₹100.82 (`\$1.050`) | **144 ⚡** |
| **5s** | ₹63.01 (`\$0.656`) | **90 ⚡** | ₹126.03 (`\$1.313`) | **180 ⚡** |
| **8s** | ₹100.82 (`\$1.050`) | **144 ⚡** | ₹201.65 (`\$2.100`) | **288 ⚡** |
| **10s** | ₹126.03 (`\$1.313`) | **180 ⚡** | ₹252.06 (`\$2.626`) | **360 ⚡** |
| **15s** | ₹189.04 (`\$1.969`) | **270 ⚡** | ₹378.09 (`\$3.938`) | **540 ⚡** |
| **20s** | ₹252.06 (`\$2.626`) | **360 ⚡** | ₹504.12 (`\$5.251`) | **720 ⚡** |
| **30s** | ₹378.09 (`\$3.938`) | **540 ⚡** | ₹756.17 (`\$7.877`) | **1080 ⚡** |

---

## 4. Supported Modes & Input Limits

- **`text_to_video`**: Prompt only + `aspect_ratio` (`16:9`, `9:16`, `1:1`, `4:3`, `3:4`, `21:9`) + `generate_audio` (`true` by default, ₹0 extra).
- **`image_to_video`**: `first_frame_image` (required) + optional `last_frame_image` (video follows start frame aspect ratio).
- **`multi_reference`**:
  - `720p`: up to **9 images**, **3 videos** (2–15s each, 15s total), **3 audios** (must be paired with ≥1 image or video).
  - `1080p`: up to **10 images**, **5 videos** (2–30s each, 30s total), **5 audios** (must be paired with ≥1 image or video).
- **Verified Live Ping (2026-11-29):** 4s 720p `text_to_video` returned `status: "succeeded"` with `usage.cost: 0.192` (`₹18.43`).

