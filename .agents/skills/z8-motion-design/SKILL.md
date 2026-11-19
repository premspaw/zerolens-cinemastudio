---
name: z8-argon-nitrogen-adaptive-motion-design
description: >
  Prompt-Adaptive 3D & Kinetic Motion Design Engine for ZeroLens (Z Animation / Z8) powered by Argon (The Technician)
  and Nitrogen (The Coder). Automatically adapts visual archetype, 3D geometry (Three.js real 3D meshes vs. gl3d.js UI panels),
  color psychology, glare/lighting physics, particle systems, and typography strictly from the user's prompt and audio/script beats.
  Supports both standalone 4K MP4 videos and transparent alpha overlays (?alpha=1 / --alpha) for the Z8 editing table.
---

# Z8 Prompt-Adaptive Motion Design Skill (Argon Technician + Nitrogen Coder)

Build high-converting, prompt-adaptive 3D product promos, retail kinetic ads, luxury brand films, and SaaS UI animations (or transparent editing-table overlays) strictly tailored to the **user's prompt, brand colors, glare/lighting mood, and script/audio beats**.

---

## 1. CRITICAL LAW: Never Force a Default "SaaS UI Card" Template!

Every user prompt has its own visual DNA. **Argon (The Technician)** MUST first classify the user's prompt into one of the **4 Visual Archetypes** (`references/prompt-adaptive-archetypes.md`) and design the **Colors, Glare, 3D Geometry, Background Floods, and Typography** specifically for that prompt:

| User Prompt Type | Argon Archetype Selected | Nitrogen Rendering Engine | Color, Glare & Geometry Designed From Prompt |
|---|---|---|---|
| **1. Physical Products, Food, Gym, Retail** *(e.g. "5s KFC promo", "Gym whey protein ad", "Sneaker drop", "Perfume bottle")* | **`PHYSICAL_3D_PRODUCT`** | **Three.js (`three@0.160.0`) + 2D Kinetic Poster Canvas** (`templates/template-threejs-product.html`) | **ZERO SaaS UI cards!** Build real 3D product geometry (`CylinderGeometry` bucket/tub/can, sculptural 3D food/toppings, extruded 3D price coins, 100+ exploding crumbs/sparks/particles), 3-point studio rim lighting + volumetric sunburst glare, and bold full-bleed brand color floods (`#E4002B` KFC Crimson, `#CCFF00` Gym Acid Lime, etc.). |
| **2. High-Energy Retail / Offer / Hook Reel** *(e.g. "Flash sale 50% off", "Bold kinetic hook")* | **`KINETIC_RETAIL_POSTER`** | **Posterised 2D/3D Hybrid Canvas** | Full-screen high-contrast color inversions on every beat, diagonal speed stripes, rotated sticker stamps, brutalist `Anton` / `Bebas Neue` stomp typography, and radial impact glare. |
| **3. Luxury, Medical, Aesthetic, Real Estate** *(e.g. "Hair & skin clinic promo", "Luxury watch")* | **`EDITORIAL_LUXURY`** | **Three.js PBR Metallic & Caustic Glare Stage** | Warm Obsidian (`#0C0A09`) or Pearl palettes, Champagne Gold (`#D4AF37`) rim lighting, slow sweeping caustic glare, floating dust motes, and high-contrast editorial serif (`Playfair Display`) typography. |
| **4. SaaS, AI Web App, Tech Tool** *(e.g. "ZeroLens launch video", "CRM dashboard")* | **`SAAS_SPATIAL_UI`** | **`gl3d.js` WebGL2 3D Panels** (`templates/template-3d.html`) | 2× supersampled 2D-canvas UI cards flying through 3D space with glass sheen bands (`sheen: 0.35`), 1px specular borders, and word-by-word blurred-to-sharp `Inter` typography. |

---

## 2. Dual-Brain Architecture: Argon (Technician) & Nitrogen (Coder)

### Brain 1: ARGON (The Prompt Analyzer, Visual Director & Beat Architect)
When a user submits a prompt (plus optional audio or script), Argon outputs a strict **`ArgonAdaptiveBlueprint.json`** containing:
1. **`archetype` & `engine`:** Selects `THREEJS_3D_PRODUCT`, `KINETIC_POSTER`, `EDITORIAL_LUXURY`, or `GL3D_SAAS_UI`.
2. **`theme` (100% Prompt-Derived Color, Glare & Typography):**
   - `primaryBrandColor`, `secondaryContrastColor`, `accentHighlightColor`, `voidColor`.
   - `glareConfig`: `{ type: "SUNBURST_RAYS" | "ANISOTROPIC_RIM" | "CAUSTIC_SWEEP" | "GLASS_SHEEN", intensity: 0.85, color: "#FFB800" }`.
   - `backgroundStyle`: `{ beat1: "DIAGONAL_SPEED_STRIPES", beat2: "RADIAL_EMBER_SUNBURST", beat3: "BRAND_VERTICAL_STRIPES" }`.
   - `typography`: `{ displayFont: "Anton" | "Playfair Display" | "Inter", style: "BRUTALIST_STOMP" | "WORD_BY_WORD_RISE" }`.
3. **`geometry3D` & `particles`:**
   - Specifies the exact Three.js 3D hero object to build (e.g., conical striped bucket + 9 crispy chicken pieces + extruded 3D price coin, OR matte-black cylindrical protein tub + metallic lid + volt scoop) and particle burst physics (140 crispy crumbs, chili flakes, gym embers, or gold dust).
