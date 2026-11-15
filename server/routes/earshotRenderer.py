#!/usr/bin/env python3
"""
ZeroLens Earshot Soundtrack & SFX Renderer for Z Animator Video Generation.
Uses the 252-sound physical & procedural Earshot bank (`earshot.forge.bank`, `sfx`, `kit`)
to render frame-accurate, sync-aligned stereo soundtracks for generated reels.
"""
import base64
import io
import json
import os
import re
import sys
import traceback
import numpy as np
import soundfile as sf

# Ensure workspace root is on sys.path so `import earshot` always resolves
ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

BANK_VERSION = 'forge_v2r6+forge04r1+fit1+pluck1'

SR = 48000

# Pentatonic scale ladder for climbing UI pops, kalimba plucks, and mallet notes
PENTATONIC_NOTES = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6']
POP_NOTES = ['G4', 'A4', 'C5', 'D5', 'E5', 'G5']

# Template-specific sound palettes mapped to real Earshot bank IDs
FORMAT_SOUND_PALETTES = {
    'clay3d': {
        'preset': 'launch',
        'whoosh': 'whoosh_big/thump',
        'whoosh_fast': 'whoosh_fast/crisp',
        'hit': 'knock/wood',
        'land': 'pro_pop_in/round',
        'pop': 'ui_pop/soft',
        'bell': 'pluck/kalimba',
        'tick': 'fit/tick/domino',
        'riser': 'riser/dark',
    },
    'paperCut': {
        'preset': 'calm',
        'whoosh': 'swipe/paper',
        'whoosh_fast': 'fit/whoosh.short/bamboo_swish',
        'hit': 'tap/knuckle',
        'land': 'pro_pop_in/deep',
        'pop': 'ui_pop/soft',
        'bell': 'pluck/kalimba_soft',
        'tick': 'pro_tap/glass',
        'riser': 'riser/dark',
    },
    'paperCard': {
        'preset': 'calm',
        'whoosh': 'swipe/paper',
        'whoosh_fast': 'whoosh_fast/crisp',
        'hit': 'cut_hit/punch',
        'land': 'pro_pop_in/round',
        'pop': 'ui_pop/soft',
        'bell': 'pluck/kalimba',
        'tick': 'fit/click/floss_lid',
        'riser': 'riser/dark',
    },
    'blackNeon': {
        'preset': 'crisp',
        'whoosh': 'whoosh_fast/crisp',
        'whoosh_fast': 'swish/bright',
        'hit': 'pro_impact/short',
        'land': 'cut_hit/kick',
        'pop': 'pro_click/tink',
        'bell': 'notify/mid_tine',
        'tick': 'pro_hover_tick/ping',
        'riser': 'riser/dark',
    },
    'anime': {
        'preset': 'launch',
        'whoosh': 'whoosh_fast/whip',
        'whoosh_fast': 'swish/blade',
        'hit': 'cut_hit/punch',
        'land': 'cut_hit/kick',
        'pop': 'ui_pop/soft',
        'bell': 'mallet/glock',
        'tick': 'shutter/dslr',
        'riser': 'reverse_swell/dark',
    },
    'imageStory': {
        'preset': 'launch',
        'whoosh': 'whoosh_big/swell',
        'whoosh_fast': 'whoosh_fast/crisp',
        'hit': 'cut_hit/punch',
        'land': 'shutter/dslr',
        'pop': 'ui_pop/soft',
        'bell': 'pluck/kalimba',
        'tick': 'tap/finger',
        'riser': 'riser/dark',
    },
    'default': {
        'preset': 'launch',
        'whoosh': 'whoosh_fast/crisp',
        'whoosh_fast': 'swish/bright',
        'hit': 'cut_hit/punch',
        'land': 'pro_pop_in/round',
        'pop': 'ui_pop/soft',
        'bell': 'pluck/kalimba',
        'tick': 'fit/click/floss_lid',
        'riser': 'riser/dark',
    },
}

# Remaining templates reuse the closest-matching sonic world
FORMAT_SOUND_PALETTES['glass'] = {**FORMAT_SOUND_PALETTES['default'], 'preset': 'calm', 'pop': 'pro_click/tink', 'bell': 'notify/mid_tine', 'tick': 'pro_tap/glass'}
FORMAT_SOUND_PALETTES['minimal'] = {**FORMAT_SOUND_PALETTES['paperCard'], 'preset': 'minimal'}
FORMAT_SOUND_PALETTES['procedural'] = {**FORMAT_SOUND_PALETTES['blackNeon']}
FORMAT_SOUND_PALETTES['cutout'] = {**FORMAT_SOUND_PALETTES['anime'], 'preset': 'crisp'}
FORMAT_SOUND_PALETTES['storyExplainer'] = {**FORMAT_SOUND_PALETTES['anime'], 'preset': 'crisp'}
FORMAT_SOUND_PALETTES['yappingStory'] = {**FORMAT_SOUND_PALETTES['default'], 'preset': 'crisp', 'whoosh_fast': 'whoosh_fast/crisp', 'pop': 'ui_pop/soft', 'tick': 'fit/click/floss_lid', 'riser': 'riser/dark'}
FORMAT_SOUND_PALETTES['gallery'] = {**FORMAT_SOUND_PALETTES['imageStory']}

# In-process + on-disk render cache so Earshot bank takes load in <1ms
_RENDER_CACHE = {}
CACHE_DIR = os.path.join(ROOT_DIR, 'data', 'z-animator', 'sfx', 'bank-cache')


def render_cached(sound_id, seed=None, dur=None, apex=None, pitch=None, peak_db=-1.5):
    key = (sound_id, seed, dur, apex, pitch, peak_db)
    if key in _RENDER_CACHE:
        return _RENDER_CACHE[key]

    os.makedirs(CACHE_DIR, exist_ok=True)
    safe_name = f"{sound_id.replace('/', '__')}_s{seed}_d{dur}_a{apex}_p{pitch}_pk{peak_db}".replace('.', '_')
    npy_path = os.path.join(CACHE_DIR, f"{safe_name}.npy")
    meta_path = os.path.join(CACHE_DIR, f"{safe_name}.json")

    if os.path.exists(npy_path) and os.path.exists(meta_path):
        try:
            y = np.load(npy_path)
            with open(meta_path, 'r', encoding='utf-8') as fh:
                meta = json.load(fh)
            _RENDER_CACHE[key] = (y, meta)
            return y, meta
        except Exception:
            pass

    from earshot.forge import bank
    try:
        y, meta = bank.render(
            sound_id,
            seed=seed,
            dur=dur,
            apex=apex,
            pitch=pitch,
            peak_db=peak_db,
            checks=False,
        )
    except Exception:
        # Fallback without optional knobs if a specific sound refuses pitch/dur/apex
        y, meta = bank.render(sound_id, seed=seed, peak_db=peak_db, checks=False)
    y = np.asarray(y, dtype=np.float32)
    if y.ndim == 1:
        y = np.stack([y, y], axis=1)

    try:
        np.save(npy_path, y)
        with open(meta_path, 'w', encoding='utf-8') as fh:
            json.dump(meta, fh)
    except Exception:
        pass

    _RENDER_CACHE[key] = (y, meta)
    return y, meta


