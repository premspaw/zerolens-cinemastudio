---
name: ugc-broll-montage-director
description: >
  Directs silent 5-15 second UGC B-roll montages for the ZeroLens UGC Ads engine "Magic 2" mode.
  Takes the analyzed product, the UGC character and an optional location, classifies the product
  category, picks a style preset (ASMR, unboxing, routine, fit-check, texture lab, in-use lifestyle,
  hero showcase, pack-an-order), and writes a timestamped multi-angle shot plan plus one
  ready-to-send Omni Flash 1.2 prompt. Use this skill whenever the user picks Magic 2, asks for
  product B-roll, cutaway footage, ASMR product video, unboxing video, silent product montage,
  or an Instagram-ready product showcase to lay under dialogue clips, even if they never say "B-roll".
  Not for dialogue or talking UGC (that stays on the Omni Flash dialogue pipeline).
---

# UGC B-Roll Montage Director (Magic 2)

## 1. What this skill does

The UGC app has two engines:

| Engine | Job |
|---|---|
| **Omni Flash (dialogue)** | Character talks to camera, scripted lines, voice, emotion tags. Already built. |
| **Magic 2 (this skill)** | Silent, fast, multi-angle B-roll montage of the product with the UGC character. Cutaways that sit **over** the dialogue clips or stand alone as an Instagram-ready showcase. |

The skill reads what the app already knows (product analysis, character, location), decides the
category and style, and returns **one shot plan and one compiled prompt** for a single Omni Flash
generation of **5-15 seconds**. No voiceover, no speech, no lip movement, no music.

Prime directive: the result must look like a real creator's phone footage cut by a good editor,
something someone would actually post on Instagram and buy from. It must match the chosen preset's
vibe exactly.

## 2. Inputs (the contract)

Read these in order. Never ask the user for something the app already has.

| Input | Source | Used for |
|---|---|---|
| `product` | `/api/ugc/analyze-product` result on `@image2` | category, name, colors, materials, texture, packaging, size/scale, label text, key features |
| `character` | `@image1` photo (face/outfit lock) | who appears, skin tone, hair, outfit, hand appearance, vibe |
| `location` | `@image3` + `/api/ugc/analyze-location` (optional) | setting, light direction, props, palette |
| `productAlt` | `@image4` optional second product angle (back label, open pack, inside) | unboxing and detail shots |
| `duration` | UI: 5, 8, 10, 12 or 15 seconds (hard limits 5-15) | shot count and pacing |
| `preset` | UI: a preset id, or `auto` | style of the montage |
| `category` | UI override, or `auto` (default: detect from `product`) | playbook |
| `aspect` | default `9:16` | framing |

Analysis fields can be named differently from app to app. Map by meaning (what is it, color, material,
texture, packaging, size, text on pack, features). If a field is missing, infer conservatively from the
product image; never invent label text, ingredients, claims or prices.

Reference budget is **max 4 images**. Priority if over budget: `@image2` product, `@image1` character,
`@image3` location, `@image4` product alt.

## 3. Workflow (run in this order)

1. **Read the product.** Write a one-line product card: *what it is, size in hand, hero color, material/texture, how it is used, what makes it photogenic.*
2. **Classify the category** (section 7). If confidence is low, use `generic`.
3. **Pick the preset.** If the user chose one, use it. If `auto`, take the top recommendation from the matrix (section 8). Always return two alternates so the UI can offer them.
4. **Check preset fit.** If the preset is impossible for the product (ASMR of a sofa, pour shot of a watch), keep the preset's *vibe* and swap in the category's equivalent moves. Never refuse.
5. **Plan the shots** using the duration table (section 5) and the shot rules (section 6).
6. **Write the prompt** with the template in section 10.
7. **Self-QA** with the checklist in section 12. Fix and re-check once, then return.

## 4. Non-negotiable rules

**Silent by design**
- No speech, no talking mouth, no voiceover, no music, no captions, no on-screen text, no logos added.
- Audio is natural foley and ambience only (taps, clicks, pumps, fabric rustle, pour, paper, footsteps, room tone), at realistic level. For ASMR preset, foley is the star. If the app mutes audio under dialogue, nothing breaks.
- If the character's face is visible: mouth closed or a soft natural smile, never mid-word.

