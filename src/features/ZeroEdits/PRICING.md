# ZeroEdits — Pricing & Token Accounting

> **Exchange rate used everywhere: ₹96 per US$1** (`USD_TO_INR` in `lib/pricing.ts`).
> Update that constant + this doc together.

## 1. What the user is charged (Shorts)

**1 Short is about ₹1.** A reel is charged up-front by `calcReelShorts(engine, seconds, voice)` in `lib/pricing.ts`:

`Shorts = max(2, ceil(expected AI cost in ₹ × 1.30))`  (30% margin, same as other studios; ₹96/USD; Argon uses today's or the Dec 1 rate automatically)

| Engine | 10 s | 15 s | 20 s | 30 s | (voice on) |
| :-- | :-- | :-- | :-- | :-- | :-- |
| Smart (Spark, free) | 2 | 2 | 2 | 2 | 2 |
| Very Smart (Gemini 4 Argon, now) | 7 | 8 | 9 | 11 | +1 |
| Ultra Smart (GPT-5.4) | 8 | 9 | 10 | 11 | +0-1 |
| Deep Smart (Claude Sonnet 5) | 11 | 12 | 13 | 16 | +0-1 |

After 2026-12-01 Argon doubles (\$4 / \$20) so its row roughly doubles too.

| Other action | Key | Shorts |
| :-- | :-- | :-- |
| Recreate one scene | `zeroedits_scene_regen` | 1 |
| Image-story render / MP4 mux | `zeroedits_story_render` | 5 |

The charged amount is saved on the reel (`shortsCharged`) and shown in the storyboard badge: `tokens • +voice ₹ • N Shorts` (N = charged + 1 per recreated scene).
## 2. Token usage — how it is counted

* Real `usage` from the provider is used when returned. Otherwise **estimate = characters ÷ 4** (shown with a `~`).
* Tokens are summed across: planning (`/api/director`) + code (`/api/code`, incl. repair retries).
* **Video length does not multiply tokens linearly.** Length only changes the number of scenes (≈ 1 per 3–5 s), which grows the storyboard JSON and the TSX a little. The big fixed cost is the system prompt (~3.5 k tokens) paid on every reel.

Typical totals (estimates, to be replaced by measured values from reels' token badge):

| Length | Scenes | Approx. total tokens |
| :-- | :-- | :-- |
| 10 s | 3 | ~8.5 k – 10 k |
| 15 s | 4 | ~9.5 k – 12 k |
| 20 s | 5 | ~11 k – 14 k |
| 30 s | 7 | ~14 k – 19 k |

## 3. Model rates (USD per 1M tokens) — `server/config/pricing.json`

| Model | Input | Output |
| :-- | :-- | :-- |
| Gemini 3.8 Flash / GPT-5.4 Mini | 0.15 | 0.60 |
| Gemini 4 Argon (global, **verified from Google's price page**, through 2026-11-30) | **2.00** (cached 0.10) | **10.00** |
| Gemini 4 Argon (non-global) | 2.20 (cached 0.11) | 11.00 |
| Gemini 4 Argon from **2026-12-01** (global) | 4.00 (cached 0.20) | 20.00 |
| GPT-5.4 | 2.50 | 10.00 |
| Claude Sonnet 5 | 3.00 | 15.00 |
| Muse Spark / template engine | 0 | 0 |

> ⚠️ **These rates are values stored in the repo config, not read from Google Cloud billing.**
> They were not verified against your invoice. Before relying on margins, compare with
> Cloud Console → Billing → Reports (filter SKU: Vertex AI / Generative Language) or
> enable the billing export to BigQuery. `gcloud` on this machine has no project set, so I could not query it.

## 4. Voiceover cost

* **Edge TTS: ₹0.**
* **Gemini TTS (estimate):** ≈ 25 audio tokens per second of speech × $10 / 1M audio tokens + $0.50 / 1M text-input tokens.
  Example 15 s of voice ≈ 375 audio tokens ≈ $0.004 ≈ **₹0.36**. Verify against the current Gemini TTS price list.
* Shown as `+voice ₹x` next to the token count when voice is on.

## 5. Worked example (15 s, Gemini 3.8 Flash, Gemini TTS)

* 7 000 in + 4 000 out → (7000×0.15 + 4000×0.60) / 1M = $0.00345 → **₹0.33**
* Voice ≈ ₹0.36 → **total ≈ ₹0.70** vs **2 Shorts** charged.
* Same reel on Claude Sonnet 5: (7000×3 + 4000×15)/1M = $0.081 → **₹7.78** — costs more than the 2 Shorts charged, so premium engines need a higher Shorts price.

## 6. Open items

1. Charge `zeroedits_spark_code` (or raise `script_gen`) so premium engines are profitable.
2. Make Shorts depend on length/engine/voice instead of flat 2.
3. Verify rates against real Google Cloud billing.


