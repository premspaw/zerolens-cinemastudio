---
name: ugc-product-director
description: Complete UGC Product, First-Person POV, Unboxing, and Calm ASMR (SFX-Only / Zero-Music) Director Skill for ZeroLens UGC Studio. Governs deep physical product analysis (Hydrogen -> Neon -> 3.8 Flash ladder), category routing (including unselected -> calm SFX-only fallback), beat-by-beat physical choreography, and multi-engine video execution across Omni Flash 1.2, Magi 2, and Seedance 2.5.
---

# UGC Product, POV, Unboxing & Calm ASMR Director

Use this skill whenever directing, analyzing, scripting, or generating **UGC Product**, **POV Hands-On**, **Unboxing**, **ASMR Skincare**, or **Calm Sensory Product** videos in ZeroLens UGC Studio (`src/features/UGCStudio` & `server/routes/ugcRoutes.js`).

---

## 1. Reasoning & LLM Ladder (Mandatory)

All UGC multimodal product scans, script writing, scene analysis, and director prompt engineering run on the strict 3-tier Vertex AI model ladder:
1. **Primary**: `gemini-4-hydrogen` (`location: 'us'`)
2. **Backup (2nd)**: `gemini-4-neon` (`location: 'eu'`)
3. **Third**: `gemini-3.8-flash` (`location: 'global'`)

Video rendering supports three selectable UGC engines:
- **Meta Muse Video 2** (`muse-video-2`, default) — 4–30s single-clip generation with up to 20 reference images (`@Image1..`), up to 5 reference audios (`@Audio1..` voice clone & lip-sync), and seamless `previous_video` continuations (`/api/muse-video/generate`)
- **Omni Flash 1.2** (`omni-flash-1.2`) — fast multi-reference UGC & lip-sync (`/api/omni-i2v`)
- **Magi 2** (`magi-2`) — Tein AI Magic 2 (`image_to_video`, `multi_reference`, `text_to_video` via `/api/magi2/generate`)

---

## 2. Step 1: Deep Physical Product Scan (How the Model Must Think)

Before writing a single word of script or camera direction, inspect the uploaded product image and extract **physical truth only**:
1. **Container & Closure Mechanics (`packagingAndClosure`)**:
   - Identify the *exact* physical dispenser or package shown: glass dropper pipette, airless matte pump, flip-top tube, screw-top jar, rigid magnetic lid box, tear-notch pouch, pull-tab can, folded garment, or anodized hardware chassis.
   - **Zero-Hallucination Law**: Never invent a cardboard shipping box, shrink-wrap seal, tissue insert, or dropper if the reference image shows an unboxed item or a pump bottle.
2. **Material & Texture Physics (`surfaceAndTexture`)**:
   - Observe how light and gravity interact with the item: viscous translucent serum, whipped opaque cream, dry crisp cereal/noodles, condensation-beaded aluminum, brushed titanium, or woven cotton drape.
3. **Diegetic Foley Palette (`asmrFoleyCues`)**:
   - Derive 3–5 quiet, realistic contact sounds that physically belong to this object (e.g., *soft glass dropper clink*, *matte pump click*, *gentle fingertip skin patting*, *crisp pouch tear*, *dry cereal pour into ceramic bowl*, *soft ceramic set-down*).
4. **Category Recommendation (`recommendedCategory`)**:
   - Classify into `asmr_skincare`, `unboxing_hook`, `pov_product`, `asmr_calm_sfx`, `food_beverage_review`, `fashion_styling`, `product_demo`, or `lifestyle_product`.

---

## 3. Step 2: Category Routing & Unselected Fallback Rule

| User Selection | Spoken Script Provided? | Director Execution Mode |
| :--- | :--- | :--- |
| **Unselected (`auto`)** | **No script** | **Calm Sensory ASMR / SFX-Only Mode**: Auto-routes to `asmr_skincare` (for skincare/cosmetics), `unboxing_hook` (for boxed items), or `asmr_calm_sfx` (for any general product). **100% calm, pure SFX, zero speech, zero music.** |
| **Unselected (`auto`)** | **Has script** | Matches product domain (`skincare_routine`, `food_beverage_review`, `fashion_styling`, `lifestyle_product`, etc.) with foregrounded natural speech + subtle ducked handling foley + zero music. |
| **POV Product Hands-On (`pov_product`)** | Optional | Strict first-person eye-level view looking slightly down at two natural 5-finger hands holding, tilting into window light, opening, and using the product. |
| **Unboxing (`unboxing_hook`)** | Optional | Complete 3-beat physical reveal (`[0-5s]` package & real closure -> `[5-10s]` lift/unwrap & reveal -> `[10-15s]` tactile turn & steady hero hold). |
| **ASMR Skincare (`asmr_skincare`)** | Optional (Calm/Silent default) | Tranquil sunlit vanity ritual (`[0-5s]` lift & open real dispenser -> `[5-10s]` macro droplet/cream bead on bare porous skin -> `[10-15s]` slow circular spread, fingertip tap absorption & dewy finish). |
| **Calm Product ASMR (`asmr_calm_sfx`)** | None / Soft optional | Universal peaceful sensory template for *any* product (food/cereal/instant noodles, candles, gadgets, jewelry, stationery, home goods). Slow, unhurried tactile choreography with pure handling foley and calm silence. |

---

## 4. Step 3: Non-Negotiable Audio & Realism Laws

1. **NO MUSIC EVER IN UGC / ASMR**:
   - Every generated prompt MUST explicitly enforce: `NO MUSIC, NO background score, NO melody, NO beat, NO artificial soundtrack.`
2. **Calm Pure-SFX Lock (When ASMR or Unselected without Script)**:
   - Explicitly enforce: `ZERO spoken words, ZERO whispers, ZERO voiceover. Completely calm room tone punctuated ONLY by crisp, subtle, frame-accurate diegetic product handling sound effects.`
   - Never leave a generic "keep dialogue foregrounded" instruction in silent/ASMR prompts, as video models will hallucinate babbling speech.
3. **Smartphone Optical & Anatomical Honesty**:
   - Natural window daylight or warm vanity/kitchen ambient light; real smartphone rear-camera perspective (no fake 85mm studio bokeh, no lens flares, no UI overlays).
   - Raw skin texture with visible pores (never plastic airbrushing).
   - One continuous physical action per beat — never loop, reverse, teleport, or duplicate hands/fingers/products.

---

## 5. Companion B-Roll Montage Director Skill (`presets.json` + 15-Category Matrix)

For **silent 5–15s multi-angle B-roll montages, cutaways, Fit & Fabric Checks (including saree/kurta ethnic wear), Texture Lab, Hero Product Films, and Pack-With-Me order videos**, also consult:
- `.agents/skills/ugc-broll-montage-director/SKILL.md`
- `.agents/skills/ugc-broll-montage-director/presets.json`
- Runtime implementation: `src/features/UGCStudio/constants/brollMontageSkill.ts` & the **B-Roll / ASMR** mode in `src/features/UGCStudio/components/VideoTab.tsx`.


