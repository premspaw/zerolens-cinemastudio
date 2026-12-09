# MAYA pricing for Cinema Studio & Transitions

> Part of the platform-wide rate card — see [`PRICING_MASTER.md`](PRICING_MASTER.md) for every price in one file.

Updated December 6, 2026. MAYA uses Vivix W1.2 Auto (`vivix-w1.2-auto`). The rates on this sheet apply to Cinema Studio (Cinema & Transition tabs).

## ZeroLens Shorts per clip

| Resolution | 5 seconds | 10 seconds | 15 seconds |
| --- | ---: | ---: | ---: |
| 720p HD | 34 | 67 | 100 |
| 1080p Full HD | 67 | 134 | 200 |
| 1440p (2K) | 100 | 200 | 300 |

MAYA offers 5-, 10-, and 15-second clips. The 5- and 10-second prices are prorated from the 15-second price and rounded up to a whole Short. Reference fees are added separately.

## Reference fees

| Input | ZeroLens charge | Vivix API cost |
| --- | --- | --- |
| Reference images | First 4 included. Images 5–8 add 1 Short each. | $0.015 total for 1–5 images, then $0.015 for each image after the fifth. |
| Reference audio | 1 Short per started 5 seconds of combined audio. | $0.003 per started 5 seconds of combined audio. |
| Reference video | 20 / 30 / 40 Shorts per combined reference second at 720p / 1080p / 1440p output. Round the video fee up to a whole Short. | $0.060 / $0.090 / $0.120 per combined reference second at the same output tiers. |

Vivix accepts up to 8 images, 4 audio files and 4 video files. Each audio or video reference can be up to 15 seconds, with separate 20-second totals for audio and video. Generated audio is part of the base rate. The audio fee applies to uploaded reference audio.

## Vendor cost and gross margin per 15-second clip

| Resolution | Vivix Auto per second | Vivix Auto per clip | Vendor cost in INR | Margin at ₹1 per Short | Margin at Agency Max rate |
| --- | ---: | ---: | ---: | ---: | ---: |
| 720p | $0.0090 | $0.1350 | ₹12.96 | 87.04% | 85.09% |
| 1080p | $0.0190 | $0.2850 | ₹27.36 | 86.32% | 84.27% |
| 1440p (2K) | $0.0285 | $0.4275 | ₹41.04 | 86.32% | 84.27% |

Margins use (Shorts revenue − vendor cost) ÷ Shorts revenue, before taxes, payment fees, storage and other operating costs. Vendor costs use ZeroLens’s planning rate of ₹96 per USD. Agency Max uses ₹9,999 for 11,500 Shorts, about ₹0.8695 per Short. Estimates use Vivix’s published limited-time Black Friday API rates and exclude references unless listed.

**Example with references.** A 15-second 720p clip with 8 images and 20 seconds of reference audio costs 108 Shorts (100 base + 4 images + 4 audio). Vivix costs $0.2070, or about ₹19.87. Gross margin is 81.60% at ₹1 per Short. ZeroLens absorbs the first image bundle, and the ₹1 charge per extra image covers part of the ₹1.44 vendor surcharge starting with image 6.

## Sources

- [Vivix W1.2 API pricing and reference fees](https://docs.vivix.ai/video-generation/w-video-generation.md#pricing), checked December 5, 2026.
- [ZeroLens FX baseline](../server/config/pricing.json) and [Agency Max pack](../src/components/pages/PricingPage.jsx).
