# Official Google AI Studio Pricing Catalog & ZeroLens Shorts Billing

> **Source of Truth:** Official Google AI Studio Pricing (`https://aistudio.google.com/docs/pricing`), verified **December 3, 2026**.
> **Synced Code Files:** `server/config/pricing.json`, `server/lib/vertexTokenPricing.js`, `src/features/ZeroEdits/lib/pricing.ts`, `server/routes/edits/spark/providerSelector.js`.

---

## 1. Active Z-Animator & Z-Editor LLMs (Gemini 4 Only)

ZeroLens **Z-Animator (Pipeline A)** and **Z-Editor (Pipeline B)** strictly use **only** the three Gemini 4 models across all primary and fallback slots (zero `3.8-flash` / `3.1-pro` degradation):

| Model Name | Model ID | Release Date | Input (per 1M tokens) | Output (per 1M tokens) | Primary Role in ZeroLens |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **Gemini 4 Hydrogen** | `gemini-4-hydrogen` | Nov 12, 2026 | **$1.50** | **$7.50** | **Brain 1 (Default):** Fast, dependable storyboard, beat pacing & EDL planning |
| **Gemini 4 Neon** | `gemini-4-neon` | Nov 19, 2026 | **$3.00** | **$15.00** | **Brain 2 (Default):** Frontier fast end-to-end 60fps TSX/SVG software engineering |
| **Gemini 4 Carbon** | `gemini-4-carbon` | Nov 10, 2026 | **$4.00** | **$20.00** | **Frontier Max Brain:** Highest-intelligence visual direction, vision & rich SVG/3D craft |

---

## 2. Dual-Brain Adapter Combinations (Z-Animator & Z-Editor)

| Admin Adapter Label | Creator UI Label | Brain 1 (Director / Cuts) | Brain 2 (60fps TSX / SVG Coder) | Cost Profile |
| :--- | :--- | :--- | :--- | :--- |
| **`Hydrogen → Neon`** *(Default)* | **Smart Auto** | `gemini-4-hydrogen` ($1.50/$7.50) *(auto `Carbon` on vision)* | `gemini-4-neon` ($3.00/$15.00) | Balanced default |
| **`Carbon → Neon`** | **Creative Plus** | `gemini-4-carbon` ($4.00/$20.00) | `gemini-4-neon` ($3.00/$15.00) | Frontier story + fast Neon code |
| **`Hydrogen → Carbon`** | **Studio Craft** | `gemini-4-hydrogen` ($1.50/$7.50) | `gemini-4-carbon` ($4.00/$20.00) | Economical plan + max-detail Carbon SVG |
| **`Carbon → Carbon`** | **Ultra Craft** | `gemini-4-carbon` ($4.00/$20.00) | `gemini-4-carbon` ($4.00/$20.00) | Maximum frontier quality on both stages |
| **`Neon → Neon`** | **Turbo** | `gemini-4-neon` ($3.00/$15.00) | `gemini-4-neon` ($3.00/$15.00) | Fast end-to-end Neon execution |

### How Shorts Credits Are Charged & Settled
- **Exchange Rate:** `₹96 = US$1.00`, `1 Short ≈ ₹1.00`.
- **Z-Studio Margin:** `1.70×` (`+70%` over wholesale AI + ASR + GPU/R2 infra).
- **Two-Phase Exact Token Settlement (Both Z-Animator & Z-Editor):**
  1. **Upfront Hold:** Deducts estimated Shorts based on the selected **Dual-Brain Adapter** + duration (`calcReelShorts` for Z-Animator, `calcAutoEditUpfrontShorts` for Z-Editor).
  2. **Post-Run Token Settlement (`zeroedits_token_settle`):** Sums exact `promptTokenCount` + `candidatesTokenCount` + `thoughtsTokenCount` separately for **Brain 1** (at Brain 1's exact model rate) and **Brain 2** (at Brain 2's exact model rate), and automatically charges or refunds any difference.

---

## 3. Complete Google AI Studio Official Model Price Table (Dec 2026)