def place_stereo(mix_buf, sample_stereo, cue_time_s, align_point_s=0.0, offset_ms=0.0, gain_db=0.0, pan=0.0):
    """Place a stereo take onto mix_buf so its `align_point_s` lands at `cue_time_s + offset_ms/1000`."""
    if sample_stereo is None:
        return
    sample_stereo = np.asarray(sample_stereo, dtype=np.float64)
    if sample_stereo.ndim == 1:
        sample_stereo = np.column_stack([sample_stereo, sample_stereo])
    start_s = cue_time_s + (offset_ms / 1000.0) - align_point_s
    start_idx = int(round(start_s * SR))
    gain = 10.0 ** (gain_db / 20.0)
    pan = float(np.clip(pan, -0.65, 0.65))
    g_l = gain * np.sqrt(0.5 * (1.0 - pan)) * np.sqrt(2.0)
    g_r = gain * np.sqrt(0.5 * (1.0 + pan)) * np.sqrt(2.0)

    n_mix = mix_buf.shape[0]
    n_smp = sample_stereo.shape[0]

    src_start = 0
    dst_start = start_idx
    if dst_start < 0:
        src_start = -dst_start
        dst_start = 0
    if dst_start >= n_mix or src_start >= n_smp:
        return

    length = min(n_smp - src_start, n_mix - dst_start)
    if length <= 0:
        return

    seg = sample_stereo[src_start:src_start + length]
    mix_buf[dst_start:dst_start + length, 0] += seg[:, 0] * g_l
    mix_buf[dst_start:dst_start + length, 1] += seg[:, 1] * g_r


def get_all_bank_ids():
    """Retrieve all valid sound IDs directly from Earshot bank."""
    try:
        from earshot.forge import bank
        return {s['id'] for s in bank.list_sounds()}
    except Exception:
        return set()

ALL_BANK_IDS = get_all_bank_ids()

# Comprehensive physical and modal action mapping across all Earshot bank categories
SEMANTIC_ACTION_RULES = [
    # 1. Nature, weather, water, ocean, flight, wind, fire (highest priority for physical worlds)
    (r'\b(water|drop|drip|rainfall|ocean|river|stream|sea|waves|wave|tide|lake|splash|pour|liquid|coffee|tea|drink|fluid|underwater)\b', 'drip/drop'),
    (r'\b(bubble|bloop|fizz|carbonated|foam|soap|boiling)\b', 'drip/bubble'),
    (r'\b(wind|gust|gale|storm|tornado|hurricane|air flow|wings|airborne)\b', 'whoosh_big/gust'),
    (r'\b(fire|flame|burn|blaze|ember|spark|torch|bonfire|heat|cook|kitchen|sun|inferno|lava)\b', 'tap/knuckle'),

    # 2. Heavy impacts, explosions, leaps, slams, collisions, combat, weaponry
    (r'\b(explosion|explode|blast|bomb|detonate|boom|dynamite|grenade|thunder|lightning)\b', 'impact/blast'),
    (r'\b(earthquake|meteor|boulder|crush|smash|heavy impact|slam|shatter|collapse|crack|quake|break|rock|ground|leap|land|landing|giant|colossal|titan)\b', 'impact/deep'),
    (r'\b(sword|blade|slice|slash|katana|knife|cut|razor|sheath|dagger|weapon|spear|arrow|trident)\b', 'swish/blade'),
    (r'\b(punch|kick|fight|hit|strike|knockout|tackle|clash|boxing|martial|warrior|battle)\b', 'cut_hit/punch'),
    (r'\b(metal|iron|steel|armor|anvil|hammer|chain|shield|weapon clash|mace|gada|crown)\b', 'impact/metal'),
    (r'\b(whip|swing|swoosh|fast swipe|dash|sprint|zoom|fly by|rush|jet|launch)\b', 'whoosh_fast/whip'),
    (r'\b(swish|stick|cane|flick|brush)\b', 'swish/bright'),
    (r'\b(sub drop|808|bass drop|deep rumble|earth rumble|sub bass|shockwave|gravity|black hole|void|abyss)\b', 'sub_drop/808'),
    (r'\b(heartbeat|pulse|tension|danger|anxiety|ominous|threat|fear|panic|nervous|warning)\b', 'cut_hit/kick'),

    # 3. Celestial/aura/energy & coins (physical air/energy swells instead of musical chords)
    (r'\b(shimmer|sparkle|twinkle|glitter|starlight|radiant|glow|shine|divine|god|hanuman|celestial|aura|halo|cosmic|sacred)\b', 'whoosh_big/swell'),
    (r'\b(money|coin|coins|cash|dollar|wealth|treasure|rich|revenue|profit|bank|crypto|bitcoin|invest|cost|price|\$)\b', 'pro_tap/glass'),
    (r'\b(car|drive|driving|vehicle|engine|motor|road|highway|wheels|tire|drift|accelerate)\b', 'whoosh_fast/whip'),
    (r'\b(logo|brand|cinematic intro|bloom)\b', 'whoosh_big/swell'),

    # 4. Tech, computers, typing, photography, electronics
    (r'\b(code|coding|keyboard|type|typing|terminal|command|script|developer|program|software)\b', 'typing_key/clicky'),
    (r'\b(laptop|keys|mechanical keyboard|texting|chatting|messaging)\b', 'typing_key/thock'),
    (r'\b(glitch|matrix|bug|corrupt|distortion|cyber|pixel|error|static|hologram|hacker)\b', 'glitch/burst'),
    (r'\b(camera|photo|shutter|picture|snapshot|lens|dslr|flash|portrait|capture|film)\b', 'shutter/dslr'),
    (r'\b(toggle|switch|flip|turn on|turn off|lever|button)\b', 'toggle/rocker'),
    (r'\b(mouse click|click|select|press|cursor)\b', 'pro_click/mouse'),

    # 5. Tactile crafts, paper, books, clay, wood, glass
    (r'\b(paper|book|page|scroll|letter|read|turn page|envelope|diary|document|origami)\b', 'swipe/paper'),
    (r'\b(clay|plasticine|sculpt|mold|craft|dough|tactile|stop motion|squish|playdough)\b', 'knock/wood'),
    (r'\b(wood|knock|table|desk|door|counter|wooden|plank|bamboo)\b', 'knock/wood'),
    (r'\b(glass|crystal|delicate|fragile|window|mirror|ice)\b', 'pro_tap/glass'),

    # 6. UI pops, badges, notifications, timers (only when explicitly requested)
    (r'\b(bubble pop|ui pop|notification badge)\b', 'pro_pop_in/round'),
    (r'\b(bell|notification|ding|alert|chime|ping)\b', 'notify/m1'),
    (r'\b(tick|clock|timer|second|countdown|stopwatch|meter|gauge)\b', 'hover_tick/ping'),

    # 7. Cinematic transitions, builds, and falls
    (r'\b(riser|build up|escalate|crescendo|climax build|tension rising)\b', 'riser/dark'),
    (r'\b(whoosh|transition|pass|zoom out|morph|slide|pan)\b', 'whoosh_fast/crisp'),
    (r'\b(reverse swell|incoming|pre-impact|breathe in|inhale|anticipation)\b', 'reverse_swell/dark'),
    (r'\b(downlifter|settle|calm down|fade out|wind down|release)\b', 'downlifter/sub_sink'),
]

# Sibling alternatives within the same sound family to prevent consecutive repeats (pure physical SFX only, zero musical instruments)
SOUND_FAMILY_VARIANTS = {
    'whoosh': ['whoosh_big/gust', 'whoosh_fast/whip', 'swish/blade', 'swish/bright', 'whoosh_big/swell'],
    'impact': ['impact/deep', 'impact/blast', 'cut_hit/punch', 'impact/metal', 'sub_drop/808', 'cut_hit/kick'],
    'ui': ['shutter/dslr', 'typing_key/clicky', 'glitch/burst', 'hover_tick/ping', 'toggle/rocker'],
    'foley': ['drip/drop', 'drip/bubble', 'tap/knuckle', 'swipe/paper', 'knock/wood', 'pro_tap/glass'],
}

MUSICAL_BLOCKLIST = {
    'pluck/kalimba',
    'pluck/kalimba_soft',
    'mallet/glock',
    'mallet/marimba',
    'shimmer/m1',
    'logo_sting/spark',
    'notify/m1',
    'notify/mid_tine',
}