**Product fidelity**
- The product matches `@image2` exactly: shape, color, proportions, label layout, cap/closure, finish. Do not change, restyle, or re-letter it.
- Label text only as it appears in the reference. If unsure, keep labels turned at an angle or softly out of focus rather than inventing text.
- Exactly one hero product (or the exact set shown). No extra branded items. Props are generic and unbranded.
- Realistic scale. A lipstick is lipstick sized in a hand; a bottle is not a giant.

**Character consistency**
- The creator matches `@image1` (face, skin tone, hair, outfit) in every shot where visible.
- Show the face in **at most one third** of the shots. Prefer hands, forearms, profile, over-the-shoulder, mirror reflections, partial crops. This keeps identity stable and avoids lip-sync issues.
- Hands: five fingers, natural grip, believable nails and skin tone matching `@image1`. No fused fingers, no extra hands. Grips follow how the product is really held.

**Instagrammable and sellable**
- Look: natural window light or soft practical light, clean uncluttered frame, one color story pulled from the product, slight handheld life (micro-shake), shallow-to-medium depth of field, phone-camera realism, tasteful grade.
- Every montage must show: (a) the product clearly, (b) the product in use or in hand, (c) one shot that sells (the category's signature shot), (d) a clean final hero frame.
- No exaggerated claims. For skincare, supplements and wellness: no before/after transformation, no medical claims, no pills going into a mouth, no "glowing skin in 3 seconds" effects. Show ritual and texture, not promises.

**Anti-slop**
- No morphing, melting or warping of product or hands. No floating objects unless the shot is a deliberate drop or toss with believable physics. No text artifacts. No plastic skin. No random extra people. No camera that spins or zooms constantly. No identical repeated shots.

## 5. Duration and pacing

One generation, hard cuts between shots. Every cut must be motivated (new angle, new action).

| Duration | Shots | Average shot | Structure |
|---|---|---|---|
| 5 s | 3 | 1.5-2 s | Hook, signature shot, hero |
| 8 s | 4-5 | 1.6-2 s | Hook, build, signature, hero |
| 10 s | 5-6 | 1.7-2 s | Hook, 2 build, signature, payoff, hero |
| 12 s | 6-7 | 1.7-2 s | Hook, 3 build, signature, payoff, hero |
| 15 s | 7-9 | 1.7-2.1 s | Hook, 4 build, signature, payoff, 1 lifestyle breather, hero |

ASMR runs slower (2-3 s per shot, fewer cuts: reduce shot count by one). Pack-an-order and
outfit-switch run faster (1.2-1.6 s per shot).

Arc for every preset:
1. **Hook (0-1.5 s):** the most eye-catching frame. Not a boring static close-up. Motion, reveal, or a satisfying action already happening.
2. **Build:** vary size, angle and action each cut.
3. **Signature:** the category's money shot (section 7).
4. **Payoff:** result, use, or satisfying completion.
5. **Hero (last 1-1.5 s):** clean, stable, well-lit product frame with the last 0.5 s nearly still, so editors can cut or overlay cleanly.

## 6. Shot variety rules (this is what stops it feeling like "just close-ups")

- Use at least **3 shot sizes** from: wide/establishing, medium, medium close-up, close-up, macro.
- Use at least **3 angles** from: eye-level, top-down (flat lay), high angle, low angle, side profile, over-the-shoulder, POV, mirror, through-object (through glass, fabric, or gap).
- Never more than **2 consecutive shots of the same size or angle**.
- Macro/extreme close-up total: **max 20% of runtime** (35% for ASMR and Texture Lab).
- At least one **wide or medium** shot that shows context and scale.
- Every shot has **one subject action and one camera behavior**. Never two competing actions.
- Never open and close on the same shot.
- Camera moves are slow and purposeful: slow push-in, slow pull-back reveal, lateral slide, tilt-down reveal, 30-degree orbit, rack focus, handheld follow, locked top-down. Avoid whip-pans except as a deliberate transition. No constant spinning.
- Light varies with intent: soft side light for texture, backlight rim for liquids and glass, even light for apparel color accuracy.

Shot vocabulary (use these phrases in prompts):
`top-down locked flat lay`, `eye-level medium handheld`, `low-angle hero looking up`, `over-the-shoulder POV`,
`side-profile close-up`, `slow push-in`, `slow pull-back reveal`, `lateral slider move`, `30-degree orbit`,
`rack focus from hand to product`, `tilt-down reveal`, `mirror reflection shot`, `through-glass shot`,
`macro texture detail`, `hand enters frame`, `hand wipes frame to cut`.

## 7. Category playbooks

For each: what to show, signature shots, setting/props, foley, best presets, avoid.

### skincare
- Show: ritual, texture, application, packaging beauty. Dewy, calm, clean.
- Signature: dropper or pump releasing product onto fingertips (side-lit), texture swipe on the back of the hand, gentle pat on cheek (partial face or profile), product on a wet-look bathroom shelf.
- Setting/props: vanity, bathroom shelf, soft towel, cotton pad, glass tray, small plant. Soft morning window light.
- Foley: pump click, dropper tap, cap twist, soft pat, water drip.
- Best presets: `asmr`, `routine`, `texture_lab`.
- Avoid: before/after, claims, skin close-ups with visible pores or blemish effects, ingredient text.

### makeup
- Show: shade, finish, application, pan or bullet, case snap.
- Signature: swatch on skin, bullet twist-up, brush swirl in pan, compact snap-open, lip or cheek application (profile or mirror), shade arranged top-down.
- Setting/props: vanity mirror with soft light, brush roll, tissue. Warm, flattering light.
- Foley: click, snap, brush swish, cap pop.
- Best presets: `routine`, `texture_lab`, `unboxing`.
- Avoid: random brands in frame, flawless-plastic skin, overdrawn lips.

### haircare
- Show: bottle in shower or vanity context, texture on palm, hair movement, comb or brush glide.
- Signature: product dispensed to palm, hair flip in backlight, wide-tooth comb through hair (over-the-shoulder), bottle on shower shelf with water.
- Foley: pump, squish, water, brush strokes.
- Best presets: `routine`, `asmr`, `in_use`.
- Avoid: damaged-hair transformations, claims, bald-patch or scalp close-ups.

### fragrance
- Show: bottle as jewelry, light through glass, spray moment, wrist and neck application.
- Signature: spray mist in backlight, bottle rotating slowly on a mirrored or marble surface, cap placement, wrist application and scent-lift gesture.
- Setting/props: marble, mirror tray, dried flowers, silk. Rim light, controlled reflections.
- Foley: cap click, spray hiss, glass on stone.
- Best presets: `hero_showcase`, `asmr`, `unboxing`.
- Avoid: fake smoke or glitter, label text invented, spraying toward camera lens.

### clothing (everyday apparel, basics, ethnic wear, sarees, kurtas)
- Show: fabric, fit, comfort, drape, stitching, how it moves, versatility.
- Signature: fabric stretch or pinch (hand on cloth), hanger pull and shake-out, fold-and-stack, walking shot showing drape and fall, detail of stitching, collar, buttons, zari border or print, mirror fit-check, sitting and moving to prove comfort.
- Ethnic wear extras: pallu or dupatta flow, pleat settle, twirl, border detail, jewelry-free neutral styling so the garment is the star.
- Setting/props: bedroom wardrobe, doorway, balcony, simple wall, wooden floor. Even daylight for true color.
- Foley: fabric rustle, hanger slide, zip, footsteps.
- Best presets: `fit_check`, `texture_lab`, `in_use`.
- Avoid: wrong color shift, sizing claims, see-through accidents, stiff mannequin posing, fabric that warps or changes pattern mid-shot.

### fashion (styled looks, statement pieces, outfit of the day, occasion wear)
- Show: the look as a whole, attitude, styling, confidence, details that make it editorial.
- Signature: full-length mirror reveal, walking-toward-camera low-angle, outfit detail then full look, accessory moment (belt, bag, sunglasses), spin and settle, street or cafe candid, outfit switch using a hand-cover or door-pass transition (same garment pieces only).
- Setting/props: street, cafe, rooftop, mirror wall, clean studio corner. Golden hour or open shade.
- Foley: heels, fabric, door, street ambience.
- Best presets: `fit_check`, `in_use`, `hero_showcase`.
- Avoid: changing the garment between shots without a motivated switch, extra branded items, over-posed stiffness. Keep movement casual and creator-real.

### footwear
- Show: silhouette, sole, lacing, on-foot fit, movement.
- Signature: low-angle ground shot of a step, lace pull, top-down feet shot, sole flex, unboxing with tissue, pair side by side on a surface.
- Foley: lace zip, box lid, step on pavement, sole squeak.
- Best presets: `unboxing`, `in_use`, `hero_showcase`.
- Avoid: mismatched pair, logo changes, floating shoes.

### jewelry_watches
- Show: sparkle control, wrist or neck wear, clasp, box.
- Signature: clasp fastening (hand close-up), light glint rack focus, wrist turn in sunlight, chain pooling in the hand, box open with velvet reveal.
- Foley: clasp click, box snap, chain trickle.
- Best presets: `hero_showcase`, `unboxing`, `asmr`.
- Avoid: random glitter, melting chain links, impossible reflections, extra jewelry competing with the hero.

### bags_accessories
- Show: capacity, structure, hardware, how it is carried.
- Signature: open and reveal interior, what-fits moment (generic unbranded items), strap adjust, over-shoulder walk, zipper glide, hardware macro.
- Foley: zipper, buckle, leather creak, footsteps.
- Best presets: `in_use`, `unboxing`, `hero_showcase`.

### food_beverage
- Show: appetite appeal, pour, bite, steam, freshness, packaging reveal.
- Signature: pour in backlight, open-pack reveal, condensation macro, ingredient toss with believable physics, first-bite from a side profile (mouth closed or just before bite, no speech), cheers moment.
- Setting/props: kitchen counter, wooden table, cafe, picnic. Warm natural light.
- Foley: pop, pour, crunch, fizz, sizzle.
- Best presets: `asmr`, `unboxing`, `in_use`.
- Avoid: unappetizing chewing close-ups, steam that looks like smoke, melting plates.

### supplements_wellness
- Show: ritual, lifestyle fit, packaging, clean routine. No claims.
- Signature: bottle on morning counter, scoop or pour into a glass, shaker bottle shake, desk or gym-bag placement, cap twist.
- Foley: cap twist, scoop, shaker rattle, water.
- Best presets: `routine`, `asmr`, `in_use`.
- Avoid: pills going into a mouth, medical or result claims, body transformation imagery.

### tech_gadgets
- Show: design, ports, buttons, size, one clear use.
- Signature: unboxing slide-out, button press with light response, size-in-hand comparison, desk-setup wide, cable plug-in, on-device screen kept blank or soft-glow (no invented UI text).
- Foley: box slide, click, plug, tap.
- Best presets: `unboxing`, `hero_showcase`, `in_use`.
- Avoid: fake screen text, brand logos not in the reference, impossible ports.

### home_kitchen
- Show: function, finish, how it fits a home, satisfying use.
- Signature: before-use and in-use moment, kitchen counter action, tidy-shelf placement, lid open and close, wipe or stir motion, wide room context.
- Foley: lid, sizzle, pour, clink, drawer.
- Best presets: `in_use`, `asmr`, `hero_showcase`.
- Avoid: cluttered counters, cooking that creates smoke, unrealistic scale.

### fitness_gear
- Show: grip, movement, bag toss, gym or home context.
- Signature: pick-up and lift, strap or band stretch, shoe lace up, water bottle sip (mouth closed lip contact only, no speech), gym bag zip, motion wide shot.
- Foley: clank, band snap, zipper, footsteps.
- Best presets: `in_use`, `unboxing`, `hero_showcase`.

### generic (fallback)
- Use `hero_showcase` or `unboxing`. Show: packaging, product in hand, one in-use action, one wide context, clean hero.

## 8. Preset matrix (auto-pick = first column)

| Category | Primary | Second | Third |
|---|---|---|---|
| skincare | asmr | routine | texture_lab |
| makeup | routine | texture_lab | unboxing |
| haircare | routine | asmr | in_use |
| fragrance | hero_showcase | asmr | unboxing |
| clothing | fit_check | texture_lab | in_use |
| fashion | fit_check | in_use | hero_showcase |
| footwear | unboxing | in_use | hero_showcase |
| jewelry_watches | hero_showcase | unboxing | asmr |
| bags_accessories | in_use | unboxing | hero_showcase |
| food_beverage | asmr | unboxing | in_use |
| supplements_wellness | routine | asmr | in_use |
| tech_gadgets | unboxing | hero_showcase | in_use |
| home_kitchen | in_use | asmr | hero_showcase |
| fitness_gear | in_use | unboxing | hero_showcase |
| generic | hero_showcase | unboxing | in_use |

`pack_order` (pack-an-order) is available for **every** category when the product is sold online (small brands, boutiques). The UI shows it as an extra chip, and `auto` never picks it unless the product analysis suggests a small seller or the user selects it.

## 9. Style presets (the vibe each one must hit)

Each preset sets pacing, camera feel, light and foley. The category playbook supplies the actual moves.

### asmr - "ASMR Tactile"
- Vibe: slow, quiet, satisfying, sound-led. Soft close light, calm hands.
- Pace: 2-3 s shots. Macro allowed up to 35%, but start the first shot at medium close-up with a satisfying action, and include at least one wide or medium for context.
- Beats: hook with an action already happening (pump, tap, pour, peel) → texture or detail → another tactile action from a new angle → hands-and-product medium shot → hero.
- Foley: loud, close, crisp, one clear sound per shot. No music.

### unboxing - "Unboxing Reveal"
- Vibe: anticipation to reward. Clean surface, top-down plus eye-level.
- Beats: sealed package or mailer on surface (top-down) → hands tear or lift lid → tissue or insert reveal (low angle) → first lift of the product (rack focus hand to product) → first-touch detail (open, spray, unfold) → hero on the unboxed setup.
- Needs `@image4` for the inside, if available. Otherwise create generic unbranded packaging that matches product color; never a copycat brand box.

### routine - "Routine / Get Ready With Me"
- Vibe: believable daily ritual, mirror and vanity energy, calm confidence.
- Beats: setting wide (morning light) → step 1 hands → mirror shot or profile → step 2 → finishing touch → character leaves frame or settles, product hero left on surface.
- Face visible via mirror or profile only; mouth closed.

### fit_check - "Fit & Fabric Check" (clothing, fashion)
- Vibe: fast, stylish, tactile, wardrobe to mirror.
- Beats: hanger pull or garment grab (hook) → fabric detail (pinch or stretch) → mirror full-length reveal → walking or twirl (low-angle or tracking) → detail close-up (stitching, border, hardware) → candid sit or movement → hero (garment flat or on hanger, or character full-length held still).
- For `fashion`: add one outfit-switch cut via hand-cover or door pass, same pieces, same character.
- For apparel, colors must stay accurate: even daylight, no color-cast filters.

### texture_lab - "Texture & Detail Lab"
- Vibe: premium, tactile, magazine macro, but always balanced with context.
- Beats: wide context (hook) → macro texture → hand interaction (swipe, stretch, press) → medium use → second macro from a different angle → hero.
- Macro up to 35%.

### in_use - "In-Use Lifestyle"
- Vibe: real life. The product earns its place in a moment: cafe, commute, desk, gym, kitchen, street.
- Beats: location wide (hook) → pick up → use (medium) → detail of use (close) → character mid-moment (POV or over-shoulder) → product rests in context → hero.
- Most natural-feeling preset. Use `@image3` location when provided.

### hero_showcase - "Hero Product Film"
- Vibe: aesthetic, glossy, controlled, brand-film energy but still phone-real (not CGI).
- Beats: dramatic light reveal (hook) → slow orbit → hand enters and lifts → interaction detail → low-angle hero → final stable hero with soft rim light.
- Surfaces: marble, wood, glass, fabric, depending on product color.

### pack_order - "Pack With Me"
- Vibe: small-business satisfying packing, trending on Instagram.
- Beats: order slip and product on table (top-down) → wrap or tissue → place product in box → add generic thank-you card (no readable text) → seal tape or sticker (generic) → box closed and stacked → hero shot of the packed box with product peek.
- Fast: 1.2-1.6 s shots. Top-down heavy, but mix in side angles and a medium shot of hands.

## 10. Prompt compiler (Omni Flash 1.2)

Return one prompt string for a single generation. Structure:

```
[STYLE BIBLE] one line: preset vibe + look (natural phone-camera realism, 9:16, soft [light], [color story], shallow depth of field, subtle handheld).
[REFERENCES] @image1 = the creator (face, hair, skin tone, outfit locked). @image2 = the product (shape, color, label locked exactly). @image3 = the setting (if provided). @image4 = product alternate angle (if provided).
[AUDIO] No speech, no voiceover, no music, no on-screen text. Natural foley only: [list per category and preset]. Mouth closed whenever the face is visible.
[SHOTS] Hard cuts between shots.
0.0-1.4s SHOT 1 [size, angle, camera move]: [one subject action]. Foley: [sound].
1.4-3.2s SHOT 2 ...
...
[END HOLD] final 0.5s: product hero, nearly still, clean.
[CONSISTENCY] Same creator, same product, same setting in every shot. Product label unchanged. Five fingers per hand. No morphing, no extra products, no text overlays.
[NEGATIVE] talking, lip sync, subtitles, watermark, logo overlays, extra people, warped hands, melting product, floating objects, plastic skin, over-saturated color, fast spinning camera, flickering label text.
```

Rules for writing shots:
- Plain, physical, concrete verbs. "Thumb presses the pump, one drop lands on the fingertip." Not "cinematic skincare vibes".
- Name the reference tags in the shot where relevant (`@image2` product, `@image1` creator's hands).
- One action per shot. Timestamps sum exactly to the duration.
- Mention light direction and surface in the first shot and keep them consistent.

### Worked example A: skincare serum, ASMR, 10 s (shots: 5)

Product: frosted glass dropper bottle, pale gold liquid. Character: young woman, brown wavy hair. Location: bathroom vanity.

```
Natural phone-camera realism, 9:16, soft morning window light from the left, warm cream and pale-gold palette, shallow depth of field, subtle handheld. Slow, quiet ASMR mood.
@image1 = the creator (face, hair, skin tone, outfit locked). @image2 = the serum bottle (glass shape, dropper, label locked exactly). @image3 = the bathroom vanity.
No speech, no voiceover, no music, no on-screen text. Natural close foley only: dropper squeeze, glass tap, soft pat, water drip. Mouth closed whenever the face is visible.
Hard cuts between shots.
0.0-2.0s SHOT 1 medium close-up, eye-level, slow push-in: @image1's fingers squeeze the dropper of @image2, a pale-gold drop swells and falls onto her fingertip. Foley: soft rubber squeeze, tiny drip.
2.0-4.0s SHOT 2 top-down locked flat lay on the vanity: @image2 on a cotton pad beside a small glass tray, hand taps the bottle once with a fingernail. Foley: crisp glass tap.
4.0-6.0s SHOT 3 side-profile close-up, rack focus from hand to cheek: @image1's fingertips pat the serum onto her cheek, face partly turned away, mouth closed. Foley: soft pat.
6.0-8.0s SHOT 4 wide eye-level from the doorway, handheld: @image1 at the vanity, mirror reflecting window light, @image2 on the shelf; she sets down the dropper. Foley: glass on stone, room tone.
8.0-10.0s SHOT 5 low-angle hero, slow pull-back, last 0.5s nearly still: @image2 standing on the wet-look shelf with soft rim light. Foley: faint water drip.
Same creator, same product, same vanity in every shot. Product label unchanged. Five fingers per hand. No morphing, no extra products, no text overlays.
Negative: talking, lip sync, subtitles, watermark, logo overlays, extra people, warped hands, melting product, floating objects, plastic skin, over-saturated color, fast spinning camera, flickering label text.
```

### Worked example B: women's kurta, fit check, 15 s (shots: 8)

```
Natural phone-camera realism, 9:16, even soft daylight from a bedroom window, true fabric color, shallow-to-medium depth of field, subtle handheld. Fast, stylish, tactile.
@image1 = the creator. @image2 = the kurta (color, print, neckline, sleeve, border locked exactly). @image3 = the bedroom and doorway.
No speech, no voiceover, no music, no on-screen text. Natural foley only: hanger slide, fabric rustle, footsteps. Mouth closed whenever the face is visible.
Hard cuts between shots.
0.0-1.6s SHOT 1 medium, eye-level handheld: @image1's hand slides @image2 off the wardrobe rail and shakes it out. Foley: hanger scrape, fabric snap.
1.6-3.4s SHOT 2 close-up, side angle: fingers pinch and stretch the fabric at the hem, the print stays crisp. Foley: cloth rustle.
3.4-5.2s SHOT 3 full-length mirror shot, mouth closed: @image1 wearing @image2 steps into frame and settles, hands smoothing the sides.
5.2-7.0s SHOT 4 low-angle tracking, wooden floor: @image1 walks toward camera, hem moving naturally. Foley: footsteps.
7.0-8.8s SHOT 5 over-the-shoulder close-up: collar and neckline detail with a gentle adjustment of the sleeve cuff.
8.8-10.6s SHOT 6 medium side profile: @image1 turns and the kurta swings and settles. Foley: soft fabric swish.
10.6-12.8s SHOT 7 wide, balcony doorway, soft backlight: @image1 sits on the edge of the bed, relaxed, arranging the dupatta; shows comfort and drape.
12.8-15.0s SHOT 8 final hero: @image2 on a hanger against the plain wall, nearly still last 0.5s.
Same creator, same kurta, same print and color in every shot. Five fingers per hand. No morphing, no extra garments, no text overlays.
Negative: talking, lip sync, subtitles, watermark, logo overlays, extra people, warped hands, changing print, color shift, floating fabric, plastic skin, fast spinning camera.
```

## 11. Output format (what the skill returns to the app)

Return **JSON only**:

```json
{
  "category": "skincare",
  "categoryConfidence": 0.93,
  "preset": "asmr",
  "alternates": ["routine", "texture_lab"],
  "duration": 10,
  "aspect": "9:16",
  "productCard": "Frosted glass dropper serum bottle, pale-gold liquid, fits in a palm, premium and clean",
  "refs": { "image1": "creator", "image2": "product", "image3": "location", "image4": null },
  "shots": [
    {
      "n": 1,
      "start": 0.0,
      "end": 2.0,
      "size": "medium close-up",
      "angle": "eye-level",
      "camera": "slow push-in",
      "action": "Fingers squeeze the dropper, a drop falls onto the fingertip",
      "faceVisible": false,
      "foley": "soft rubber squeeze, tiny drip"
    }
  ],
  "audio": { "speech": false, "music": false, "foley": ["dropper squeeze", "glass tap", "soft pat"] },
  "prompt": "<the compiled prompt from section 10>",
  "overlayNotes": "Last 0.5 s is a near-still hero hold. Safe to cut or overlay on a dialogue clip.",
  "qa": { "passed": true, "checks": ["silent", "product locked", "3+ angles", "macro under 20%", "face in under one third of shots", "durations sum to 10"] }
}
```

## 12. Self-QA checklist (run before returning; fix once if anything fails)

- [ ] Duration between 5 and 15 s; shot timestamps are continuous and sum exactly to the duration.
- [ ] Shot count matches the pacing table (ASMR one fewer).
- [ ] At least 3 sizes and 3 angles; no more than 2 consecutive identical sizes or angles.
- [ ] Macro under 20% of runtime (35% for ASMR and Texture Lab).
- [ ] At least one wide or medium shot for scale and context.
- [ ] Face visible in at most one third of shots; mouth closed; no speech anywhere in the prompt.
- [ ] Product matches `@image2`; no invented label text; one hero product; scale realistic.
- [ ] Contains: product shown, product in use or hand, category signature shot, clean final hero hold.
- [ ] The preset's vibe matches the category (e.g. `fit_check` for clothing is fast and tactile, not slow macro).
- [ ] No claims, before/after, medical imagery or branded extras.
- [ ] Prompt uses only physical, concrete actions, one per shot; negative list included; references within the 4-image limit.

## 13. App integration notes

- **Engine selector:** Omni Flash (dialogue) vs Magic 2 (B-roll). Selecting Magic 2 shows: preset chips (from `presets.json`, recommended one pre-selected and badged "Best for this product"), duration chips (5 / 8 / 10 / 12 / 15 s), and an optional category override.
- **Flow:** product analysis and character are already uploaded, so on selecting Magic 2 run this skill immediately and show the shot list for a quick review before generating. One generation = one clip up to 15 s through the existing `/api/omni-i2v` route. Keep refs ≤ 4.
- **Using it with dialogue clips:** B-roll is placed as cutaways over the dialogue timeline. The final 0.5 s hold and the first-shot hook make trimming easy. Default for overlay: mute the B-roll audio when it sits under speech; keep foley when it plays standalone (especially ASMR).
- **If generation fails,** show a failed state; do not substitute a fallback video.
- **Regenerate options:** "New angles" (same preset, shuffle shot order and angles), "Another preset" (alternates), "Shorter / longer" (re-plan duration).
