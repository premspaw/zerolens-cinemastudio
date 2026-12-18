# Kling 3.0 Motion Control (Video-to-Video) — ZeroLens Pricing Guide

> **1 Credit = ₹1 INR** · All prices include **30% platform margin** over raw API cost.
> Exchange rate: **1 USD = ₹95 INR**

---

## Raw Kie.ai Pricing (USD)

| Tier            | Raw Cost (USD/s) | Official / Fal Price (USD/s) | Discount |
| :-------------- | :--------------- | :--------------------------- | :------- |
| **1080P (Pro)** | $0.135           | $0.168                       | −19.6%   |
| **720P (Std)**  | $0.100           | $0.126                       | −20.6%   |

---

## ZeroLens Pricing (INR with 30% Margin)

| Tier                     | Raw INR/s | +30% Margin (INR/s) | Credits/s | 5s Clip | 10s Clip | 15s Clip |
| :----------------------- | :-------- | :------------------ | :-------- | :------ | :------- | :------- |
| **1080P (Professional)** | ₹12.825   | **₹18.32**          | **18/s**  | 90 Cr   | 180 Cr   | 270 Cr   |
| **720P (Standard)**      | ₹9.500    | **₹13.57**          | **14/s**  | 70 Cr   | 140 Cr   | 210 Cr   |

---

## Blended Code Rates (for UI & Billing)

- **Kling 3.0 Motion Control Standard (720P):** **14 credits / second**
- **Kling 3.0 Motion Control Professional (1080P):** **18 credits / second**

For billing, the cost is calculated dynamically as:
`Credits = (kling_motion_std_rate or kling_motion_pro_rate) * math.ceil(reference_video_duration)`

---

# HappyWan Motion Control — ZeroLens Pricing

> Remix quote: `POST /api/motion-transfer/quote`. Generation and Shorts deduction: `POST
> /api/motion-transfer/jobs`. Both use `estimateMotionTransferShorts` from
> `server/config/motionTransferModels.js`.

## Billing basis

The measured source clip determines the output duration. HappyWan bills both the output and driver
video seconds at the selected resolution's rate:

```
billableSeconds = outputSeconds + ceil(driverClipSeconds)
credits = ceil(apiCostInr / (1 - 0.5335) / 0.8696)
```

Remix measures the source with FFprobe for the quote and again for generation. Both call the same
pricing helper, so the estimate and deduction include the same output and input seconds. The quote
and charge use the shipped `DEFAULT_HAPPYWAN_PRICING` rates; Remix does not load the admin-saved
HappyWan pricing override.

## Flat 53.35% motion-control margin

Motion Control uses `motionControlMarginPct: 53.35` for every duration. It is applied to the quote
and the price floor. The margin was set so a 16-second 1080p clip costs 600 Shorts on Standard and
840 on Prime, both above the unchanged Magic 2 price of about 570 Shorts; Prime remains 1.4×
Standard at the same resolution.

## Current rate card

Provider rates are per output or input second. A same-length driver clip makes the total billable
duration twice the output duration.

| Tier | Provider rate | 5s clip (10 billable sec) | 10s clip (20 billable sec) | 16s clip (32 billable sec) |
| :--- | ---: | ---: | ---: | ---: |
| Standard 480p | $0.020/s | 47 Shorts | 94 Shorts | 150 Shorts |
| Standard 720p | $0.040/s | 94 Shorts | 188 Shorts | 300 Shorts |
| Standard 1080p | $0.080/s | 188 Shorts | 375 Shorts | **600 Shorts** |
| Prime 480p | $0.0272/s | 64 Shorts | 128 Shorts | 204 Shorts |
| Prime 720p | $0.056/s | 132 Shorts | 263 Shorts | 420 Shorts |
| Prime 1080p | $0.112/s | 263 Shorts | 525 Shorts | **840 Shorts** |

Shorts are rounded up once for the whole request. The table uses ₹95/USD and ₹0.8696 realized
value per Short. Actual rupee value depends on the customer's credit pack. Tein's public Prime page
lists the rates above and bills reference video seconds at the same per-second rate; Standard uses
the shipped local defaults. [Tein HappyWan Prime pricing](https://tein.ai/models/happywan-prime) ·
[Tein Wan family pricing](https://tein.ai/families/wan).

## Magic 2 comparison

Magic 2's 1080p Motion Control formula remains unchanged: Remix estimates **547 Shorts at exactly
16 seconds** and 579 at 17 seconds. At exactly 16 seconds, HappyWan Standard is **600 Shorts** and
Prime is **840 Shorts**. The general Magic 2 route uses a separate formula; see
[`remix_motion_pricing_audit.md`](remix_motion_pricing_audit.md) for the scope and calculation notes.
