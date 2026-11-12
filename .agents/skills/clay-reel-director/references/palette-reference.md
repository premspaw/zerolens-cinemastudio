# Palette reference

Contents: 1 Token list - 2 Shipped presets (exact values from the two sample reels) - 3 Moods - 4 Domain table (script -> hero, world, mood, seed colour) - 5 Contrast rules - 6 Worked examples

## 1. Tokens (every renderer reads these)

| Token | Used for |
|---|---|
| `sky_top`, `sky_bottom` | Vertical background gradient |
| `sun` | Soft sun disc + glow (top right, behind captions) |
| `hills_far`, `hills_mid`, `hills_near` | Clay hill blobs on the horizon (light to dark, front hills darkest) |
| `floor_light`, `floor_dark` | Ground ellipse radial gradient (centre y 560, rx 330, ry 110) |
| `hero_light`, `hero_mid`, `hero_dark` | Hero body gradient stops 0 / .55 / 1 |
| `secondary_light`, `secondary_dark` | Lids, handles, props attached to the hero |
| `block_light`, `block_dark` | Stackable pieces (tiers, bricks, tiles) |
| `accent`, `accent_stroke` | Pill behind the key word, and its outline |
| `highlight_word` | Coloured keyword inside subtitles |
| `text` | Always cream `#fff6e8` |
| `stroke` | Text outline, dark tint of the hero hue |
| `shadow` | Drop/contact shadow tint (hero hue, very dark) |
| `gold` | Finials and sparkles `#ffcf63` |

## 2. Shipped presets

### clay-honey (warm, hero amber)
sky `#f8e6d2` -> `#eec2a0` - floor `#e9bf9a` -> `#d49e76` - hero `#ffcf63` / `#f0a22c` / `#b86a10` - lid `#d9a779` -> `#9c6a44` - drips `#ffcf63` - cheeks and pill `#e8644a` - pill stroke `#8c2f1b` - highlight word `#ff7a5c` - text `#fff6e8` - stroke `#6b3f22` - shadow `#6b3f22`

### clay-hampi (warm sunset, hero granite)
sky `#f7d3ae` -> `#f0ab82` - sun `#ffe8be` - far hills `#e6b79f` -> `#cf9a85` - near hills `#d9a088` -> `#b27560` - big right hill `#cf957e` -> `#a96d59` - floor `#ecc99d` -> `#d7a979` - granite `#e6cbbb` / `#b38f7e` / `#7d5f52` (with dark `#5a423a` and light `#f5e1d2` speckles) - tier blocks `#ecd5c6` -> `#b39280` - doorway `#4e362e` - wedge `#8496a5` / `#a8b8c5` - mallet handle `#9c6a44`, head `#7d8c98` - gold `#ffcf63` - accent `#e8644a`, stroke `#6b3f22`

## 3. Moods (environment hue family)

| Mood | When | Sky | Floor |
|---|---|---|---|
| warm | default, food, heritage, money, sport, learning | peach to apricot | sand |
| cool | water, tech, calm, winter, health-clinical | mist blue to aqua | blue-grey |
| night | space, mystery, sleep, deep sea | indigo to violet | deep blue |
| fresh | plants, wellness, eco | pale green to lime | sage |
| pastel | mind, kids, beauty, love | pink to lilac | blush |

The environment hue is blended 22 % toward the hero hue so the world always feels related to the subject.

## 4. Domain table (default - the script may override)

| Domain | Hero object | World | Mood | Hero seed |
|---|---|---|---|---|
| Heritage, history, architecture (India) | Boulder / stone block, temple tower | Boulder hills, sunset | warm | `#b38f7e` |
| Food, ingredients, cooking | Jar, pot, fruit, mug | Kitchen counter | warm | honey `#f0a22c`, tomato `#d94a38`, matcha `#7fae5b`, coffee `#8a5a3c` |
| Health, body, medicine | Heart, tooth, pill, bottle | Clean lab shelf | fresh | `#5fb8a8` |
| Money, business, startup | Coin, piggy bank, briefcase | Desk | warm | `#f2c14e` |
| Space, science, physics | Planet, rocket, atom | Starfield hill | night | `#7b61ff` |
| Ocean, animals, nature | Wave, fish, leaf, tree | Shore | cool or fresh | `#3a9bd5`, `#4caf50` |
| Tech, AI, apps | Chip, phone, robot box | Desk glow | cool | `#5b7cfa` |
| Mind, psychology, relationships | Brain, speech bubble, heart | Pastel room | pastel | `#e58fb4` |
| Sport, fitness | Dumbbell, shoe, ball | Track | warm | `#4a90e2` (accent turns coral) |
| Education, language, books | Book, pencil, globe | Study table | warm | `#e0b04a` |
| Weather, climate | Cloud, sun, drop | Open field | cool | `#7ab6e8` |

If a script mixes domains, the **subject of the first sentence** decides the palette.

## 5. Contrast rules (palette.py enforces them)
- text vs stroke >= 9:1 (cream text must pop on any sky)
- text vs accent pill >= 3:1 (darkened automatically)
- hero vs floor >= 1.25 and hero vs sky >= 1.25
- Red/orange-red hero (hue within 18 degrees of coral): accent switches to teal `#2b9891`
- Night mood: stroke is near-black navy; sky stays below L 0.3 so cream text reads

## 6. Worked examples
- "Honey never spoils": amber hero `#f0a22c`, warm, coral accent -> clay-honey preset.
- "How Hampi was built": granite `#b38f7e`, warm sunset, coral accent -> clay-hampi preset.
- "Why the ocean is salty": hero `#3a9bd5` (a clay wave drop), mood cool, accent coral; floor blue-grey.
- "How black holes bend time": hero `#7b61ff` planet, mood night, accent coral, gold sparkles.
- "How the heart pumps": hero `#d94a38` heart, mood warm; accent flips to teal so the pill does not vanish into the red.