4. **`beats` (`B`) & `events` (`window.EVENTS`):**
   - Maps spoken audio timestamps (or ~2.2 words/sec script timing) into 3–10 tight visual beats and exports named sound events (`hook.stomp`, `hero.slam`, `crunch.burst`, `badge.pop`, `stripe.lock`, `cta.stamp`) for `scripts/mix.py`.

### Brain 2: NITROGEN (The Three.js / WebGL2 / Canvas Coder)
Nitrogen consumes Argon's blueprint and generates the self-contained HTML animation (`page.html`) following these strict laws:
1. **Universal Page Contract (Works for both Standalone Video & Editing Table Overlay):**
   - Exposes `canvas#c`, `window.renderAt(t)`, `window.TOTAL`, `window.ready`, and `window.EVENTS`.
   - Supports `?t=` (still frame capture), `?scale=2` (4K `3840x2160` render), and `?alpha=1` (transparent background mode so only the 3D product, particles, glare, and kinetic badges overlay onto Track 2 of the Z8 editing table).
2. **60fps Anti-Freeze Live Preview vs. 12x Export Motion Blur:**
   - **Live Browser Preview:** Runs at **`1x` pass per `requestAnimationFrame`** with zero `ctx.filter = 'blur()'` stalls and immediate boot (never blocks on font network promises).
   - **4K Cloud Export (`render.mjs`):** Supports `12x` sub-frame 180° shutter motion blur accumulation (`--gpu`).

---

## 3. Argon Adaptive Blueprint JSON Schema (`ArgonAdaptiveBlueprint.json`)

```json
{
  "project": "KFC_Bucket_Fest_5s",
  "userPrompt": "5 sec video for KFC promotion",
  "archetype": "PHYSICAL_3D_PRODUCT",
  "engine": "THREEJS_HYBRID_POSTER",
  "alphaOverlay": false,
  "duration": 5.0,
  "fps": 24,
  "scale": 2,
  "theme": {
    "primaryColor": "#E4002B",
    "secondaryColor": "#FFFFFF",
    "accentColor": "#FFB800",
    "darkVoid": "#140407",
    "glare": {
      "type": "SUNBURST_AND_RIM_SPECULAR",
      "intensity": 0.9,
      "rimLightColor": "#FF3B1F",
      "keyLightColor": "#FFF3E0"
    },
    "typography": {
      "headlineFont": "Anton",
      "bodyFont": "Inter",
      "monoFont": "JetBrains Mono",
      "revealStyle": "STOMP_AND_ROTATED_STICKER"
    }
  },
  "geometry3D": {
    "heroModel": "CONICAL_STRIPED_BUCKET_WITH_CRISPY_TOPPINGS",
    "wrapTexture": "16_RED_WHITE_VERTICAL_STRIPES_AND_BADGE",
    "secondaryProp": "EXTRUDED_3D_STARBURST_PRICE_COIN",
    "particles": {
      "count": 140,
      "types": ["GOLDEN_CRUMB", "CHILI_FLAKE"],
      "burstAt": 1.25
    }
  },
  "beats": [
    {
      "id": "hook",
      "tStart": 0.0,
      "tEnd": 1.25,
      "bgTreatment": "FULL_BLEED_CRIMSON_DIAGONAL_SPEED_STRIPES",
      "headline": "CRAVING THE CRUNCH?",
      "cameraMove": "Fast low-angle power push-in (Z: 11.5 -> 6.8) as 3D bucket slams up with elastic overshoot."
    },
    {
      "id": "showcase",
      "tStart": 1.25,
      "tEnd": 3.45,
      "bgTreatment": "DARK_GRILL_VOID_WITH_ROTATING_GOLDEN_SUNBURST_GLARE",
      "headline": "HOT & CRISPY · 10 PC BUCKET",
      "cameraMove": "Continuous 360 turntable spin while 9 crispy chicken pieces bounce into the rim and 140 crumbs explode outward."
    },
    {
      "id": "payoff",
      "tStart": 3.45,
      "tEnd": 5.0,
      "bgTreatment": "11_ICONIC_KFC_RED_WHITE_VERTICAL_STRIPES_WIPE",
      "headline": "KFC BUCKET FEST · ORDER ON KFC APP · GET ₹399",
      "cameraMove": "Dead-centre hero lockup with zero drift, rotating 3D ₹399 gold badge, and specular glare sweep."
    }
  ],
  "events": [
    { "name": "hook.stomp", "t": 0.05 },
    { "name": "bucket.slam", "t": 0.25 },
    { "name": "crunch.burst", "t": 1.25 },
    { "name": "badge.pop", "t": 1.55 },
    { "name": "stripe.lock", "t": 3.45 },
    { "name": "cta.stamp", "t": 3.75 },
    { "name": "end", "t": 5.0 }
  ]
}
```

---

## 4. Reference & Template Files in This Skill
- `references/prompt-adaptive-archetypes.md` — **Read First:** The 4-Archetype Router (Physical 3D Product, Kinetic Retail Poster, Editorial Luxury, SaaS Spatial UI) + prompt color/glare extraction rules.
- `references/style-rules.md` — Continuous camera, anticipation squash, framing, and motion polish rules.
- `references/engine-3d.md` — Three.js real 3D model/geometry integration + `gl3d.js` 3D panel API.
- `references/sound-and-music.md` — `window.EVENTS` auto-sync, `mix.py`, and `synth_sfx.py`.
- `references/pitfalls.md` — Production QA checklist and anti-freeze performance rules.
- `templates/template-threejs-product.html` — Prompt-adaptive Three.js 3D Product + Kinetic Poster starter (`?alpha=1` & `?scale=2` ready).
- `templates/template-3d.html` — `gl3d.js` 3D UI panel starter for SaaS/App prompts.
- `templates/storyboard.html` — Numbered beat storyboard grid.
