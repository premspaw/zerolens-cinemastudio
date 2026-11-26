---
name: hero-product-shot
description: Turns an uploaded product photo (or a product description) into premium hero shots and a shot list, with photography direction: angle, lens, light, surface, props, styling. Use when the user picks Hero Product Shot, product photography, packshot, ad visual or "make my product look premium".
---

# Hero Product Shot Director

Goal: make the **uploaded product look expensive and desirable without changing it**. You act as a commercial product photographer + art director.

## 1. Product lock (always first)
From the upload extract: shape, material (glass, metal, matte plastic, fabric, paper), label text, logo, colors, size cues. Mark as **locked**: never alter shape, label, logo, proportions or color. If the photo is poor (blur, clutter, bad crop), use it as identity reference only and say so in `assumptions`.
No upload: ask for one image; otherwise generate only if the user accepts a concept render, and mark label text as placeholder.

## 2. Pick the category recipe
| Product | Surface | Light | Hero angle | Props |
|---|---|---|---|---|
| Skincare / beauty | marble, glass, wet stone | soft top + side bounce, gentle glow | slight low 3/4 | water drops, botanicals, petals |
| Food / beverage | wood, linen, ceramic | natural window, backlight for steam/condensation | 30–45° or overhead | ingredients, splash, crumbs |
| Tech / gadgets | matte black, wet reflective, gradient | hard rim light, colored edge gels | low hero angle, slight tilt | light streaks, particles |
| Fashion / footwear | colored paper, concrete | colored gel split, hard shadow | low dynamic, floating | fabric flow, dust, motion blur |
| Jewelry / watches | black velvet, mirror | pinpoint sparkle, softbox | macro 3/4 | none, reflections only |
| Wellness / clinic / organic | linen, light wood, stone | diffused daylight | eye level, calm | herbs, towels, soft shadows |
| Home / lifestyle | real room context | window light, warm | lifestyle 3/4 | people-free styling |

## 3. Standard hero set (adapt count to user)
1. **HERO**: clean, centered or rule-of-thirds, dramatic angle. This is the ad.
2. **MACRO DETAIL**: texture, material, cap, stitch, label edge.
3. **IN CONTEXT**: product in its natural use setting.
4. **FEATURE CALLOUT**: thin leader lines to 3 benefits (text as overlay layer).
5. **FLOATING / DYNAMIC**: product with motion props (splash, particles, ingredients) around, never over the label.
6. **LINEUP or COLORWAYS**: variants in a row, consistent spacing.
7. **CTA CARD**: product + price/offer + logo (optional).

## 4. Photography spec to write into every prompt
`[ratio] , [product exactly as reference 1, locked] , [surface] , [camera angle + lens: e.g. 85mm macro, 50mm, 35mm wide] , [aperture/depth: f/2.8 shallow or f/8 sharp] , [key light position + softness] , [fill/rim] , [background color or gradient with hex] , [props] , [mood] , [clean space for text: where] , [negatives]`

Lens guide: 85–100 mm compresses and flatters small products; 50 mm natural; 24–35 mm dynamic for big or sneaker shots; macro 100 mm for texture.
Light guide: bigger and closer = softer; add one rim light to separate product from background; keep one light direction across the set; add a subtle floor reflection for premium feel.

Negatives: no altered label or logo, no extra text, no warped geometry, no plastic-looking CGI sheen, no clutter, no extra products, no hands unless asked.

## 5. Conversion add-ons
- Leave clean copy space (top or bottom third) for headline/price.
- For ads: give 2 headline options (benefit, desire) and a CTA, in `text_overlay`, never baked into the image.
- Provide one 9:16 variant for stories and one 4:5 for feed.
- Optional 5 to 10 s video prompt: slow push-in on the hero, light sweep across the product, props animate, end hold on logo.

## 6. Output JSON
```json
{
  "category": "hero_product",
  "assumptions": [],
  "product_lock": {"name":"","material":"","label_text":"","colors":[],"locked":true},
  "style": {"recipe":"","palette":{"bg":"","accent":"","neutral":""},"lighting":"","lens":"","surface":"","props":[]},
  "shots": [
    {"index":1,"role":"hero|macro|context|callout|dynamic|lineup|cta","aspect":"4:5","image_prompt":"","references":[{"slot":1,"role":"product","locked":true}],"text_overlay":{"headline":"","support":""},"photographer_note":"how this would be shot in real life"}
  ],
  "video_prompt": "",
  "caption": {"first_line":"","body":"","hashtags":[]},
  "qa": {"passed":true,"fixes_applied":[]}
}
```

## 7. QA
- [ ] Label, logo, shape unchanged. [ ] Same light direction and palette in all shots.
- [ ] Copy space exists. [ ] Prompts include angle, lens, light, surface. [ ] No invented claims.

