# Prompt-Adaptive Visual Archetypes, Color, Glare & Geometry Router

NEVER force a default SaaS glass UI card template onto non-SaaS prompts. Argon MUST inspect the user's prompt first and dynamically design the **Archetype**, **Geometry Engine**, **Color Psychology**, **Glare/Lighting Shader**, **Typography**, and **Background Treatment** strictly from the user's subject matter.

---

## 1. The 4 Dynamic Archetypes (Argon Routing Table)

| Archetype ID | Trigger Prompts | Nitrogen Engine | Geometry & Props | Background & Color System | Glare, Lighting & Particles | Typography Font & Feel |
|---|---|---|---|---|---|---|
| **`PHYSICAL_3D_PRODUCT`** | Food & Beverage (KFC, Burgers, Coffee), Gym Supplements (Whey Protein, Pre-workout), Cosmetics, Sneakers, Bottles, Boxes, Gadgets | **Three.js (`three@0.160.0`) + 2D Poster Canvas** | Real 3D meshes (`CylinderGeometry`, `TorusGeometry`, `DodecahedronGeometry`, `ExtrudeGeometry`, or `.glb` models) + 360° wrap-around `CanvasTexture` labels + 3D price/promo starburst coins | **Prompt-Derived Brand Floods:** Full-bleed diagonal speed stripes, rotating sunburst rays, rich brand color inversions per beat (e.g. KFC `#E4002B` Crimson & Crisp White; Gym `#08090C` Obsidian & `#CCFF00` Acid Lime) | **3-Point Studio Rim + Volumetric Glare:** Warm/Neon key light, back rim spotlight, rotating glare sweep, and 100–200 physics particles (crispy crumbs, chili flakes, protein powder, sparks, water droplets) | **Bold Display / Varsity / Impact:** `Anton`, `Bebas Neue`, `Oswald`, or `Montserrat Black` (All-caps stomp reveals, rotated stickers) |
| **`KINETIC_RETAIL_POSTER`** | Flash Sales, Discount Offers, Event Promos, Sports Hype, Fast-Paced Reels, Bold Announcements | **Posterised 2D/3D Hybrid Canvas** | Full-frame shape morphs, split-screen diagonal wipes, spinning retail badges, bold vector icons | High-saturation color fields that invert on every spoken beat (Red ↔ White, Acid Yellow ↔ Pitch Black, Cobalt ↔ Neon Orange) | Hard graphic sticker shadows, kinetic speed lines, screen-space radial burst glare on impact beats | **Brutalist Condensed:** `Anton`, `Syne`, or `Plus Jakarta Sans ExtraBold` |
| **`EDITORIAL_LUXURY`** | Hair & Skin Clinics (Dermasculpt), Jewelry, Watches, Perfumes, Real Estate, High-Fashion, Minimalist Brands | **Three.js PBR Metallic & Caustic Lighting** | Smooth sculptural 3D pedestals, brushed gold/silver rings, soft glass refraction planes, minimal floating typography | Warm Obsidian (`#0C0A09`), Deep Espresso (`#16120E`), Champagne Ivory (`#FAF6F0`) | **Soft Caustic Glare & Golden Hour Rim:** Slow sweeping warm specular highlight (`#D4AF37`), subtle floating dust motes, shallow depth-of-field bokeh | **High-Contrast Editorial Serif + Clean Sans:** `Playfair Display` or `Cormorant Garamond` paired with `Inter` |
| **`SAAS_SPATIAL_UI`** | Software, AI Web Apps (ZeroLens, SynthcoreAI), Dashboards, Fintech, Developer Tools, Mobile Apps | **`gl3d.js` WebGL2 3D Panels** | 2× supersampled 2D-canvas UI cards (`panel(w,h,pad,draw)`), browser windows, code blocks, metric counters | Deep Studio Void (`#07080C`) with projected hero radial glow | **Glass Sheen Band (`sheen: 0.35`):** Crisp 1px specular border (`rgba(255,255,255,0.14)`), moving diagonal light sheen across cards | **Clean Geometric Sans & Mono:** `Inter` / `Plus Jakarta Sans` + `JetBrains Mono` (`tabular-nums`) |

---

## 2. Dynamic Prompt-to-Visual Extraction Rules (Argon Technician)

When the user types a prompt (e.g. *"5 sec video for KFC promotion"* or *"5 sec gym protein ad"* or *"Luxury skin clinic promo"*):

1. **Zero Hardcoded Colors:**
   - Extract exact brand or category colors from the prompt:
     - *KFC / Fast Food:* Crimson Red (`#E4002B`), Crisp White (`#FFFFFF`), Golden Fried Crunch (`#F5A623`), Grill Charcoal (`#110507`).
     - *Gym / Fitness / Protein:* Matte Carbon (`#090A0F`), Volt Acid Lime (`#CCFF00`) or Blood Pre-Workout Red (`#FF1E42`), Metallic Chrome (`#E2E8F0`).
     - *Medical / Hair & Skin Clinic:* Clinical Emerald/Teal (`#0D9488`) or Champagne Gold (`#D4AF37`), Deep Slate (`#0F172A`), Pure Pearl (`#F8FAFC`).
     - *Custom User Colors:* Always obey any hex code, mood, or color name in the user's prompt.
2. **Dynamic Glare & Specular Physics:**
   - Every archetype gets a tailored glare system:
     - **Product Glare:** Anisotropic cylinder rim light + rotating sunburst rays + hot specular highlight on metallic price badges.
     - **Luxury Caustic Glare:** Slow diagonal warm light sweep across serif headlines and 3D pedestals.
     - **SaaS Glass Glare:** `gl3d.js` shader uniform `uSh` (`sheen`) sweeping `uShP` from `0.0 -> 1.0` across UI panels.
3. **Anti-Freeze 60fps Live Preview vs. 12x Export Rule (CRITICAL):**
   - **Live Browser Preview (`!q.has('t')`):** Always run at **`1x` sub-frame per `requestAnimationFrame`** and NEVER use `ctx.filter = 'blur()'` inside a per-frame loop (use transform scale + alpha instead) so the preview runs at a locked 60fps without freezing.
   - **Headless 4K Render (`render.mjs` / `?t=` or `12x` toggle):** Enable `SUB = 12` sub-frame 180° shutter motion blur accumulation when rendering final video or inspecting motion-blurred stills.
