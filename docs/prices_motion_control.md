# Kling 3.0 Motion Control (Video-to-Video) — ZeroLens Pricing Guide

> **1 Credit = ₹1 INR** · All prices include **30% platform margin** over raw API cost.
> Exchange rate: **1 USD = ₹95 INR**

---

## Raw Kie.ai Pricing (USD)

| Tier | Raw Cost (USD/s) | Official / Fal Price (USD/s) | Discount |
| :--- | :--- | :--- | :--- |
| **1080P (Pro)** | $0.135 | $0.168 | −19.6% |
| **720P (Std)** | $0.100 | $0.126 | −20.6% |

---

## ZeroLens Pricing (INR with 30% Margin)

| Tier | Raw INR/s | +30% Margin (INR/s) | Credits/s | 5s Clip | 10s Clip | 15s Clip |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1080P (Professional)** | ₹12.825 | **₹18.32** | **18/s** | 90 Cr | 180 Cr | 270 Cr |
| **720P (Standard)** | ₹9.500 | **₹13.57** | **14/s** | 70 Cr | 140 Cr | 210 Cr |

---

## Blended Code Rates (for UI & Billing)

- **Kling 3.0 Motion Control Standard (720P):** **14 credits / second**
- **Kling 3.0 Motion Control Professional (1080P):** **18 credits / second**

For billing, the cost is calculated dynamically as:
`Credits = (kling_motion_std_rate or kling_motion_pro_rate) * math.ceil(reference_video_duration)`

---

# HappyWan Motion Control — ZeroLens Pricing

> Backend-quoted only. The client never computes a price: `POST /api/magi2/quote` and the charge
> path in `POST /api/magi2/generate` both run `calculateHappyWanQuote` from
> `server/config/happyWanPricing.js`.

## Where the price comes from

A motion transfer bills **output seconds + driver-clip seconds** (the driver is a reference video
the provider processes per second), so the price depends on the uploaded video:

```
billableSeconds = outputSeconds + driverClipSeconds
credits         = ceil( (rateUSD/s × billableSeconds × ₹95) / (1 − 0.30) / ₹0.8696 )
```

`outputSeconds` is **snapped to the driver clip's length** on upload (`snapToHappyWanDuration`), so
a 7s driver prices as a 7s output + 7s reference. A 30s driver cannot go past the 45s ceiling.

`driverClipSeconds` is **measured, not trusted**. The preview (`POST /api/magi2/quote`) and the
charge (`POST /api/magi2/generate`) call the same server-side FFprobe service
(`server/services/happyWanReferenceProbe.js`), which caches each clip's length per URL for 10
minutes and de-duplicates concurrent probes — so the card and the receipt are computed from one
ruler. The browser's declared duration is only the fallback for a clip that cannot be measured
within the preview's 4s budget; the charge applies the identical fallback chain
(measured → declared → provider's 5s minimum), so a probe failure degrades the accuracy of both
sides equally instead of making the charge differ from the quote.

## One flat 30% margin — the margin never changes with duration

Cinema uses 40 / 35 / 30 / 25% tiers to reward longer renders. Motion Control cannot use them:
the user never chose the output length — the clip did — so the ladder would penalise a choice the
user did not make. Motion Control therefore prices at `motionControlMarginPct` (**30%**) flat,
applied to **both** the quote and the monotonic price floor. This is the `pricingProfile:
'motion_control'` path, and it is only honoured server-side for a genuine motion-transfer request
(reference mode with exactly one driver clip), so a Cinema shot cannot claim it by sending the flag.

Because the margin is constant, the **per-second price is a straight line from 1s to 45s** — there
is no step at any tier boundary, and no duration-based surcharge. Only two things change what a
second costs: the model tier (Standard / Prime) and the resolution (480p / 720p / 1080p).

## Resulting rate card (30% margin)

| Tier | Raw USD/s | ₹/s at cost | Credits/s | 5s clip (10 billable) | 10s clip (20 billable) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Standard 480P | $0.020 | ₹1.90 | **3.13** | 32 | 63 |
| Standard 720P | $0.040 | ₹3.80 | **6.25** | 63 | 125 |
| Standard 1080P | $0.080 | ₹7.60 | **12.50** | 125 | 250 |
| Prime 480P | $0.0272 | ₹2.58 | **4.25** | 43 | 85 |
| Prime 720P | $0.056 | ₹5.32 | **8.75** | 88 | 175 |
| Prime 1080P | $0.112 | ₹10.64 | **17.48** | 175 | 350 |

"Billable" = output seconds + driver-clip seconds, and the output is snapped to the clip, so a 5s
driver clip is 10s billable (5s out + 5s ref) and a 10s clip is 20s billable. Credits are rounded
up once on the total rather than per second, so two 5s clips (63 + 63 = 126) can cost one credit
more than one 10s clip (125). Every figure above is the real output of `calculateHappyWanQuote`.

## Positioning — below Seedance, next to Magic 2

Per-second, with a reference video:

| Engine | 480P | 720P | 1080P |
| :--- | ---: | ---: | ---: |
| Magic 2 (`magi2_*_video`) | — | 4.0 | 36.0 |
| **HappyWan Motion — Standard** | **3.1** | **6.2** | **12.5** |
| **HappyWan Motion — Prime** | **4.2** | **8.7** | **17.5** |
| Seedance Fast | 3.5 | 7.0 | — |
| Seedance 2.5 | 6.0 | 12.0 | 29.0 |
| Seedance Pro | 6.7 | 14.5 | 36.0 |
| Kling Motion (legacy) | — | 14.0 | 18.0 |

Standard sits just above Magic 2 at 720P (6.25 vs 4.0) and below every Seedance row in the table
above at every resolution. Prime is the same story one notch higher: also below every Seedance row,
with its 480P tier (4.25/s) landing right beside Magic 2's 4.0/s. The Studio defaults to **Standard
720P**, because Motion Control is one cheap video-to-video step rather than a hero render.