def pick_alternative_sound(sound_id, palette):
    """When a sound would otherwise repeat, pick an alternative in the same category."""
    cat = sound_id.split('/')[0] if '/' in sound_id else 'whoosh'
    for fam_key, fam_list in SOUND_FAMILY_VARIANTS.items():
        if any(v.startswith(cat) or cat in v for v in fam_list):
            for cand in fam_list:
                if cand != sound_id:
                    return cand
    return palette.get('whoosh_fast', 'whoosh_fast/whip')


def infer_all_scene_sound_ids(text, palette, max_cues=3):
    """Extract up to `max_cues` distinct story-matched physical sound effect IDs from scene text."""
    t = str(text or '').strip()
    if not t:
        return []
    tl = t.lower()
    import re
    found = []
    for pattern, sound_id in SEMANTIC_ACTION_RULES:
        if sound_id in MUSICAL_BLOCKLIST:
            continue
        if re.search(pattern, tl) and sound_id not in found:
            found.append(sound_id)
            if len(found) >= max_cues:
                break
    return found


def infer_custom_sound_id(text, palette):
    """Map natural language, action description, or explicit soundId to a valid physical Earshot sound ID (never musical chords)."""
    t = str(text or '').strip()
    if not t:
        return None
    tl = t.lower()

    # 1. Direct valid bank sound ID check (excluding musical mallets/kalimba/chords)
    cleaned = tl.replace('_', '/')
    if cleaned in ALL_BANK_IDS and cleaned not in MUSICAL_BLOCKLIST:
        return cleaned
    if tl in ALL_BANK_IDS and tl not in MUSICAL_BLOCKLIST:
        return tl

    for bank_id in ALL_BANK_IDS:
        if bank_id in MUSICAL_BLOCKLIST:
            continue
        if bank_id in tl or bank_id.replace('/', '_') in tl:
            return bank_id

    # 2. Check comprehensive semantic action rules
    import re
    for pattern, sound_id in SEMANTIC_ACTION_RULES:
        if sound_id not in MUSICAL_BLOCKLIST and re.search(pattern, tl):
            return sound_id

    # 3. Category prefixes (physical foley only)
    if 'shutter' in tl or 'camera' in tl:
        return 'shutter/dslr'
    if 'type' in tl or 'key' in tl:
        return 'typing_key/clicky'
    if 'paper' in tl or 'page' in tl:
        return 'swipe/paper'
    if 'knock' in tl or 'wood' in tl:
        return 'knock/wood'
    if 'water' in tl or 'drip' in tl or 'ocean' in tl or 'splash' in tl:
        return 'drip/drop'
    if 'glass' in tl:
        return 'pro_tap/glass'
    if 'riser' in tl:
        return palette.get('riser', 'riser/dark')
    if 'whoosh' in tl or 'wind' in tl or 'fly' in tl:
        return 'whoosh_big/gust'
    if 'pop' in tl:
        return 'pro_pop_in/round'
    if 'hit' in tl or 'impact' in tl or 'thud' in tl:
        return 'impact/deep'

    return None


def _cue_seed(sound_id, cue_time=0.0, extra=''):
    """Deterministic per-cue seed (Pipeline A A7): same sound + time + context
    always renders the identical waveform, so exports are reproducible."""
    import hashlib
    digest = hashlib.sha256(f"{sound_id}|{round(float(cue_time or 0), 3)}|{extra}".encode('utf-8')).digest()
    return int.from_bytes(digest[:4], 'little') % 2_000_000_000


def snap_frame_30(t_sec):
    """Snap any cue timestamp to the nearest 30fps frame boundary (round(t*30)/30)."""
    return round(float(t_sec or 0.0) * 30.0) / 30.0


def synthesize_clay_cue(cue_name, stack_idx=0, seed=42):
    """Pipeline A §4 Canonical Clay Procedural Sound Cues (48 kHz mono):
      - pop:     rising tone 520->900 Hz, 0.12 s
      - thud:    falling 150->45 Hz, 0.30 s; pitch rises per stacked piece
      - whoosh:  band-passed noise sweep 300->1800 Hz, 0.25 s
      - tick:    short 1100 Hz click, 0.035 s
      - crack:   sharp transient + 2400 Hz decay, 0.18 s
      - burst:   bright chord (523, 659, 784, 1046 Hz), 0.35 s
      - counter: rapid rising ticks over 0.45 s
      - boing:   pitch-bent spring 280->520->380 Hz, 0.28 s
      - sparkle: 3-note rising chime (1046, 1318, 1568 Hz), 0.30 s
    """
    c = str(cue_name or 'pop').lower().strip()
    rng = np.random.default_rng(int(seed) & 0x7FFFFFFF)

    if c == 'pop':
        dur = 0.12
        t = np.linspace(0.0, dur, int(round(dur * SR)), endpoint=False)
        f = 520.0 + (900.0 - 520.0) * (t / dur) ** 0.75
        phase = 2.0 * np.pi * np.cumsum(f) / SR
        env = np.sin(np.pi * (t / dur)) * np.exp(-t * 14.0)
        sig = np.sin(phase) * env
        return sig * 0.85, {'dur_s': dur, 'onset_s': 0.01}

    if c == 'thud':
        dur = 0.30
        t = np.linspace(0.0, dur, int(round(dur * SR)), endpoint=False)
        pitch_mult = 2.0 ** (min(6, max(0, int(stack_idx))) * 1.5 / 12.0)
        f = (45.0 + (150.0 - 45.0) * np.exp(-t * 16.0)) * pitch_mult
        phase = 2.0 * np.pi * np.cumsum(f) / SR
        env = np.exp(-t * 11.5)
        click = rng.normal(0.0, 0.25, len(t)) * np.exp(-t * 95.0)
        sig = (np.sin(phase) * env + click) * 0.92
        return sig, {'dur_s': dur, 'onset_s': 0.008}

    if c == 'whoosh':
        dur = 0.25
        n = int(round(dur * SR))
        t = np.linspace(0.0, dur, n, endpoint=False)
        noise = rng.normal(0.0, 1.0, n)
        f_sweep = 300.0 + (1800.0 - 300.0) * np.sin(np.pi * (t / dur))
        carrier = np.sin(2.0 * np.pi * np.cumsum(f_sweep) / SR)
        env = np.sin(np.pi * (t / dur)) ** 1.4
        sig = (0.55 * noise * carrier + 0.35 * carrier) * env
        return sig * 0.78, {'dur_s': dur, 'onset_s': 0.08}

    if c == 'tick':
        dur = 0.035
        t = np.linspace(0.0, dur, int(round(dur * SR)), endpoint=False)
        env = np.exp(-t * 120.0)
        sig = (np.sin(2.0 * np.pi * 1100.0 * t) + 0.4 * np.sin(2.0 * np.pi * 2350.0 * t)) * env
        return sig * 0.80, {'dur_s': dur, 'onset_s': 0.002}

    if c == 'crack':
        dur = 0.18
        n = int(round(dur * SR))
        t = np.linspace(0.0, dur, n, endpoint=False)
        transient = rng.normal(0.0, 1.0, n) * np.exp(-t * 85.0)
        ring = np.sin(2.0 * np.pi * 2400.0 * t) * np.exp(-t * 28.0)
        sig = (0.65 * transient + 0.55 * ring)
        return sig * 0.85, {'dur_s': dur, 'onset_s': 0.004}

    if c == 'burst':
        dur = 0.35
        t = np.linspace(0.0, dur, int(round(dur * SR)), endpoint=False)
        env = (1.0 - np.exp(-t * 110.0)) * np.exp(-t * 7.5)
        freqs = (523.25, 659.25, 783.99, 1046.50)
        chord = sum(np.sin(2.0 * np.pi * f * t) for f in freqs) / len(freqs)
        sig = chord * env
        return sig * 0.85, {'dur_s': dur, 'onset_s': 0.012}

    if c == 'counter':
        dur = 0.42
        n = int(round(dur * SR))
        sig = np.zeros(n, dtype=np.float64)
        steps = 7
        for k in range(steps):
            st = int((k / steps) * (n - int(0.03 * SR)))
            ln = int(0.028 * SR)
            tk = np.linspace(0.0, 0.028, ln, endpoint=False)
            fk = 750.0 + k * 95.0
            sig[st:st + ln] += np.sin(2.0 * np.pi * fk * tk) * np.exp(-tk * 130.0)
        return sig * 0.82, {'dur_s': dur, 'onset_s': 0.01}

    if c == 'boing':
        dur = 0.28
        t = np.linspace(0.0, dur, int(round(dur * SR)), endpoint=False)
        f = 280.0 + 240.0 * np.sin(np.pi * (t / dur)) + 55.0 * np.sin(2.0 * np.pi * 16.0 * t)
        phase = 2.0 * np.pi * np.cumsum(f) / SR
        env = np.exp(-t * 8.5)
        sig = (np.sin(phase) + 0.3 * np.sin(2.0 * phase)) * env
        return sig * 0.84, {'dur_s': dur, 'onset_s': 0.015}

    if c == 'sparkle':
        dur = 0.30
        n = int(round(dur * SR))
        sig = np.zeros(n, dtype=np.float64)
        notes = [(0.0, 1046.5), (0.07, 1318.5), (0.14, 1568.0)]
        for offset_s, fn in notes:
            st = int(offset_s * SR)
            ln = n - st
            if ln <= 0:
                continue
            tn = np.linspace(0.0, ln / SR, ln, endpoint=False)
            sig[st:] += np.sin(2.0 * np.pi * fn * tn) * np.exp(-tn * 14.0) * 0.45
        return sig * 0.86, {'dur_s': dur, 'onset_s': 0.01}

    return None, None