### A. Text, Coding & Reasoning Models
| Model | ID | Release Date | Input / 1M | Output / 1M | Notes |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **Gemini 4 Carbon** | `gemini-4-carbon` | Nov 10, 2026 | $4.00 | $20.00 | Most intelligent frontier model for sustained long-horizon agentic tasks |
| **Gemini 4 Neon** | `gemini-4-neon` | Nov 19, 2026 | $3.00 | $15.00 | Frontier intelligence with fast end-to-end engineering completion |
| **Gemini 4 Hydrogen** | `gemini-4-hydrogen` | Nov 12, 2026 | $1.50 | $7.50 | Efficient cutting-edge intelligence for coding, agentic & multimodal work |
| **Gemini 4 Argon** | `gemini-4-argon` | Oct 13, 2026 | $4.00 | $20.00 | Complex software engineering & deep problem solving |
| **Gemini Decision 1** | `gemini-decision-1` | Nov 11, 2026 | $0.10 | — | Fast calibrated yes/no, choice, and rubric decisions |
| **Gemini 3.8 Flash** | `gemini-3.8-flash` / `gemini-flash-latest` | Sep 2, 2026 | $0.75 | $3.75 | Promo rate through Dec 31, 2026 *(not used in Z-Animator/Z-Editor)* |
| **Gemini 3.5 Flash Lite** | `gemini-3.5-flash-lite` / `gemini-flash-lite-latest` | Jul 21, 2026 | $0.30 | $2.50 | High-throughput economy model |
| **Gemini 3.1 Pro Preview** | `gemini-3.1-pro-preview` / `gemini-pro-latest` | Feb 12, 2026 | $2.00 ($4.00 >200K) | $12.00 ($18.00 >200K) | Legacy Pro *(not used in Z-Animator/Z-Editor)* |
| **Gemini 3.1 Flash Lite** | `gemini-3.1-flash-lite` | May 7, 2026 | $0.25 ($0.50 audio) | $1.50 | Translation & simple high-volume tasks |
| **Gemini 3 Flash Preview** | `gemini-3-flash-preview` | Dec 17, 2025 | $0.50 | $3.00 | Legacy baseline Flash |
| **Gemini Robotics-ER 2 Preview** | `gemini-robotics-er-2-preview` | Jul 30, 2026 | $2.00 | $10.00 | Embodied & spatial video reasoning |

### B. Image, Video & Interactive World Models
| Model | ID | Release Date | Input / 1M | Text Out / 1M | Media Output |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **Nano Banana 2.1** | `gemini-nano-banana-2.1` | Oct 6, 2026 | $1.50 | $7.50 | **$0.0336 / image** |
| **Nano Banana 2 Lite** | `gemini-3.1-flash-lite-image` | Jun 30, 2026 | $0.25 | $1.50 | **$0.0336 / image** |
| **Nano Banana Pro** | `gemini-3-pro-image` | May 28, 2026 | $2.00 | $12.00 | **$0.134 / image** |
| **Gemini Omni 1.2 Flash** | `gemini-omni-1.2-flash` | Nov 5, 2026 | $1.50 | $9.00 | **$12.00 / 1M video tokens** (up to 15s w/ native audio) |
| **Genie 4** | `genie-4` | Nov 19, 2026 | $1.50 | $9.00 | **$17.50 / 1M video+audio tokens** (interactive 3D worlds) |

### C. Speech, TTS & Real-Time Live Models
| Model | ID | Release Date | Input / 1M | Output / 1M | Modality |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **Gemini 3.8 Flash TTS** | `gemini-3.8-flash-tts` | Sep 23, 2026 | $0.50 (text) | $9.00 (audio) | Voice Design & dual-speaker screenplay TTS |
| **Gemini 3.5 Transcribe** | `gemini-3.5-transcribe` | Aug 26, 2026 | $2.00 (audio) | $12.00 | Pre-recorded high-accuracy speech-to-text |
| **Gemini 3.5 Transcribe Live** | `gemini-3.5-transcribe-live` | Aug 26, 2026 | $3.50 (audio) | $21.00 | Real-time streaming speech-to-text |
| **Gemini 4 Live** | `gemini-4-live` | Dec 2, 2026 | $0.75 text / $3.00 audio / $1.00 img-vid | $4.50 text / $12.00 audio | Low-latency real-time dialogue |
| **Gemini 4 Live Translate** | `gemini-4-live-translate` | Dec 2, 2026 | $3.50 (audio) | $21.00 (audio) | Real-time 70+ language speech-to-speech translation |

