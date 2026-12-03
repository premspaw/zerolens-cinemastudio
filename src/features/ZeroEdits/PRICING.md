# ZeroEdits (Z-Animator & Z-Editor) — Official Google AI Studio Pricing & Shorts Billing

> **Exchange rate:** `₹96 per US$1` (`USD_TO_INR` in `lib/pricing.ts` & `server/lib/vertexTokenPricing.js`).
> **Z-Studio Margin:** `1.70×` (`+70%` over wholesale AI + ASR + GPU/R2 compute).
> **Full Google Catalog:** See `docs/GOOGLE_AI_STUDIO_PRICING.md` and `server/config/pricing.json` (verified Dec 3, 2026 from `https://aistudio.google.com/docs/pricing`).

---

## 1. Official Gemini 4 Model Rates (USD per 1M Tokens)

Z-Animator and Z-Editor exclusively use Gemini 4 (`Hydrogen`, `Neon`, `Carbon`) — legacy `3.8-flash` and `3.1-pro` are disabled in LLM routing.

| Model | ID | Release Date | Input / 1M | Cached Input / 1M | Output / 1M |
| :--- | :--- | :--- | :---: | :---: | :---: |
| **Gemini 4 Hydrogen** | `gemini-4-hydrogen` | Nov 12, 2026 | **$1.50** | $0.15 | **$7.50** |
| **Gemini 4 Neon** | `gemini-4-neon` | Nov 19, 2026 | **$3.00** | $0.30 | **$15.00** |
| **Gemini 4 Carbon** | `gemini-4-carbon` | Nov 10, 2026 | **$4.00** | $0.40 | **$20.00** |
| **Gemini 3.8 Flash TTS** | `gemini-3.8-flash-tts` | Sep 23, 2026 | **$0.50** (text) | — | **$9.00** (audio) |

---

## 2. Dual-Brain Adapter Combinations & Token Settlement

Both **Z-Animator** and **Z-Editor** support 5 Dual-Brain combinations in the chat-bar AI Engine selector:

| Admin Label | Creator Label | Brain 1 (Story / Video EDL) | Brain 2 (60fps TSX / SVG Code) | Blended Rate (In / Out) |
| :--- | :--- | :--- | :--- | :---: |
| **`Hydrogen → Neon`** *(Default)* | **Smart Auto** | `gemini-4-hydrogen` *(auto `Carbon` on vision)* | `gemini-4-neon` | ~$2.45 / $12.25 |
| **`Carbon → Neon`** | **Creative Plus** | `gemini-4-carbon` | `gemini-4-neon` | ~$3.40 / $17.00 |
| **`Hydrogen → Carbon`** | **Studio Craft** | `gemini-4-hydrogen` | `gemini-4-carbon` | ~$3.10 / $15.50 |
| **`Carbon → Carbon`** | **Ultra Craft** | `gemini-4-carbon` | `gemini-4-carbon` | $4.00 / $20.00 |
| **`Neon → Neon`** | **Turbo** | `gemini-4-neon` | `gemini-4-neon` | $3.00 / $15.00 |

### Exact Per-Stage Token Reconciliation (`zeroedits_token_settle`)
1. **Upfront Hold:** `calcReelShorts` (Z-Animator) or `calcAutoEditUpfrontShorts` (Z-Editor) reserves estimated Shorts based on the chosen adapter + duration.
2. **Post-Completion Settlement:** Brain 1 tokens are priced at Brain 1's exact model rate (`Hydrogen` $1.50/$7.50 or `Carbon` $4.00/$20.00) and Brain 2 tokens are priced at Brain 2's exact model rate (`Neon` $3.00/$15.00 or `Carbon` $4.00/$20.00). Any delta vs. the upfront hold is automatically charged or refunded via `zeroedits_token_settle`.