def synthesize_world_ambience(world_name, duration, seed=42):
    """Continuous world room-tone ambience (amb_<world>) at -24 dB."""
    n = int(round(duration * SR))
    t = np.arange(n, dtype=np.float64) / SR
    w = str(world_name or 'studio').lower()
    rng = np.random.default_rng(int(seed) & 0x7FFFFFFF)
    noise = rng.normal(0.0, 0.15, n)
    # Simple 1-pole lowpass on noise for warm room air
    air = np.zeros(n, dtype=np.float64)
    alpha = 0.035 if 'space' in w or 'quarry' in w else 0.08
    acc = 0.0
    for i in range(n):
        acc = (1.0 - alpha) * acc + alpha * noise[i]
        air[i] = acc

    base_freq = 110.0 if 'space' in w else (146.8 if 'ocean' in w or 'forest' in w else 130.8)
    pad = 0.5 * np.sin(2.0 * np.pi * base_freq * t) + 0.3 * np.sin(2.0 * np.pi * base_freq * 1.5 * t + 0.6)
    fade = np.minimum(1.0, np.minimum(t / 0.35, np.maximum(0.0, (duration - t) / 0.4)))
    mono = (0.45 * pad + 0.55 * air) * fade
    gain = 10.0 ** (-24.0 / 20.0)
    return mono * gain


def synthesize_template_bed(fmt_name, duration, seed=42):
    """Template-adaptive background bed (-26 dB, faded out over last 0.4 s).
    Only clay3d uses the warm marimba timbre; every other template uses its own
    authentic sonic texture so templates never sound identical."""
    n = int(round(duration * SR))
    t_axis = np.arange(n, dtype=np.float64) / SR
    fade_in = np.minimum(1.0, t_axis / 0.35)
    fade_out = np.minimum(1.0, np.maximum(0.0, (duration - t_axis) / 0.40))
    envelope = fade_in * fade_out
    fmt = str(fmt_name or 'default')

    if fmt == 'clay3d':
        bed_l = np.zeros(n, dtype=np.float64)
        bed_r = np.zeros(n, dtype=np.float64)
        scale = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25]
        pattern = [0, 2, 3, 4, 2, 5, 3, 1]
        step_s = 0.45
        note_dur = 0.28
        note_len = int(round(note_dur * SR))
        t_note = np.linspace(0.0, note_dur, note_len, endpoint=False)
        env_note = (1.0 - np.exp(-t_note * 160.0)) * np.exp(-t_note * 11.5)
        step_idx = 0
        cur_t = 0.0
        offset = int(seed) % len(pattern)
        while cur_t < duration - 0.08:
            freq = scale[pattern[(step_idx + offset) % len(pattern)]]
            strike = (np.sin(2.0 * np.pi * freq * t_note) + 0.25 * np.sin(2.0 * np.pi * (freq * 4.0) * t_note) * np.exp(-t_note * 35.0)) * env_note
            st = int(round(cur_t * SR))
            ed = min(n, st + note_len)
            seg = strike[:ed - st]
            pan = -0.2 if (step_idx % 2 == 0) else 0.2
            bed_l[st:ed] += seg * (0.5 * (1.0 - pan))
            bed_r[st:ed] += seg * (0.5 * (1.0 + pan))
            cur_t += step_s
            step_idx += 1
        gain = 10.0 ** (-25.0 / 20.0)
        return np.column_stack([bed_l * envelope * gain, bed_r * envelope * gain]), 'clay_marimba_bed'

    # Distinct root frequencies & harmonic structures per template
    TEMPLATE_BED_PROFILES = {
        'anime': (73.42, [1.0, 1.5, 2.0, 3.0], 0.45, 'anime_sakuga_aura'),
        'blackNeon': (65.41, [1.0, 1.498, 2.0, 2.5], 0.30, 'neon_cyber_drone'),
        'procedural': (82.41, [1.0, 1.618, 2.0, 2.618], 0.22, 'procedural_harmonic_drone'),
        'paperCut': (196.00, [1.0, 1.25, 1.5], 0.15, 'papercut_acoustic_air'),
        'paperCard': (174.61, [1.0, 1.25, 1.5, 1.875], 0.18, 'editorial_warm_pad'),
        'glass': (220.00, [1.0, 1.5, 2.0, 3.0], 0.14, 'glass_spatial_pad'),
        'cutout': (98.00, [1.0, 1.5, 2.0], 0.35, 'cutout_studio_pulse'),
        'minimal': (146.83, [1.0, 1.5], 0.10, 'minimal_sine_bed'),
    }
    f0, harmonics, mod_rate, bed_label = TEMPLATE_BED_PROFILES.get(
        fmt, (110.0 + (seed % 20), [1.0, 1.5, 2.0], 0.15, f'{fmt}_atmosphere_bed')
    )
    sig_l = np.zeros(n, dtype=np.float64)
    sig_r = np.zeros(n, dtype=np.float64)
    for idx_h, mult in enumerate(harmonics):
        amp = 1.0 / (idx_h + 1.0)
        detune = 0.35 * idx_h
        sig_l += amp * np.sin(2.0 * np.pi * (f0 * mult) * t_axis + idx_h * 0.7)
        sig_r += amp * np.sin(2.0 * np.pi * (f0 * mult + detune) * t_axis + idx_h * 1.1)
    norm_div = max(1.0, sum(1.0 / (i + 1.0) for i in range(len(harmonics))))
    lfo = 0.82 + 0.18 * np.sin(2.0 * np.pi * mod_rate * t_axis)
    gain = 10.0 ** (-27.0 / 20.0)
    sig_l = (sig_l / norm_div) * lfo * envelope * gain
    sig_r = (sig_r / norm_div) * lfo * envelope * gain
    return np.column_stack([sig_l, sig_r]), bed_label


