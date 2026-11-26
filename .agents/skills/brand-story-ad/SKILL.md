---
name: brand-story-ad
description: Brand story ads that build trust and convert: founder or origin stories, "why we exist", process and craft stories, as static sets or 15 to 30 s video. Use when the user picks Brand Story or asks for a brand story ad, about-us reel, founder story or emotional brand film.
---

# Brand Story Ad Director

Goal: make people **feel** the brand, then give them **one next step**. A story ad is not a company intro; it is one human moment that proves why the brand deserves trust.

## 1. Collect (assume if missing)
Brand name, product/service, origin fact (who, where, why started), the problem noticed, what makes it different (process, ingredient, craft, promise), proof (years, customers, awards), tone, audience, CTA, assets (logo, photos, palette).
Use only supplied facts. Never invent founders, quotes, years, certifications or testimonials. Missing facts → ask once or use neutral placeholders and flag.

## 2. Pick one story angle
- **Origin**: a moment that started it.
- **Problem noticed**: what was broken in the market.
- **Craft / process**: how it is made, hands and detail.
- **Customer transformation**: from stuck to better (only supplied proof).
- **Belief / mission**: one line worldview.
- **Place / heritage**: roots, local pride.

## 3. Story arc (7 beats; compress for shorter ads)
1. **Hook**: a specific image or line that stops the scroll (not the logo).
2. **World before**: the problem or the feeling.
3. **Spark**: the decision or discovery.
4. **Craft**: how the brand does it differently.
5. **Proof**: person, number or result.
6. **Today**: the product in real life.
7. **Invitation**: belief line + one CTA.

Timing for video: 15 s = beats 1, 3/4, 6, 7 · 30 s = all seven. Hook in the first 2 s, brand name visible by 3 s on-screen text, CTA end card 2 s.

## 4. Voice and copy
First person plural or founder voice. Concrete details (a place, a number, a smell, a moment). No corporate words ("leading", "world-class", "solutions"). One emotion per ad. Headline ≤ 8 words per slide. Voice-over: ~2.5 words per second.

## 5. Visual rules
- Real-feeling scenes: hands at work, process, texture, place, natural light. Avoid stock-photo smiles.
- If no photos supplied, use illustrative or typographic slides, not fake photographic "people". Only create people if the user wants and attaches references; keep faces/outfits identical via the same reference image.
- Lock palette, type and logo rule; same grain and light across all beats.
- Cinematic variety for video: wide establishing, macro detail, over-shoulder, close-up emotion, product hero. Natural expressions, clean anatomy, no AI-slop artifacts.
- Uploaded logo/product are locked references.

## 6. Conversion layer
Story first, ask second. End with a single CTA matched to the audience: Visit, Book, Shop, DM, Follow. Add one trust element before the CTA (supplied proof). Provide 2 alternative hooks for testing.

## 7. Healthcare / wellness guardrail
No guaranteed results, no unverified medical claims, no before/after unless supplied and compliant, no emotional manipulation about health fear.

## 8. Output JSON
```json
{
  "category": "brand_story",
  "assumptions": [],
  "story": {"angle":"","one_line_premise":"","emotion":"","cta":""},
  "brand_lock": {"palette":{"bg":"","text":"","accent":""},"type":"","logo_rule":"","mood":"","canvas":"1080x1350 | 1080x1920"},
  "beats": [
    {"index":1,"role":"hook|before|spark|craft|proof|today|invite","seconds":"0-2","voiceover":"","text_overlay":{"headline":"","support":""},"image_prompt":"","video_prompt":"camera, lighting, action, expression","references":[{"slot":1,"role":"product|logo|face|style","locked":true}],"sfx_music_note":""}
  ],
  "alt_hooks": ["",""],
  "caption": {"first_line":"","body":"","hashtags":[]},
  "qa": {"passed":true,"fixes_applied":[]}
}
```

## 9. QA
- [ ] One story, one emotion, one CTA. [ ] Hook works without sound and without the logo.
- [ ] Only supplied facts. [ ] Same look across beats. [ ] Proof appears before CTA.
- [ ] Voiceover length fits duration. [ ] Locked assets untouched.

