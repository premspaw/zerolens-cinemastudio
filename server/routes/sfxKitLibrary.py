#!/usr/bin/env python3
"""
ZeroLens SFX Kit Library (wyzowl/sfx-kit, CC0 1.0 -- commercial use, no credit required)
-----------------------------------------------------------------------------------------
Loads `data/z-animator/sfx/wyzowl-sfx-kit/sounds.json` (320 sounds, 48 kHz / 24-bit WAV) and:
  * finds the best sound for an on-screen moment (use_for / tags / description, minus avoid_for),
  * places it by the kit's one rule:  start = moment - sync.at,
  * ducks it under speech by its own `under_voiceover_db` (talking-head mode),
  * keeps the soundtrack SFX-only: musical stings / marimba tone steps are excluded by default.

NOTE: the kit's README states every sound is synthesised by code (modelled on real materials,
listened to and approved by people). Use it for motion-graphics / UI / caption / graphic moments.
For real-world environments (ocean, car, wind, forest) use Openverse CC0 recordings instead
(openverseSfxEngine.py).

    python server/routes/sfxKitLibrary.py "a number counting up to 1200"
"""

import json
import os
import re
import sys

import numpy as np

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
KIT_DIR = os.environ.get('SFX_KIT_DIR', os.path.join(ROOT_DIR, 'data', 'z-animator', 'sfx', 'wyzowl-sfx-kit'))
KIT_JSON = os.path.join(KIT_DIR, 'sounds.json')
SR = 48000
KIT_LICENSE = 'CC0 1.0 (wyzowl/sfx-kit) - commercial use allowed, no attribution required'

# Musical content is never placed unless the brief explicitly asks for it (SFX only, zero music)
MUSICAL_CATEGORIES = {'logo-stings', 'tones'}
MUSICAL_DESC = re.compile(r'\b(marimba|kalimba|chord|arpeggio|ringtone|fanfare|melody)\b', re.I)

_KIT = None
_AUDIO_CACHE = {}


def kit_available():
    return os.path.exists(KIT_JSON)


def load_kit():
    global _KIT
    if _KIT is None:
        if not kit_available():
            _KIT = {'sounds': [], 'by_id': {}}
        else:
            with open(KIT_JSON, 'r', encoding='utf-8') as fh:
                data = json.load(fh)
            sounds = data.get('sounds') or []
            _KIT = {'sounds': sounds, 'by_id': {s['id']: s for s in sounds}}
    return _KIT


def get_sound(sound_id):
    return load_kit()['by_id'].get(sound_id)


def _tokens(text):
    return [w for w in re.findall(r'[a-z0-9]+', str(text or '').lower()) if len(w) > 2]


def is_musical(sound):
    if sound.get('category') in MUSICAL_CATEGORIES:
        return True
    return bool(MUSICAL_DESC.search(sound.get('description') or ''))


def covers_speech(sound):
    """Kit rule: a sound whose avoid_for starts 'On top of speech' masks a voice even when lowered."""
    return any(str(a).lower().startswith('on top of speech') for a in (sound.get('avoid_for') or []))


def search(query, mode='animation', top=5, allow_music=False, exclude_ids=()):
    """Rank kit sounds for an on-screen moment. mode='talkingHead' drops sounds that fight a voice."""
    q = set(_tokens(query))
    if not q:
        return []
    ranked = []
    for s in load_kit()['sounds']:
        if s['id'] in exclude_ids:
            continue
        if not allow_music and is_musical(s):
            continue
        if mode == 'talkingHead' and covers_speech(s):
            continue
        tags = set(_tokens(' '.join(s.get('tags') or [])))
        use = set(_tokens(' '.join(s.get('use_for') or [])))
        desc = set(_tokens(f"{s.get('name', '')} {s.get('description', '')} {s.get('category', '')}"))
        avoid = set(_tokens(' '.join(s.get('avoid_for') or [])))
        score = 3.0 * len(q & use) + 2.0 * len(q & tags) + 1.2 * len(q & desc) - 2.5 * len(q & avoid)
        if score > 0:
            ranked.append((score, s))
    ranked.sort(key=lambda r: -r[0])
    return [s for _, s in ranked[:top]]


def load_audio(sound):
    """(stereo float64 array at 48 kHz, sound record) for a kit sound."""
    sid = sound['id']
    if sid in _AUDIO_CACHE:
        return _AUDIO_CACHE[sid]
    import soundfile as sf
    path = os.path.join(KIT_DIR, sound['file'])
    y, sr = sf.read(path, dtype='float64', always_2d=True)
    if sr != SR and len(y) > 1:
        x_old = np.linspace(0.0, 1.0, len(y))
        x_new = np.linspace(0.0, 1.0, int(round(len(y) * SR / sr)))
        y = np.column_stack([np.interp(x_new, x_old, y[:, c]) for c in range(y.shape[1])])
    if y.shape[1] == 1:
        y = np.repeat(y, 2, axis=1)
    y = y[:, :2]
    _AUDIO_CACHE[sid] = y
    return y