def normalize_to_lufs_14(stereo_mix, target_lufs=-14.0, true_peak_db=-1.5, max_boost_db=2.0):
    """Normalize active SFX mix to target LUFS with true-peak ceiling, capping upward boost
    so subtle quiet foley is never artificially amplified over narration.
    """
    ceiling = 10.0 ** (true_peak_db / 20.0)  # ~0.8414 for -1.5 dBTP
    sig = np.array(stereo_mix, dtype=np.float64, copy=True)

    for _ in range(4):
        active_mask = np.abs(sig) > 1e-3
        active_samples = sig[active_mask] if np.any(active_mask) else sig
        rms = float(np.sqrt(np.mean(np.square(active_samples)) + 1e-12))
        cur_lufs = 20.0 * np.log10(rms + 1e-12) - 0.691
        gain_db = np.clip(target_lufs - cur_lufs, -18.0, max_boost_db)
        sig = sig * (10.0 ** (gain_db / 20.0))
        knee = 0.72 * ceiling
        abs_s = np.abs(sig)
        over = abs_s > knee
        if np.any(over):
            sign = np.sign(sig[over])
            excess = (abs_s[over] - knee) / max(1e-6, (ceiling - knee))
            sig[over] = sign * (knee + (ceiling - knee) * np.tanh(excess))
        sig = np.clip(sig, -ceiling, ceiling)

    active_mask = np.abs(sig) > 1e-3
    active_samples = sig[active_mask] if np.any(active_mask) else sig
    final_rms = float(np.sqrt(np.mean(np.square(active_samples)) + 1e-12))
    final_lufs = float(20.0 * np.log10(final_rms + 1e-12) - 0.691)
    final_tp = float(20.0 * np.log10(max(1e-9, float(np.max(np.abs(sig))))))
    return sig, round(final_lufs, 2), round(final_tp, 2)


CLAY_TO_PHYSICAL_BANK = {
    'whoosh': 'whoosh_big/gust',
    'thud': 'impact/deep',
    'pop': 'pro_pop_in/round',
    'tick': 'hover_tick/ping',
    'crack': 'tap/knuckle',
    'burst': 'impact/blast',
    'counter': 'typing_key/clicky',
    'boing': 'cut_hit/kick',
    'sparkle': 'whoosh_big/swell',
}


TALKING_HEAD_FORMATS = {'studioEdit', 'scriptRoom', 'talkingHead', 'talking-head', 'podcast', 'interview', 'hormozi', 'yapping', 'yappingStory'}


def resolve_sound_mode(payload):
    """'talkingHead' (a voice carries the video: sparse UI/graphic SFX ducked under speech, no environment
    beds) or 'animation' (the picture carries it: real environment + action foley + moment SFX)."""
    explicit = str(payload.get('mode') or '').strip()
    if explicit in ('talkingHead', 'animation'):
        return explicit
    return 'talkingHead' if str(payload.get('format') or '') in TALKING_HEAD_FORMATS else 'animation'


# Continuous environment/action foley is laid ONLY when the scene itself
# demands an ambience (rain, ocean, wind, fire, crowd...). Laying it under
# every beat is what made SFX tracks sound continuous and loud.
AMBIENCE_DEMAND_RE = re.compile(
    r'\b(rain|raindrop|drizzle|downpour|monsoon|ocean|sea\b|waves?|river|waterfall|wind|storm|thunder|'
    r'forest|jungle|birds?|crowd|market|street|traffic|city|cafe|restaurant|kitchen|fire|flame|campfire|'
    r'room tone|ambience|ambient|background (?:noise|sound)|night crickets|crickets)\b',
    re.IGNORECASE,
)


def _kit_cue_out(info, beat_idx, role):
    t = snap_frame_30(info['moment_s'])
    return {
        't': t, 'time': t, 'cue': f"sfxkit:{info['id']}", 'sound': info['id'], 'role': role,
        'source': 'wyzowl/sfx-kit', 'license': info['license'], 'gain_db': info['gain_db'],
        'sync_at': info['sync_at'], 'dur_s': info['dur_s'], 'beatIndex': beat_idx,
    }


def _talking_head_kit_cues(mix, beats, duration):
    """Talking head: the voice is the star. Per beat, 1 moment sound (2 for beats >= 5 s) chosen from what is
    SAID (numbers -> count-up, money -> till, mistake -> knock, list item -> pop ...), a soft swish on cuts,
    every sound ducked by its own under_voiceover_db, and nothing that the kit marks 'On top of speech'."""
    try:
        from server.routes import sfxKitLibrary as sfx_kit
    except Exception:
        import sfxKitLibrary as sfx_kit
    out, last_ids = [], []
    n = max(1, len(beats))
    for idx, beat in enumerate(beats):
        if not isinstance(beat, dict):
            continue
        b_start = float(beat.get('start', idx * duration / n))
        b_end = float(beat.get('end', (idx + 1) * duration / n))
        b_dur = max(0.6, b_end - b_start)
        has_explicit = isinstance(beat.get('sfxCues'), list)
        if has_explicit and len(beat.get('sfxCues')) == 0:
            # Explicit silence: honor intentional []
            continue

        cues = [c for c in (beat.get('sfxCues') or []) if isinstance(c, dict)]
        sound_txt = beat.get('sound') if isinstance(beat.get('sound'), str) else ''
        text = ' '.join(str(x or '') for x in (
            beat.get('script'), beat.get('headline'), beat.get('text'), beat.get('visualDesc'), sound_txt,
            ' '.join(f"{c.get('query', '')} {c.get('category', '')}" for c in cues),
        ))

        # Transition whoosh disabled: keep cuts quiet unless the scene specifically demands an action cue
        picks = []
        # Explicit user / planned cues win
        for c in cues[:2]:
            q = f"{c.get('query', '')} {c.get('category', '')} {c.get('reason', '')}"
            found = sfx_kit.search(q, mode='talkingHead', top=1, exclude_ids=last_ids)
            if found:
                off = c.get('offsetSec')
                moment = b_start + float(off) if isinstance(off, (int, float)) else b_start + min(b_dur * 0.35, 1.6)
                picks.append((found[0], moment))
        if not picks and not has_explicit:
            # Fallback only when sfxCues was completely omitted/missing
            picks = sfx_kit.plan_beat_cues(text, b_start, b_dur, mode='talkingHead', last_ids=last_ids, max_cues=1)
        for s, moment in picks:
            moment = min(b_end - 0.05, max(b_start, moment))
            out.append(_kit_cue_out(sfx_kit.place(mix, s, snap_frame_30(moment), gain_db=-14.0, voiceover=True,
                                                  max_len_s=max(0.4, b_end - moment)), idx, 'sfxkit_moment'))
            last_ids = [s['id']]
    return out


