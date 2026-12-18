# Remix Motion Pricing Audit

**Checked:** 2026-12-16  
**Scope:** the Remix page (`MotionTransferStudio`) and its `/api/motion-transfer` quote and generate paths.

## Findings

The Remix page bills Shorts (⚡). It reads the source video duration, but HappyWan Standard and Prime are priced using output duration only. The provider bills both output and input video seconds. For a 16-second source that produces a 16-second output, the billable video duration should therefore be 32 seconds.

The reported **140 / 280** values match the current local **HappyWan Prime** output-only quote at 720p / 1080p. They do not include the 16-second input clip. With the configured input billing and margin, those amounts should be **280 / 560 Shorts**. Standard is separately hard-coded in the Remix calculator and currently estimates **100 / 200 Shorts**, also omitting the input clip.

If the same 140 / 280 values appear after selecting **Standard**, they do not match the current workspace code for an exact 16-second clip; its Standard estimate is 100 / 200. That would point to a deployed-code/config difference or a different measured duration, and should be checked against the displayed engine and the charged Shorts in the job record.

## 16-second HappyWan comparison

Assumptions: 16 seconds of measured source video and 16 seconds of output; the rates in `DEFAULT_HAPPYWAN_PRICING`; ₹95/USD; and ₹0.8696 realized value per Short. Provider cost is calculated on output + source video. Customer Shorts are rounded up once per job.

| Model / resolution | Configured rate per billed second | Provider cost for 32 sec | Before fix: output only at 30% | Updated: input + output at 53.35% |
| --- | ---: | ---: | ---: | ---: |
| Standard 720p | $0.040 | $1.280 / ₹121.60 | 100 Shorts (~₹87) | **300 Shorts (~₹261)** |
| Standard 1080p | $0.080 | $2.560 / ₹243.20 | 200 Shorts (~₹174) | **600 Shorts (~₹522)** |
| Prime 720p | $0.056 | $1.792 / ₹170.24 | 140 Shorts (~₹122) | **420 Shorts (~₹365)** |
| Prime 1080p | $0.112 | $3.584 / ₹340.48 | 280 Shorts (~₹243) | **840 Shorts (~₹730)** |

The rupee figures beside Shorts use the backend's ₹0.8696-per-Short assumption; the customer's effective pack value varies by pack. The app's price badge shows Shorts, not rupees.

## Requested price ordering and applied rate

For the same 16-second 1080p Remix, Magic 2's unchanged Remix formula estimates 547 Shorts at exactly 16 seconds (579 at 17 seconds); the reported roughly 570 is consistent with a clip that rounds to 17. Both HappyWan models are now above that, with Prime above Standard. Input billing alone at the old 30% margin would yield 400 Standard / 560 Prime Shorts, so the motion-control margin is now **53.35%**. This yields **600 Standard / 840 Prime Shorts** at 1080p and 300 / 420 at 720p.

Tein's public HappyWan Prime page currently lists $0.0272 / $0.056 / $0.112 per output second at 480p / 720p / 1080p and says reference-video seconds add at those same rates. Tein's Wan family page advertises HappyWan Standard from $0.02/sec; the full Standard rates used in this comparison ($0.02 / $0.04 / $0.08) are the shipped local defaults. Tein can apply account-tier or promotional pricing, so the actual production account's `usage.cost` remains the final wholesale check. [Tein HappyWan Prime pricing](https://tein.ai/models/happywan-prime) · [Tein Wan family pricing](https://tein.ai/families/wan)

## What the code does

- Remix probes the uploaded source video for its duration in the quote route, then calls `estimateMotionTransferShorts` for both the quote and the generation charge.
- That helper receives `motionSeconds`, but its HappyWan branches do not use it. Standard multiplies only output duration by fixed credits-per-second; Prime calls `calculateHappyWanQuote` without `referenceVideoDurations`.
- Standard's Remix price is hard-coded (6.25 Shorts/s at 720p and 12.5 at 1080p). Prime uses the shipped HappyWan pricing defaults, but neither Remix branch loads the admin-saved HappyWan pricing config.
- Therefore quote and charge agree with each other, but both omit provider input-video cost. Standard can also diverge from an admin-edited rate card.

Code references: [motionTransferRoutes.js](../server/routes/motionTransferRoutes.js) (`POST /quote` and the generation charge), [motionTransferModels.js](../server/config/motionTransferModels.js) (`estimateMotionTransferShorts`), and [happyWanPricing.js](../server/config/happyWanPricing.js) (configured provider rates and margin).

## Happy Magic (MAGI-2) in Remix

The Remix engine named **Happy Magic** is a separate `magi_2` estimate, not the HappyWan Standard / Prime quote. Its current formula is `ceil(duration × 32.4 + 28)` Shorts: a 30-second allowance of 1,000 Shorts spread across 30 seconds, plus the 28-Short prep fee. That gives **547 Shorts at exactly 16 seconds** and **579 at 17 seconds**. A source whose measured duration rounds to 17 seconds can explain a roughly 570-Short display.

There is also a separate Magic 2 rate table in [magi2Routes.js](../server/routes/magi2Routes.js) that estimates 36 Shorts per second for 1080p reference-video jobs (576 at 16 seconds). The two Remix and general Magic paths therefore do not use the same rate formula. The existing detailed Tein rate sheet is [MAGIC2_TEIN_PRICING.md](MAGIC2_TEIN_PRICING.md); Tein's catalog currently advertises MAGI-2 from $0.048/sec, but that headline does not specify the exact account price for a 16-second Remix reference job. [Tein model catalog](https://tein.ai/)

## Recommended correction

Route HappyWan Standard and Prime through one server quote function that receives both measured output and source-video seconds, bills both at the configured rate, and loads the same admin pricing settings for preview and charge. Before changing the Magic 2 Remix rate, reconcile its 32.4-Shorts/s-plus-prep formula with the separate 36-Shorts/s reference rate and confirm the current Tein account's `usage.cost` for a representative 16-second job.

This is a code-path audit against the workspace defaults and public Tein pricing pages; it does not include a read of the production database override or Tein billing ledger.