def place(mix, sound, moment_s, gain_db=0.0, voiceover=False, max_len_s=None):
    """Kit placement rule: start = moment - sync.at (trim the head if that falls before 0).
    In talking-head mode the sound comes down by its own under_voiceover_db."""
    y = load_audio(sound)
    if max_len_s:
        n_max = int(max_len_s * SR)
        if len(y) > n_max:
            y = y[:n_max].copy()
            fo = min(len(y), int(0.04 * SR))
            y[-fo:] *= np.linspace(1.0, 0.0, fo)[:, None]
    g = gain_db + (float(sound.get('under_voiceover_db') or 0.0) if voiceover else 0.0)
    gain = 10.0 ** (g / 20.0)
    start = int(round((moment_s - float((sound.get('sync') or {}).get('at') or 0.0)) * SR))
    src = 0
    if start < 0:
        src, start = -start, 0
    n = min(len(y) - src, mix.shape[0] - start)
    if n > 0:
        mix[start:start + n] += y[src:src + n] * gain
    return {
        'id': sound['id'],
        'category': sound.get('category'),
        'moment_s': round(moment_s, 3),
        'sync_at': (sound.get('sync') or {}).get('at'),
        'gain_db': round(g, 1),
        'dur_s': sound.get('duration'),
        'license': KIT_LICENSE,
    }


# --------------------------------------------------------------------------------------------
# Moment rules: (regex on the beat's text, ordered kit sound ids to try, where in the beat)
# 'at' : 'start' (beat's first frame), 'mid', 'key' (~35% in: where the caption/graphic lands)
# --------------------------------------------------------------------------------------------
TALKING_HEAD_RULES = [
    (r'\b(money|cash|price|revenue|profit|sale|sales|earn|earned|salary|income|rupees?|dollars?|\$|₹|paid|pay)\b',
     ['money-register', 'money-coin-drop', 'money-coins-pour'], 'key'),
    (r'\b(\d+[\d,.]*\s*(%|percent|x|k|m|million|billion|lakh|crore)?|double|triple|grow|growth|increase|statistic|stats?)\b',
     ['data-countup-short', 'data-number-land'], 'key'),
    (r'\b(decrease|drop|fell|fall|down\s+by|cut|lower|less|reduce|cheaper)\b',
     ['data-decrease-short', 'props-scissors'], 'key'),
    (r'\b(time|deadline|minutes?|hours?|seconds?|late|hurry|urgent|clock|days?)\b',
     ['time-timer', 'time-stopwatch'], 'key'),
    (r'\b(type|typing|code|coding|ai|chatgpt|prompt|software|app|computer|laptop|tech|algorithm)\b',
     ['keyboard-typing-quick-short', 'digital-process-subtle', 'digital-blip-clear'], 'key'),
    (r'\b(phone|message|text|dm|notification|email|inbox|whatsapp|instagram|reply)\b',
     ['notification-message-in-soft', 'phone-vibrate-hand'], 'key'),
    (r'\b(success|done|win|won|correct|right|achiev|goal|result|works?|solved)\b',
     ['notification-success-soft', 'shimmer-short-soft'], 'key'),
    (r'\b(mistake|wrong|fail|failed|failure|problem|error|never|stop|don\'?t|avoid|bad)\b',
     ['notification-failure-knock', 'notification-error-soft'], 'key'),
    (r'\b(secret|lock|security|private|password|safe|protect)\b',
     ['mechanical-lock-light', 'digital-decrypt'], 'key'),
    (r'\b(photo|picture|camera|screenshot|selfie)\b',
     ['mechanical-shutter-light'], 'key'),
    (r'\b(write|wrote|note|notes|list|plan|journal|checklist)\b',
     ['writing-pen-tick', 'writing-pen-write'], 'key'),
    (r'\b(first|second|third|step|tip|reason|rule|number\s+\d|one|two|three)\b',
     ['pop-medium-in', 'pop-small-in'], 'key'),
    (r'\b(big|huge|massive|shock|shocking|crazy|insane|truth|reveal|secret)\b',
     ['impact-medium-firm', 'reverse-whoosh-short-soft'], 'key'),
]

