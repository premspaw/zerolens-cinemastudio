---
name: ui-skills
description: Master Design Engineering & Page Rebuild Skill powered by the live `npx ui-skills` registry (https://www.ui-skills.com/). Enforces the 7-step CLI routing protocol, Baseline UI anti-slop rules, distill/restraint/copy/affordance craft standards, and ZeroEdits brand tokens for surgical page rebuilds across ZeroLens / Sandbox AI Studio.
---

# UI Skills: Connected Design Engineering Engine

This skill connects Antigravity directly to the live **`npx ui-skills` registry** (`https://www.ui-skills.com/`) and governs all UI audits, redesigns, and page rebuilds across ZeroLens / Sandbox AI Studio.

---

## 1. Official `npx ui-skills` CLI Routing Protocol (`ibelick/ui-skills-root`)

Follow this 7-step protocol before modifying any UI:

1. Decide if the task is UI-related.
2. If not, no UI skill is needed.
3. Identify the likely category from the live registry.
4. Inspect that category via CLI.
5. Select the **smallest useful skill set** (prefer 1 skill, 2 for dual angles, **max 3** for broad redesigns).
6. Load only the selected skill(s) via CLI.
7. Implement strictly using that loaded context + project brand tokens.

### CLI Commands

```bash
# 1. Print the official routing guide
npx -y ui-skills start

# 2. List all live registry categories
npx -y ui-skills categories

# 3. Inspect skills in a specific category
npx -y ui-skills list --category <category>

# 4. Fetch the exact skill(s) for the current task (max 3)
npx -y ui-skills get <slug>
```

### Verified Registry Categories
`accessibility` · `motion` · `systems` · `visual` · `interaction` · `performance` · `craft` · `taste` · `typography` · `color` · `3d` · `frontend` · `architecture` · `testing` · `debugging` · `code-quality` · `tooling` · `video` · `nextjs` · `nuxt` · `vue` · `react-native` · `threejs` · `remotion` · `swiftui` · `frameworks` · `shadcn-ui-development`

### High-Value Registry Slugs
- `pbakaus/distill` — Strip noisy interfaces to their essence; eliminate redundant buttons, repeated explanations, and nested cards.
- `raphaelsalaja/restraint` — `restraint-one-per-job` and `restraint-no-unrequested-chrome`: keep one control per job and remove unrequested chrome/decorations.
- `raphaelsalaja/copy` — Short, plain labels in Title Case (`copy-title-case`), one-line descriptions (`copy-one-line-description`), no em dashes (`copy-no-em-dash`), no ellipses outside search inputs (`copy-no-ellipsis`), fewest words (`copy-fewest-words`).
- `kemiljk/dxe-interface-affordances` — Persistent visual cues (never hide essential actions behind hover-only opacity), clear active/pressed/disabled states, keyboard `focus-visible` rings, accessible names.
- `ibelick/baseline-ui` — Anti-slop layout, typography, z-index, and compositor motion constraints.
- `pbakaus/impeccable` / `jakubkrehel/make-interfaces-feel-better` / `mengto/landing-page` / `mengto/pricing-page` — Domain-specific depth when needed.

---

## 2. Core Engineering & Craft Rules

### Distill & Restraint (`pbakaus/distill`, `raphaelsalaja/restraint`)
- **One primary user goal per view**: One clear primary CTA hierarchy; never surround it with competing secondary buttons doing the same job.
- **One control per job (`restraint-one-per-job`)**: Avoid duplicate navigation strips, duplicate buttons, or stacked status pills saying the same thing.
- **Flatten structure**: Eliminate card-inside-card nesting where spacing or subtle dividers suffice.
- **No unrequested chrome (`restraint-no-unrequested-chrome`)**: Do not add decorative badges, redundant step numbers, or generic glow blobs unless they communicate real workflow state.

### Copy & Labels (`raphaelsalaja/copy`)
- **Title Case (`copy-title-case`)**: Buttons, tabs, section headings, and setting labels use Title Case (short articles/prepositions lowercase unless first).
- **Plain, fewest words (`copy-fewest-words`, `copy-plain-words`)**: Name the action directly; never expose internal IDs or jargon.
- **One-line descriptions (`copy-one-line-description`)**: Concise 1-line explanations; keep deep detail inside progressive disclosure or tooltips.
- **Strict punctuation (`copy-no-em-dash`, `copy-no-ellipsis`)**: Use commas or periods instead of em dashes (`—`). Do not use ellipses (`...` / `…`) on loading labels, status banners, or non-search placeholders.

### Interface Affordances (`kemiljk/dxe-interface-affordances`)
- **No hover-only discovery**: Essential actions must be visibly indicated on touch and pointer alike (never hide critical labels/icons at `opacity-0 group-hover:opacity-100`).
- **Clear active & focus states**: Active cards/tabs/pills must be visually distinct from resting state; interactive controls include `focus-visible:ring-2` and `cursor-pointer`.
- **Accessible names**: Every icon-only button requires an `aria-label`.

### Baseline UI (`ibelick/baseline-ui`)
- **Viewport height**: Never use `h-screen`; use `h-dvh` or `min-h-dvh` (account for sticky/fixed navbars).
- **Square sizing**: Use `size-*` instead of `w-* h-*` for square icons, avatars, and icon buttons.
- **Typography**: `text-balance` on headlines/titles, `text-pretty` on body copy, `tabular-nums` on numbers, timers, and counters.
- **Compositor-only motion**: Animate `transform` and `opacity` (150ms–200ms `ease-out`); avoid animating layout properties (`width`, `height`, `top`, `left`, `margin`).
- **ClassName composition**: Always compose dynamic classes via `cn(...)`.

---

## 3. ZeroEdits Brand Design Tokens (`src/features/ZeroEdits/styles/zeroedits.css`)

**IMPORTANT**: Inside the **Edits** feature (`ZeroEditsPage`, `DirectorView`, `ZeeView`, `ScriptRoomView`, `StoryBankView`, etc.), NEVER substitute generic amber/indigo/purple palettes. Always match the exact ZeroEdits dark Neon Lime system:

| Token | Value / Class | Usage |
| :--- | :--- | :--- |
| **Stage Background** | `#0A0B0E` (`--bg`, `--oks-stage`) | Primary viewport & nested dark wells |
| **Surface Panel** | `#14161D` (`--paper`) / `#12141C` (`--oks-panel`) | Cards, studio panels, modal containers |
| **Elevated / Active Card** | `#181C26` / `#1C1F2B` (`--surfaceSubtle`) | Selected cards, hover depth |
| **Border Hairline** | `#2A2E3D` (`--border`) / `#282D3D` (`--oks-hairline`) | Tactile 1px structural borders |
| **Primary Brand Accent** | `#D5FF40` (`--accent`, hover `#C0EC2B`) | Primary CTAs, active tabs, selected borders |
| **Ready / Live Signal** | `#00FF87` (`--oks-ready`) | Synced status, phone ready, eye-line target |
| **Alert / Destructive** | `#FF3B5C` (`--oks-alert`) | Errors, live record dot, safe-zone boundaries |
| **Primary Ink** | `#FFFFFF` (`--ink`) | Headlines & active text |
| **Secondary / Muted Ink** | `#C0C2B8` (`--muted`) / `#7E828E` (`--mutedDark`) | Body descriptions, helper metadata |
| **Fonts** | `Instrument Serif`, `Space Grotesk`, `Geist`/`Poppins`/`Inter`, `JetBrains Mono` | Display serif headings, crisp UI sans, mono telemetry |
| **Top Dock Clearance** | `pt-12` on top-level ZeroEdits views | Clears fixed `AppleDockNav` (`top-0`) |

---

## 4. General Studio Design Tokens (Main App Pages Outside ZeroEdits)

| Token | Class / Value | Usage |
| :--- | :--- | :--- |
| **Canvas Background** | `bg-neutral-950` or `#0a0a0c` | Deep cinematic backdrop |
| **Surface Layer 1** | `bg-neutral-900/90 border border-white/[0.07]` | Main cards, sidebar, inspector panels |
| **Surface Layer 2** | `bg-neutral-800/60 border border-white/[0.05]` | Nested groups, inputs, item cards |
| **Primary Text** | `text-neutral-100` | High-contrast readability |
| **Secondary Text** | `text-neutral-400` | Explanations, metadata, labels |
| **Accent Primary** | `text-amber-400`, `bg-amber-500` or `indigo-500` | Core CTA, active tool, selection |
| **Accent Success** | `text-emerald-400`, `bg-emerald-500/20` | Completed renders, positive balance |

---

## 5. Surgical Page Rebuild Protocol

1. **Preserve all state & contracts**: Keep existing props, callbacks, stores (`useAppStore`, `useReelsStore`), Supabase auth, upload handlers, and backend API routes (`/api/...`).
2. **Route via CLI**: Run `npx -y ui-skills categories` / `list` / `get <slug>` for the target view's domain.
3. **Distill & align brand**: Apply fetched `ui-skills` rules while strictly adhering to the surface's brand tokens (`#D5FF40` / `#00FF87` / `#0A0B0E` inside ZeroEdits).
4. **Verify**: Run build (`npx vite build --watch=false`) and confirm zero errors or visual collisions.