def build_video_soundtrack(payload):
    duration = float(np.clip(float(payload.get('duration') or 15.0), 3.0, 90.0))
    fmt = str(payload.get('format') or 'default')
    palette = FORMAT_SOUND_PALETTES.get(fmt, FORMAT_SOUND_PALETTES['default'])
    beats = payload.get('beats') or []
    explicit_cues = payload.get('cues') if isinstance(payload.get('cues'), list) else []

    n_samples = int(round(duration * SR))
    mix = np.zeros((n_samples, 2), dtype=np.float64)
    cues_out = []

    CLAY_CUE_NAMES = {'pop', 'thud', 'whoosh', 'tick', 'crack', 'burst', 'counter', 'boing', 'sparkle'}

    # Pure SFX mode (zero background music / zero synth pads)
    # Powered by WordPress Openverse real licensed recordings + Earshot best-window trimming + physical transients
    try:
        from server.routes import openverseSfxEngine as ov_engine
    except Exception:
        import openverseSfxEngine as ov_engine
    try:
        from server.routes import sfxKitLibrary as sfx_kit
    except Exception:
        import sfxKitLibrary as sfx_kit

    mode = resolve_sound_mode(payload)
    has_voice = bool(payload.get('voPath')) or bool(payload.get('voiceEnabled')) or (mode == 'talkingHead')
    env_gain_db = -21.0 if has_voice else -12.0
    act_gain_db = -17.0 if has_voice else -8.0
    moment_gain_db = -14.0 if has_voice else -5.0

    if explicit_cues:
        # Even when explicit cues are passed, lay down real environmental foley from the story topic/beats first
        global_context = ' '.join([
            str(payload.get('topic') or ''),
            str(payload.get('prompt') or ''),
            ' '.join(
                f"{b.get('headline', '')} {b.get('script', '')} {b.get('visualDesc', '')}"
                for b in beats if isinstance(b, dict)
            ),
            ' '.join(str(c.get('cue') or c.get('soundId') or c.get('query') or '') for c in explicit_cues if isinstance(c, dict)),
        ]).strip()
        if global_context and AMBIENCE_DEMAND_RE.search(global_context):
            ov_plan = ov_engine.extract_scene_openverse_queries(global_context)
            env_clip, env_meta = ov_engine.fetch_real_openverse_clip(
                ov_plan['env_query'], target_dur_s=duration, fade_in_s=0.18, fade_out_s=0.25
            )
            if env_clip is None:
                env_clip, env_meta = ov_engine.synthesize_continuous_foley(
                    ov_plan['env_fallback'], duration_s=duration, seed=_cue_seed(ov_plan['env_query'], 0.0, fmt)
                )
            if env_clip is not None:
                place_stereo(mix, env_clip, cue_time_s=0.0, align_point_s=0.0, offset_ms=0.0, gain_db=-22.0, pan=0.0)
                cues_out.append({
                    't': 0.0,
                    'time': 0.0,
                    'cue': f"openverse:{ov_plan['env_query']}",
                    'sound': env_meta.get('title') or ov_plan['env_query'],
                    'source': env_meta.get('source', 'openverse'),
                    'license': env_meta.get('license'),
                    'url': env_meta.get('url'),
                    'gain': 0.78,
                    'role': 'openverse_env_foley',
                    'dur_s': env_meta.get('dur_s', duration),
                    'beatIndex': 0,
                })

            if ov_plan['action_query'] and ov_plan['action_query'] != ov_plan['env_query']:
                act_dur = min(duration, max(2.2, duration * 0.85))
                act_clip, act_meta = ov_engine.fetch_real_openverse_clip(
                    ov_plan['action_query'], target_dur_s=act_dur, fade_in_s=0.12, fade_out_s=0.20
                )
                if act_clip is None and ov_plan['action_fallback'] != ov_plan['env_fallback']:
                    act_clip, act_meta = ov_engine.synthesize_continuous_foley(
                        ov_plan['action_fallback'], duration_s=act_dur, seed=_cue_seed(ov_plan['action_query'], 0.1, fmt)
                    )
                if act_clip is not None:
                    place_stereo(mix, act_clip, cue_time_s=0.06, align_point_s=0.0, offset_ms=0.0, gain_db=-18.0, pan=0.08)
                    cues_out.append({
                        't': 0.06,
                        'time': 0.06,
                        'cue': f"openverse:{ov_plan['action_query']}",
                        'sound': act_meta.get('title') or ov_plan['action_query'],
                        'source': act_meta.get('source', 'openverse'),
                        'license': act_meta.get('license'),
                        'url': act_meta.get('url'),
                        'gain': 0.88,
                        'role': 'openverse_action_foley',
                        'dur_s': act_meta.get('dur_s', act_dur),
                        'beatIndex': 0,
                    })

        for idx, raw_cue in enumerate(explicit_cues):
            if not isinstance(raw_cue, dict):
                continue
            cue_name = str(raw_cue.get('cue') or raw_cue.get('soundId') or '').lower().strip()
            if not cue_name or cue_name == 'none' or cue_name == 'amb_studio' or raw_cue.get('kind') == 'ambience':
                continue
            snapped_t = snap_frame_30(raw_cue.get('t', raw_cue.get('time', 0.0)))
            snapped_t = min(duration - 0.08, max(0.0, snapped_t))
            lin_gain = float(raw_cue.get('gain', 0.22))
            gain_db = float(raw_cue.get('gainDb', -16.0))
            seed = _cue_seed(cue_name, snapped_t, fmt)
            mapped_id = CLAY_TO_PHYSICAL_BANK.get(cue_name) or infer_custom_sound_id(cue_name, palette)
            if not mapped_id or mapped_id.startswith('whoosh'):
                # Ignore non-physical or forced whoosh cues
                continue
            c_audio, c_meta = render_cached(mapped_id, seed=seed, pitch=None, peak_db=-1.5)
            if c_audio is not None:
                place_stereo(
                    mix,
                    c_audio,
                    cue_time_s=snapped_t,
                    align_point_s=float(c_meta.get('onset_s', 0.0)),
                    offset_ms=0.0,
                    gain_db=gain_db,
                    pan=(-0.2 if idx % 2 == 0 else 0.2),
                )
                cues_out.append({
                    't': snapped_t,
                    'time': snapped_t,
                    'cue': mapped_id,
                    'sound': mapped_id,
                    'gain': round(lin_gain, 3),
                    'role': 'earshot_transient_accent',
                    'dur_s': c_meta.get('dur_s'),
                    'beatIndex': idx,
                })
    else:
        if not beats:
            step = duration / 4.0
            beats = [{'start': i * step, 'end': (i + 1) * step, 'script': f'Scene {i + 1}'} for i in range(4)]

        if mode == 'talkingHead' and sfx_kit.kit_available():
            cues_out.extend(_talking_head_kit_cues(mix, beats, duration))
            beats = []  # talking head is fully handled: no environment beds under a voice

        last_sound_id = None
        last_ov_query = None
        last_kit_ids = []

        # Continuous Ambience: Group consecutive shots sharing the same demanded ambience / location
        # so rain/ocean/wind flows smoothly across cuts without restarting.
        ambience_runs = []
        current_run = None
        for i, b in enumerate(beats):
            bs = float(b.get('start', i * (duration / len(beats))))
            be = float(b.get('end', (i + 1) * (duration / len(beats))))
            b_ctx = f"{payload.get('topic', '')} {b.get('headline', '')} {b.get('script', '')} {b.get('visualDesc', '')} {b.get('sound', '')}".strip()
            if AMBIENCE_DEMAND_RE.search(b_ctx):
                b_plan = ov_engine.extract_scene_openverse_queries(b_ctx)
                q = b_plan['env_query']
                fb = b_plan['env_fallback']
                if current_run and current_run['env_q'] == q:
                    current_run['end'] = be
                else:
                    if current_run:
                        ambience_runs.append(current_run)
                    current_run = {'start': bs, 'end': be, 'env_q': q, 'fb': fb, 'first_idx': i}
            else:
                if current_run:
                    ambience_runs.append(current_run)
                    current_run = None
        if current_run:
            ambience_runs.append(current_run)

        for run in ambience_runs:
            run_dur = max(1.0, run['end'] - run['start'])
            env_clip, env_meta = ov_engine.fetch_real_openverse_clip(
                run['env_q'], target_dur_s=run_dur, fade_in_s=0.20, fade_out_s=0.25
            )
            if env_clip is None:
                env_clip, env_meta = ov_engine.synthesize_continuous_foley(
                    run['fb'], duration_s=run_dur, seed=_cue_seed(run['env_q'], run['start'], fmt)
                )
            if env_clip is not None:
                place_stereo(mix, env_clip, cue_time_s=run['start'], align_point_s=0.0, offset_ms=0.0, gain_db=env_gain_db, pan=0.0)
                cues_out.append({
                    't': snap_frame_30(run['start']),
                    'time': snap_frame_30(run['start']),
                    'cue': f"openverse:{run['env_q']}",
                    'role': 'openverse_env_foley',
                    'sound': env_meta.get('title') or run['env_q'],
                    'source': env_meta.get('source', 'openverse'),
                    'license': env_meta.get('license'),
                    'url': env_meta.get('url'),
                    'dur_s': env_meta.get('dur_s', round(run_dur, 2)),
                    'beatIndex': run['first_idx'],
                })

        # Continuous Action Foley: group consecutive shots with a matched physical action rule
        # (e.g. car driving, wind soaring, footsteps, fire) so action subjects are actually heard.
        action_runs = []
        cur_act = None
        for i, b in enumerate(beats):
            if isinstance(b.get('sfxCues'), list) and len(b.get('sfxCues')) == 0:
                if cur_act:
                    action_runs.append(cur_act)
                    cur_act = None
                continue
            bs = float(b.get('start', i * (duration / len(beats))))
            be = float(b.get('end', (i + 1) * (duration / len(beats))))
            b_ctx = f"{payload.get('topic', '')} {b.get('headline', '')} {b.get('script', '')} {b.get('visualDesc', '')} {b.get('sound', '')}".strip()
            b_plan = ov_engine.extract_scene_openverse_queries(b_ctx)
            aq = b_plan.get('action_query')
            # Only spawn automatic action bed when an explicit ACTION_FOLEY_RULE matched (`earshot_accent`)
            # and differs from the beat's environment bed.
            if b_plan.get('earshot_accent') and aq and aq != b_plan.get('env_query'):
                if cur_act and cur_act['act_q'] == aq:
                    cur_act['end'] = be
                else:
                    if cur_act:
                        action_runs.append(cur_act)
                    cur_act = {'start': bs, 'end': be, 'act_q': aq, 'fb': b_plan.get('action_fallback', 'wind_soar'), 'first_idx': i}
            else:
                if cur_act:
                    action_runs.append(cur_act)
                    cur_act = None
        if cur_act:
            action_runs.append(cur_act)

        for arun in action_runs:
            # Skip if beat already provides explicit foley cues that handle action audio directly
            first_b = beats[arun['first_idx']] if arun['first_idx'] < len(beats) else {}
            explicit_list = first_b.get('sfxCues') if isinstance(first_b.get('sfxCues'), list) else []
            if any(isinstance(c, dict) and str(c.get('category') or '').lower() == 'foley' for c in explicit_list):
                continue
            act_dur = max(1.0, arun['end'] - arun['start'])
            act_clip, act_meta = ov_engine.fetch_real_openverse_clip(
                arun['act_q'], target_dur_s=act_dur, fade_in_s=0.14, fade_out_s=0.22
            )
            if act_clip is None and arun['fb']:
                act_clip, act_meta = ov_engine.synthesize_continuous_foley(
                    arun['fb'], duration_s=act_dur, seed=_cue_seed(arun['act_q'], arun['start'], fmt)
                )
            if act_clip is not None:
                place_stereo(mix, act_clip, cue_time_s=arun['start'], align_point_s=0.0, offset_ms=0.0, gain_db=act_gain_db, pan=0.08)
                cues_out.append({
                    't': snap_frame_30(arun['start']),
                    'time': snap_frame_30(arun['start']),
                    'cue': f"openverse:{arun['act_q']}",
                    'role': 'openverse_action_foley',
                    'sound': act_meta.get('title') or arun['act_q'],
                    'source': act_meta.get('source', 'openverse'),
                    'license': act_meta.get('license'),
                    'url': act_meta.get('url'),
                    'dur_s': act_meta.get('dur_s', round(act_dur, 2)),
                    'beatIndex': arun['first_idx'],
                })

        for idx, beat in enumerate(beats):
            b_start = float(beat.get('start', idx * (duration / len(beats))))
            b_end = float(beat.get('end', (idx + 1) * (duration / len(beats))))
            b_dur = max(0.8, b_end - b_start)
            pan_dir = -0.18 if idx % 2 == 0 else 0.18

            # 1. Authority over silence: intentional [] must stay completely silent
            has_explicit_cues = isinstance(beat.get('sfxCues'), list)
            is_explicit_silence = has_explicit_cues and len(beat.get('sfxCues')) == 0
            if is_explicit_silence:
                continue

            sfx_cues_raw = beat.get('sfxCues') if has_explicit_cues else []
            valid_cues = [
                c for c in sfx_cues_raw
                if isinstance(c, dict) and (c.get('soundId') or c.get('query') or c.get('cue'))
                and str(c.get('category', '')).lower() != 'ambience'
            ]

            # 2. Place explicit cues if provided (budget: 1-2 foreground cues)
            if has_explicit_cues and valid_cues:
                for c in valid_cues[:2]:
                    raw_q = str(c.get('query') or c.get('cue') or '').strip()
                    cat = str(c.get('category') or '').lower()
                    q = f"{raw_q} {c.get('soundId', '')} {cat}".strip()
                    off = c.get('offsetSec')
                    moment = b_start + float(off) if isinstance(off, (int, float)) else b_start + min(b_dur * 0.35, 1.6)
                    moment = min(b_end - 0.05, max(b_start, moment))
                    cue_gain_db = float(c.get('gainDb', moment_gain_db))

                    # Physical foley cues from SFX Director should try real Openverse recordings first
                    if cat == 'foley' and raw_q:
                        foley_dur = min(max(1.2, b_end - moment), 4.5)
                        f_clip, f_meta = ov_engine.fetch_real_openverse_clip(
                            raw_q, target_dur_s=foley_dur, fade_in_s=0.06, fade_out_s=0.18
                        )
                        if f_clip is not None:
                            place_stereo(mix, f_clip, cue_time_s=snap_frame_30(moment), align_point_s=0.0, offset_ms=0.0, gain_db=act_gain_db, pan=pan_dir * 0.4)
                            cues_out.append({
                                't': snap_frame_30(moment),
                                'time': snap_frame_30(moment),
                                'cue': f"openverse:{raw_q}",
                                'role': 'openverse_action_foley',
                                'sound': f_meta.get('title') or raw_q,
                                'source': f_meta.get('source', 'openverse'),
                                'license': f_meta.get('license'),
                                'url': f_meta.get('url'),
                                'dur_s': f_meta.get('dur_s', round(foley_dur, 2)),
                                'beatIndex': idx,
                            })
                            continue

                    found = sfx_kit.search(q, mode='animation', top=1, exclude_ids=last_kit_ids) if sfx_kit.kit_available() else []
                    if found:
                        info = sfx_kit.place(mix, found[0], moment_s=snap_frame_30(moment), gain_db=cue_gain_db)
                        cues_out.append(_kit_cue_out(info, idx, 'sfxkit_moment'))
                        last_kit_ids = [found[0]['id']]
                    else:
                        sid = c.get('soundId') or infer_custom_sound_id(q, palette)
                        if sid and not sid.startswith('whoosh'):
                            c_audio, c_meta = render_cached(sid, seed=_cue_seed(sid, moment, fmt), pitch=None, peak_db=-1.5)
                            if c_audio is not None:
                                place_stereo(
                                    mix,
                                    c_audio,
                                    cue_time_s=snap_frame_30(moment),
                                    align_point_s=float(c_meta.get('onset_s', 0.0)),
                                    offset_ms=0.0,
                                    gain_db=cue_gain_db,
                                    pan=pan_dir * 0.45,
                                )
                                cues_out.append({
                                    't': snap_frame_30(moment),
                                    'time': snap_frame_30(moment),
                                    'cue': sid,
                                    'sound': sid,
                                    'role': 'earshot_transient_accent',
                                    'dur_s': c_meta.get('dur_s'),
                                    'beatIndex': idx,
                                })
                continue

            # 3. Only if cues were missing / unspecified, infer from planned visuals & motion
            if not has_explicit_cues:
                scene_context = f"{payload.get('topic', '')} {beat.get('headline', '')} {beat.get('script', '')} {beat.get('visualDesc', '')}".strip()
                if sfx_kit.kit_available():
                    for kit_sound, moment in sfx_kit.plan_beat_cues(scene_context, b_start, b_dur, mode='animation', last_ids=last_kit_ids, max_cues=2):
                        info = sfx_kit.place(mix, kit_sound, moment_s=snap_frame_30(moment), gain_db=moment_gain_db)
                        cues_out.append(_kit_cue_out(info, idx, 'sfxkit_moment'))
                        last_kit_ids = [kit_sound['id']]
                    continue

                accent_id = infer_custom_sound_id(scene_context, palette)
                if not accent_id or accent_id in MUSICAL_BLOCKLIST or accent_id.startswith('whoosh'):
                    continue
                if accent_id == last_sound_id:
                    accent_id = pick_alternative_sound(accent_id, palette)
                last_sound_id = accent_id

                accent_time = snap_frame_30(min(duration - 0.12, max(0.03, b_start + 0.06)))
                p_audio, p_meta = render_cached(accent_id, seed=_cue_seed(accent_id, accent_time, fmt), pitch=None, peak_db=-1.5)
                if p_audio is not None:
                    place_stereo(
                        mix,
                        p_audio,
                        cue_time_s=accent_time,
                        align_point_s=float(p_meta.get('onset_s', 0.0)),
                        offset_ms=10.0,
                        gain_db=-18.0,
                        pan=pan_dir * 0.45,
                    )
                    cues_out.append({
                        't': accent_time,
                        'time': accent_time,
                        'cue': accent_id,
                        'role': 'earshot_transient_accent',
                        'sound': accent_id,
                        'pitch': None,
                        'align': 'onset',
                        'dur_s': p_meta.get('dur_s'),
                        'beatIndex': idx,
                    })

    # Optional Voiceover (-3 dB) if explicitly provided
    vo_path = payload.get('voPath')
    if vo_path and os.path.exists(str(vo_path)):
        try:
            vo_data, vo_sr = sf.read(str(vo_path), dtype='float64')
            if vo_data.ndim > 1:
                vo_data = np.mean(vo_data, axis=1)
            if vo_sr != SR and len(vo_data) > 1:
                x_old = np.linspace(0.0, 1.0, len(vo_data))
                x_new = np.linspace(0.0, 1.0, int(round(len(vo_data) * SR / vo_sr)))
                vo_data = np.interp(x_new, x_old, vo_data)
            vo_len = min(n_samples, len(vo_data))
            vo_track = np.zeros(n_samples, dtype=np.float64)
            vo_track[:vo_len] = vo_data[:vo_len] * (10.0 ** (-3.0 / 20.0))
            mix[:, 0] += vo_track
            mix[:, 1] += vo_track
        except Exception:
            pass

    # Loudness: this is an SFX-ONLY track that will sit UNDER a voice (preview
    # plays it solo, export ducks it further). The old -14 LUFS / -1.5 dBTP
    # target is broadcast-master loud — that is why effects blasted over
    # speech. Mix it like an under-voice bed: -24 LUFS, -6 dBTP ceiling.
    if mode == 'talkingHead':
        pk = float(np.max(np.abs(mix))) if mix.size else 0.0
        ceiling = 10.0 ** (-6.0 / 20.0)
        if pk > ceiling:
            mix = mix * (ceiling / pk)
        integrated_lufs = None
        true_peak_db = round(20.0 * np.log10(max(1e-9, float(np.max(np.abs(mix))) if mix.size else 1e-9)), 2)
    elif has_voice:
        mix, integrated_lufs, true_peak_db = normalize_to_lufs_14(mix, target_lufs=-24.0, true_peak_db=-6.0)
    else:
        mix, integrated_lufs, true_peak_db = normalize_to_lufs_14(mix, target_lufs=-16.0, true_peak_db=-1.5, max_boost_db=10.0)

    # Save to disk for inspection & return base64 WAV data URI
    out_dir = os.path.join(ROOT_DIR, 'data', 'z-animator', 'sfx')
    os.makedirs(out_dir, exist_ok=True)
    out_file = os.path.join(out_dir, 'latest_earshot_mix.wav')
    sf.write(out_file, mix.astype(np.float32), SR, subtype='PCM_16')

    buf = io.BytesIO()
    sf.write(buf, mix.astype(np.float32), SR, format='WAV', subtype='PCM_16')
    b64 = base64.b64encode(buf.getvalue()).decode('ascii')

    credits = []
    for c in cues_out:
        lic = str(c.get('license') or '')
        if lic.startswith('CC BY') and c.get('url'):
            credits.append(f"\"{c.get('sound')}\" ({c.get('url')}) - {lic}")

    return {
        'success': True,
        'engine': f'ZeroLens SFX Director: Openverse CC0 + wyzowl/sfx-kit CC0 + Earshot ({BANK_VERSION})',
        'mode': mode,
        'commercialSafe': True,
        'credits': credits,
        'preset': palette['preset'],
        'duration': duration,
        'integratedLufs': integrated_lufs,
        'truePeakDb': true_peak_db,
        'cues': cues_out,
        'file': out_file.replace('\\', '/'),
        'url': f'data:audio/wav;base64,{b64}',
    }