ANIMATION_RULES = [
    (r'\b(explode|explosion|blast|bomb|meteor|crash|smash|destroy|earthquake)\b',
     ['cinematic-drum-big', 'impact-deep-hard', 'boom-hit-strong'], 'mid'),
    (r'\b(thunder|lightning|storm)\b', ['cinematic-thunder-big'], 'mid'),
    (r'\b(punch|kick|hit|strike|slam|stomp|land|lands|landing|drop|falls?)\b',
     ['impact-heavy-firm', 'impact-medium-firm'], 'late'),
    (r'\b(sword|blade|slash|slice|katana|arrow|whip)\b', ['swish-hard', 'swish-medium'], 'mid'),
    (r'\b(dive|diving|splash|plunge|jump\s+into|pour|liquid|coffee|tea|water\s+drop|drip)\b', ['props-splash'], 'mid'),
    (r'\b(soar|soaring|wings\s+flap|rocket\s+launch|supersonic)\b',
     ['whoosh-slow-medium', 'whoosh-medium-medium'], 'key'),
    (r'\b(spin|spinning|rotate|twirl)\b', ['move-spin'], 'mid'),
    (r'\b(bounce|bouncing|hop|spring|boing)\b', ['move-bounce', 'move-spring'], 'mid'),
    (r'\b(appear|appears|magic|materiali[sz]e|spawn|portal|glow|divine|energy)\b',
     ['appear-materialise', 'shimmer-medium-sparkle'], 'start'),
    (r'\b(vanish|disappear|poof|smoke)\b', ['appear-poof'], 'mid'),
    (r'\b(grow|grows|growing|giant|bigger|inflate)\b', ['transform-grow'], 'mid'),
    (r'\b(shrink|smaller|tiny)\b', ['transform-shrink'], 'mid'),
    (r'\b(firework|fireworks|celebrate|celebration|party|confetti)\b',
     ['celebration-fireworks', 'celebration-confetti'], 'mid'),
    (r'\b(door|gate)\b', ['cinematic-slam-big'], 'mid'),
    (r'\b(coin|coins|treasure|gold|money|cash|revenue|profit|wealth|dollar|dollars|\$|rupee|rupees|₹|salary|income|cost|price|savings?|invest)\b',
     ['money-coins-pour', 'money-coin-drop', 'money-coin-stack'], 'mid'),
    (r'\b(clock|time|countdown|timer)\b', ['time-clock'], 'start'),
    (r'\b(photo|picture|camera|shutter|snapshot|lens)\b', ['mechanical-shutter-light'], 'mid'),
    (r'\b(lock|unlock|safe|vault|security)\b', ['mechanical-lock-light'], 'mid'),
    (r'\b(paper|book|page|write|writing|letter|notebook|scroll)\b', ['writing-pen-write', 'writing-pen-tick'], 'mid'),
    (r'\b(robot|machine|tech|cyber|hologram|scan)\b', ['digital-scan-clear', 'digital-power-up'], 'start'),
    (r'\b(type|typing|keyboard|code|coding|hacker)\b', ['keyboard-typing-quick-medium', 'digital-hacker'], 'start'),
]


def _moment(at, b_start, b_dur):
    if at == 'start':
        return b_start + 0.05
    if at == 'mid':
        return b_start + b_dur * 0.5
    if at == 'late':
        return b_start + b_dur * 0.75
    return b_start + min(b_dur * 0.35, 1.6)


def plan_beat_cues(text, b_start, b_dur, mode='animation', last_ids=(), max_cues=2):
    """Pick kit sounds for one beat from what the beat says/shows. Returns [(sound, moment_s)]."""
    rules = TALKING_HEAD_RULES if mode == 'talkingHead' else ANIMATION_RULES
    tl = str(text or '').lower()
    picks, used = [], set(last_ids)
    for pattern, ids, at in rules:
        if len(picks) >= max_cues:
            break
        if not re.search(pattern, tl):
            continue
        for sid in ids:
            s = get_sound(sid)
            if not s or sid in used:
                continue
            if mode == 'talkingHead' and covers_speech(s):
                continue
            picks.append((s, _moment(at, b_start, b_dur)))
            used.add(sid)
            break
    # No rule matched → NO sound for this beat. The old free-text fallback
    # guaranteed an effect on every beat, which made tracks feel random,
    # continuous and loud. Silence is the correct choice without a cause.
    picks.sort(key=lambda p: p[1])
    # spread two cues apart so they never stack on one frame
    if len(picks) == 2 and abs(picks[0][1] - picks[1][1]) < 0.35:
        picks[1] = (picks[1][0], min(b_start + b_dur - 0.2, picks[0][1] + 0.6))
    return picks


def transition_sound(b_dur, mode='animation', idx=0):
    """Scene-change whoosh is disabled to avoid repetitive 'shoe shoe shoe' transitions.
    Sounds only trigger when a scene explicitly calls for physical action as per template.
    """
    return None


if __name__ == '__main__':
    q = ' '.join(sys.argv[1:]) or 'a number counting up'
    for s in search(q, top=6):
        print(f"{s['id']:<34} {s.get('duration')}s sync {s['sync']['at']} | {s['description']}")
