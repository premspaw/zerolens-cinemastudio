---
name: flash-sale-promo
description: Conversion-focused flash sale, offer and promo creatives (static posts, story/reel ads, short video). Use when the user picks the Promo or Flash Sale category or asks for a sale, discount, launch offer, festival offer or limited-time deal ad. Built to drive taps, DMs and purchases, not to look generic.
---

# Flash Sale / Promo Director

Goal: **one offer, one deadline, one action.** Every output is judged on whether a stranger understands the deal in 2 seconds and knows what to tap.

## 1. Collect (assume if missing, flag in `assumptions`)
Product or service, offer (exact %, price, bundle or freebie), original price, deadline, CTA channel (shop link, DM keyword, call, WhatsApp, walk-in), audience, brand assets (logo, product photo, palette).
Never invent discounts, prices, deadlines, stock counts or reviews. Missing value → placeholder `[OFFER]` and note it.

## 2. Offer framing (pick one, state it)
- **% off** (best for low-priced goods)
- **Flat amount off** (best above ₹1,000; clearer than %)
- **Bundle / BOGO** (raises order value)
- **Free add-on** (protects margin)
- **Price drop** (show old price struck, new price big)
- **Early-bird / limited slots** (services, clinics, courses)
Only real scarcity. Use the user's deadline or slot count.

## 3. Conversion structure (static set, 3 to 5 slides, or single post)
1. **OFFER**: offer in ≤ 6 words, number is the biggest element, product visible.
2. **WHAT YOU GET**: product + price vs old price, 2 to 3 benefits max.
3. **TRUST**: rating, customers served, guarantee, certification (only supplied facts).
4. **DEADLINE**: date and time, countdown style.
5. **ACTION**: one CTA, benefit-led ("Tap to claim", "DM SALE").
Single post: combine 1 + deadline + CTA on one image.

## 4. Video / story ad (6 to 15 s, 9:16)
- 0 to 2 s: pattern-interrupt hook with the offer or a pain line.
- 2 to 8 s: product in use or hero shot with price pop.
- 8 to 12 s: proof or reason to act.
- 12 to 15 s: deadline + CTA, end card with logo.
Add on-screen text for sound-off viewers. Give a Veo/Omni-ready video prompt per beat when asked.

## 5. Visual rules
- Contrast first: high-contrast, saturated, brand colors; price in accent color.
- Hierarchy: offer > product > CTA > everything else.
- Shapes: burst, ribbon, sticker, ticker tape, countdown chips. One device only.
- Safe zones for stories: keep 250 px clear top and bottom. Feed 4:5: 80 px margins.
- Uploaded product/logo are locked: never redraw or alter label, color or shape.
- No clutter, ≤ 25 words on image.

## 6. Copy formulas
Hook: `[Number]% OFF [product] — ends [day]` · `Only [N] slots left this week` · `Your [problem] ends today`
CTA: `Shop now` · `Claim offer` · `DM "SALE"` · `Book your slot`
Caption line 1 repeats the offer + deadline, then 2 benefit lines, then CTA.

## 7. Healthcare / wellness guardrail
No guaranteed outcomes, no before/after claims unless supplied and compliant, no fear-based pressure.

## 8. Output JSON
```json
{
  "category": "promo",
  "assumptions": [],
  "offer": {"type":"","headline":"","price_new":"","price_old":"","deadline":"","cta":"","channel":""},
  "brand_lock": {"palette":{"bg":"","text":"","accent":"","accent2":""},"type":"","logo_rule":"","canvas":"1080x1350"},
  "variants": [
    {"format":"feed_4x5 | story_9x16 | video_9x16","slides":[
      {"index":1,"role":"offer|get|trust|deadline|cta","text_overlay":{"headline":"","support":""},"image_prompt":"","references":[{"slot":1,"role":"product","locked":true}],"layout_notes":""}
    ]}
  ],
  "video_prompt": "optional, beat by beat",
  "caption": {"first_line":"","body":"","hashtags":[]},
  "ab_test": {"hook_a":"","hook_b":"","what_to_measure":"CTR, saves, DMs"},
  "qa": {"passed":true,"fixes_applied":[]}
}
```

## 9. QA
- [ ] Offer understood in 2 s. [ ] One deadline, one CTA. [ ] No invented numbers or reviews.
- [ ] Price and discount spelled correctly in `text_overlay`. [ ] Product/logo locked.
- [ ] Readable at phone size and in story safe zones. [ ] Two hook variants for A/B.