def main():
    try:
        raw = sys.stdin.read().strip()
        payload = json.loads(raw) if raw else {}
        action = payload.get('action', 'soundtrack')

        if action == 'openverse_search':
            try:
                from server.routes import openverseSfxEngine as ov_engine
            except Exception:
                import openverseSfxEngine as ov_engine
            q = payload.get('query') or 'ocean waves beach'
            plan = ov_engine.extract_scene_openverse_queries(q)
            items = ov_engine.search_openverse_audio(plan['action_query'], max_results=6)
            print(json.dumps({'success': True, 'plan': plan, 'results': items}))
            return 0

        if action == 'sfx_list':
            from earshot.forge import sfx
            res = sfx.sfx_list(category=payload.get('category'), kind=payload.get('kind'))
            print(json.dumps({'success': True, **res}))
            return 0

        if action == 'sfx_render':
            from earshot.forge import sfx
            sound_id = payload.get('sound') or 'whoosh_fast/crisp'
            out_path = payload.get('out') or os.path.join(
                ROOT_DIR, 'data', 'z-animator', 'sfx', f"{sound_id.replace('/', '_')}.wav"
            )
            res = sfx.sfx_render(
                sound_id,
                out=out_path,
                seed=payload.get('seed'),
                dur=payload.get('dur'),
                apex=payload.get('apex'),
                pitch=payload.get('pitch'),
                peak_db=float(payload.get('peak_db', -1.0)),
                weight=payload.get('weight'),
            )
            with open(out_path, 'rb') as fh:
                b64 = base64.b64encode(fh.read()).decode('ascii')
            print(json.dumps({'success': True, **res, 'url': f'data:audio/wav;base64,{b64}'}))
            return 0

        if action == 'kit_init_render':
            from earshot.forge import kit
            preset = payload.get('preset') or 'launch'
            kit_dir = payload.get('outDir') or os.path.join(ROOT_DIR, 'data', 'z-animator', 'kits', preset)
            os.makedirs(kit_dir, exist_ok=True)
            kit_json_path = os.path.join(kit_dir, 'kit.json')
            kit.init(kit_json_path, preset=preset, force=True)
            lock = kit.render(kit_json_path, kit_dir)
            print(json.dumps({
                'success': True,
                'preset': preset,
                'kitJson': kit_json_path.replace('\\', '/'),
                'kitDir': kit_dir.replace('\\', '/'),
                'lock': lock,
            }))
            return 0

        result = build_video_soundtrack(payload)
        print(json.dumps(result))
        return 0
    except Exception as exc:
        print(json.dumps({
            'success': False,
            'error': str(exc),
            'trace': traceback.format_exc(),
        }))
        return 1


if __name__ == '__main__':
    sys.exit(main())
