#!/usr/bin/env python3
"""
ZeroLens Openverse + Earshot + Real-Sound SFX Engine (openverseSfxEngine.py)
----------------------------------------------------------------------------
Integrates WordPress Openverse Audio API (https://api.openverse.org/v1/audio/,
from git@github.com:WordPress/openverse.git) with Earshot (`earshot.audio`,
`earshot.features`, `earshot.realness`) and `real-sound` (`scripts/licences.py`)
to source, verify, trim, cache, and mix real CC0 / Public Domain / CC-BY sound
effects and environmental foley for any animation scene.
"""

import argparse
import hashlib
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
import numpy as np

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

REAL_SOUND_SCRIPTS = os.path.join(ROOT_DIR, '.agents', 'skills', 'real-sound', 'scripts')
if os.path.isdir(REAL_SOUND_SCRIPTS) and REAL_SOUND_SCRIPTS not in sys.path:
    sys.path.insert(0, REAL_SOUND_SCRIPTS)

from earshot import audio as earshot_audio
from earshot import features as earshot_features
from earshot import realness as earshot_realness

try:
    import licences as real_sound_licences
except Exception:
    real_sound_licences = None

SR = 48000
OPENVERSE_API_URL = os.environ.get('OPENVERSE_API_URL', 'https://api.openverse.org/v1/audio/')
CACHE_DIR = os.path.join(ROOT_DIR, 'data', 'z-animator', 'sfx', 'openverse-cache')
MANIFEST_PATH = os.path.join(CACHE_DIR, 'manifest.json')
SEARCH_CACHE_PATH = os.path.join(CACHE_DIR, 'search_cache.json')

USER_AGENT = 'ZeroLensAIStudio/2.0 (Openverse-Earshot-SFX; +https://github.com/WordPress/openverse)'

# ZeroLens is a COMMERCIAL app: only licences that allow commercial use + modification, with no
# credit burden on the end user. CC0 + Public Domain Mark by default. CC BY (commercial OK, but every
# published video must carry an attribution line) only when OPENVERSE_ALLOW_CC_BY=1.
ALLOWED_LICENSES = {'cc0', 'pdm'} | ({'by'} if os.environ.get('OPENVERSE_ALLOW_CC_BY') == '1' else set())

# Strict blocklist of musical / song / speech terms so Openverse ONLY returns pure SFX & foley
MUSIC_SPEECH_BLOCK_REGEX = re.compile(
    r'\b(music|musical|song|melody|melodic|piano|guitar|violin|cello|flute|trumpet|sax|saxophone|'
    r'synth|synthesizer|chord|chords|arpeggio|harmony|beat|hip[\s-]?hop|techno|house|trance|dubstep|'
    r'ambient\s+music|background\s+music|soundtrack|ost|score|orchestra|orchestral|symphony|choir|'
    r'vocal|vocals|singing|singer|rap|podcast|interview|sermon|lecture|audiobook|spoken\s+word|'
    r'conversation|dialogue|monologue|talking|announcer|radio\s+show|jingle|ringtone|lullaby|ballad|'
    r'sonata|concerto|prelude|etude|nocturne|waltz|polka|jazz|blues|rock|metal|pop\s+song|folk\s+song|'
    r'drum\s+loop|bass\s+loop|melody\s+loop|bpm|cartoon|toon|toy|arcade|video\s*game|8[\s-]?bit|chiptune|'
    r'retro\s+game|funny|comedy|meme)\b',
    re.IGNORECASE,
)

# Continuous environmental foley rules: (regex, openverse_query, fallback_foley_type)
ENVIRONMENT_FOLEY_RULES = [
    (r'\b(ocean|sea|beach|shore|coast|wave|waves|surf|tide|island|tsunami|water|river|lake|waterfall|stream|swim|underwater|boat|ship|sailing)\b',
     'ocean waves', 'ocean_waves'),
    (r'\b(fly|flying|soar|soaring|sky|cloud|clouds|air|wind|windy|breeze|gale|storm|tornado|hurricane|hanuman|superhero|cape|wings|bird|eagle|falcon|jet|airplane|drone|levitat|glide|gliding|parachute|mountain\s+peak)\b',
     'strong wind', 'wind_soar'),
    (r'\b(forest|jungle|woods|trees|nature|park|garden|meadow|grass|leaves|wildlife|safari|camp|hiking|trail)\b',
     'forest birds', 'forest_wind'),
    (r'\b(rain|raining|rainy|downpour|drizzle|monsoon|thunderstorm|umbrella|puddle|wet\s+street)\b',
     'rain storm', 'rain_storm'),
    (r'\b(fire|flame|flames|burn|burning|campfire|bonfire|lava|volcano|inferno|torch|ember|sparks|blaze)\b',
     'fire crackling', 'fire_crackle'),
    (r'\b(car|drive|driving|vehicle|truck|bus|highway|road|street|traffic|motor|motorcycle|bike|racing|race|drift|drifting|engine|suv|sedan|jeep)\b',
     'car driving', 'car_drive'),
    (r'\b(train|railway|locomotive|subway|metro|railroad|tracks)\b',
     'train passing', 'car_drive'),
    (r'\b(city|urban|downtown|cyberpunk|neon\s+street|alley|metropolis)\b',
     'city traffic', 'wind_soar'),
    (r'\b(space|cosmos|galaxy|nebula|planet|orbit|astronaut|starship|black\s+hole|universe|sci[\s-]?fi)\b',
     'deep rumble', 'wind_soar'),
]

# Primary physical action foley rules: (regex, openverse_query, fallback_foley_type, earshot_bank_accent)
# Ordered with active subject actions (driving, flying, slashing, crashing, running) BEFORE passive terrain nouns
ACTION_FOLEY_RULES = [
    (r'\b(car|drive|driving|vehicle|engine|motor|race|racing|drift|drifting|accelerate|rev|revving|jeep|suv|truck)\b',
     'car driving', 'car_drive', 'whoosh_big/gust'),
    (r'\b(fly|flying|soar|soaring|hanuman|superhero|leap|jump|launch|takeoff|take\s+off|dash|sprint|speed|zoom|rush|wings|glide)\b',
     'wind whoosh', 'wind_soar', 'whoosh_big/gust'),
    (r'\b(sword|blade|katana|slash|slice|cut|dagger|spear|arrow|weapon|ninja|samurai|warrior)\b',
     'sword slash', 'wind_soar', 'whoosh_fast/whip'),
    (r'\b(explode|explosion|blast|bomb|meteor|crash|smash|destroy|shatter|thunder|lightning|strike|punch|kick|hit|impact|slam|stomp|earthquake)\b',
     'thunder crash', 'thunder_impact', 'impact/blast'),
    (r'\b(fire|flame|burn|blaze|ignite|torch|dragon|lava|eruption)\b',
     'fire flames', 'fire_crackle', 'whoosh_big/swell'),
    (r'\b(walk|walking|run|running|footstep|footsteps|step|steps|jog|jogging|hike|hiking|march|sneaker|boots)\b',
     'footsteps gravel', 'footsteps', 'tap/wood_soft'),
    (r'\b(type|typing|keyboard|code|coding|terminal|hacker|programming|laptop|computer)\b',
     'keyboard typing', 'keyboard_typing', 'typing_key/clicky'),
    (r'\b(camera|photo|photograph|shutter|snapshot|lens|polaroid|selfie)\b',
     'camera shutter', 'camera_shutter', 'shutter/dslr'),
    (r'\b(coin|coins|money|cash|gold|treasure|wealth|payment|register|bank)\b',
     'coins clinking', 'coins', 'pro_tap/glass'),
    (r'\b(page|book|paper|card|scroll|newspaper|letter|notebook|write|writing|draw|drawing)\b',
     'page turn', 'paper_rustle', 'swipe/paper'),
    (r'\b(ocean|sea|beach|wave|waves|surf|splash|water|dive|diving|swim|swimming|waterfall|river)\b',
     'waves crashing', 'ocean_waves', 'drip/drop'),
    (r'\b(rain|storm|thunder|downpour|drizzle)\b',
     'thunder rain', 'rain_storm', 'impact/deep'),
    (r'\b(forest|birds|nature|trees|jungle|leaves|garden)\b',
     'birds chirping', 'forest_wind', 'swipe/soft'),
    (r'\b(dog|bark|wolf|howl|lion|roar|tiger|cat|meow|horse|gallop)\b',
     'lion roar', 'forest_wind', 'impact/thud'),
]

STOPWORDS = {
    'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'under', 'through',
    'scene', 'beat', 'hook', 'climax', 'payoff', 'outro', 'intro', 'video', 'animation',
    'reel', 'short', 'seconds', 'second', 'sec', 'style', 'template', 'view', 'camera',
    'shot', 'showing', 'shows', 'very', 'more', 'most', 'some', 'like', 'just', 'only',
    'make', 'create', 'build', 'animated', 'motion', 'visual', 'background', 'foreground',
    'hero', 'character', 'subject', 'center', 'stage', 'layer', 'layers', 'full', 'bleed',
}


def ensure_cache_dirs():
    os.makedirs(CACHE_DIR, exist_ok=True)


def _load_json(path, default):
    if os.path.exists(path):
        try:
            with open(path, 'r', encoding='utf-8') as fh:
                return json.load(fh)
        except Exception:
            return default
    return default


def _save_json(path, data):
    ensure_cache_dirs()
    tmp = f"{path}.{os.getpid()}.tmp"
    try:
        with open(tmp, 'w', encoding='utf-8') as fh:
            json.dump(data, fh, indent=2)
        earshot_audio.replace_quietly(tmp, path)
    except Exception:
        try:
            if os.path.exists(tmp):
                os.remove(tmp)
        except Exception:
            pass


def extract_scene_openverse_queries(text):
    """
    Analyze a scene's prompt/script/visualDesc and return:
      {
        'env_query': str,
        'env_fallback': str,
        'action_query': str,
        'action_fallback': str,
        'earshot_accent': str,
        'custom_query': str | None,
      }
    """
    raw = str(text or '').strip()
    tl = raw.lower()

    env_query = None
    env_fallback = 'wind_soar'
    for pattern, q, fb in ENVIRONMENT_FOLEY_RULES:
        if re.search(pattern, tl):
            env_query = q
            env_fallback = fb
            break

    action_query = None
    action_fallback = 'wind_soar'
    earshot_accent = None
    for pattern, q, fb, acc in ACTION_FOLEY_RULES:
        if re.search(pattern, tl):
            action_query = q
            action_fallback = fb
            earshot_accent = acc
            break

    # Extract meaningful descriptive keywords from the user prompt for direct Openverse search
    words = [
        w for w in re.findall(r'[a-z]{3,16}', tl)
        if w not in STOPWORDS
    ]
    dedup_words = []
    for w in words:
        if w not in dedup_words:
            dedup_words.append(w)
    custom_query = ' '.join(dedup_words[:4]) if dedup_words else None

    if not env_query and custom_query:
        env_query = f"{custom_query} ambience sound"
    if not action_query and custom_query:
        action_query = f"{custom_query} sound effect"

    return {
        'env_query': env_query or 'natural wind air ambience',
        'env_fallback': env_fallback,
        'action_query': action_query or env_query or 'wind whoosh movement',
        'action_fallback': action_fallback,
        'earshot_accent': earshot_accent,
        'custom_query': custom_query,
    }


def _is_clean_sfx_item(item):
    """Verify an Openverse audio item is a commercially-safe sound effect / foley recording and NOT music or speech."""
    if not isinstance(item, dict):
        return False
    if item.get('mature'):
        return False

    # 1. Category & genre check
    cat = str(item.get('category') or '').lower()
    if cat in {'music', 'audiobook', 'podcast', 'news', 'pronunciation'}:
        return False

    genres = item.get('genres') or []
    if isinstance(genres, list) and any(str(g).lower() in {'music', 'pop', 'rock', 'electronic', 'hip-hop', 'classical', 'jazz'} for g in genres):
        return False

    # 2. License check via real-sound/scripts/licences.py + Openverse license code
    lic = str(item.get('license') or '').lower().strip()
    lic_ver = str(item.get('license_version') or '4.0').strip()
    if lic not in ALLOWED_LICENSES:
        return False
    if real_sound_licences is not None:
        lic_label = 'CC0 1.0' if lic == 'cc0' else ('Public Domain Mark 1.0' if lic == 'pdm' else f'CC BY {lic_ver}')
        classified = real_sound_licences.classify(lic_label)
        if classified.get('status') != 'allowed':
            return False

    # 3. Title & tags check against music/speech blocklist
    title = str(item.get('title') or '')
    tags_list = [str(t.get('name') or '') for t in (item.get('tags') or []) if isinstance(t, dict)]
    combined_meta = f"{title} {' '.join(tags_list)}"
    if MUSIC_SPEECH_BLOCK_REGEX.search(combined_meta):
        return False

    # 4. Duration check (0.35s to 180s so downloads are fast and focused)
    dur_ms = int(item.get('duration') or 0)
    if dur_ms > 0 and (dur_ms < 350 or dur_ms > 180_000):
        return False

    # 5. Direct downloadable preview/audio URL check
    dl_url = _pick_download_url(item)
    if not dl_url:
        return False

    return True


def _pick_download_url(item):
    """Select the most reliable direct audio stream/preview URL from an Openverse audio result."""
    url = str(item.get('url') or '').strip()
    # Freesound CDN previews (`cdn.freesound.org/previews/...-hq.mp3` or `.ogg`) are direct, fast, and require no login
    if url.startswith('https://') and (
        'cdn.freesound.org/previews/' in url
        or url.endswith(('.mp3', '.ogg', '.wav', '.flac', '.m4a'))
    ):
        return url

    for alt in (item.get('alt_files') or []):
        if not isinstance(alt, dict):
            continue
        alt_url = str(alt.get('url') or '').strip()
        if alt_url.startswith('https://') and (
            'cdn.freesound.org/previews/' in alt_url
            or (alt_url.endswith(('.mp3', '.ogg', '.wav', '.flac')) and '/apiv2/sounds/' not in alt_url)
        ):
            return alt_url

    if url.startswith('https://') and '/apiv2/sounds/' not in url:
        return url
    return None


def search_openverse_audio(query, max_results=6, timeout=4.5):
    """Search WordPress Openverse Audio API for real CC0/PDM/CC-BY sound effects matching `query`."""
    q_clean = re.sub(r'\s+', ' ', str(query or '').strip().lower())
    if not q_clean:
        return []

    ensure_cache_dirs()
    search_cache = _load_json(SEARCH_CACHE_PATH, {})
    cache_key = f"{q_clean}|{','.join(sorted(ALLOWED_LICENSES))}"
    cache_Entry = search_cache.get(cache_key)
    if isinstance(cache_Entry, dict) and (time.time() - float(cache_Entry.get('ts', 0))) < 86400 * 7:
        cached_items = cache_Entry.get('items') or []
        if cached_items:
            return cached_items[:max_results]

    params = urllib.parse.urlencode({
        'q': q_clean,
        'license': ','.join(sorted(ALLOWED_LICENSES)),
        'license_type': 'commercial,modification',
        'page_size': 15,
    })
    req_url = f"{OPENVERSE_API_URL}?{params}"
    try:
        req = urllib.request.Request(req_url, headers={'User-Agent': USER_AGENT, 'Accept': 'application/json'})
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            payload = json.loads(resp.read().decode('utf-8', errors='replace'))
    except Exception:
        return []

    raw_results = payload.get('results') or []
    filtered = []
    for item in raw_results:
        if _is_clean_sfx_item(item):
            dl_url = _pick_download_url(item)
            filtered.append({
                'id': item.get('id'),
                'title': item.get('title'),
                'creator': item.get('creator'),
                'creator_url': item.get('creator_url'),
                'license': item.get('license'),
                'license_version': item.get('license_version') or '4.0',
                'license_url': item.get('license_url'),
                'foreign_landing_url': item.get('foreign_landing_url'),
                'download_url': dl_url,
                'source': item.get('source') or item.get('provider') or 'openverse',
                'duration_ms': item.get('duration') or 0,
                'attribution': item.get('attribution'),
                'tags': [t.get('name') for t in (item.get('tags') or []) if isinstance(t, dict) and t.get('name')][:10],
            })

    # Sort to prefer CC0/PDM and moderate durations (2s - 45s) that decode fast
    def _rank_key(entry):
        lic_score = 0 if entry.get('license') in {'cc0', 'pdm'} else 1
        dur_s = float(entry.get('duration_ms') or 8000) / 1000.0
        dur_penalty = 0 if (1.2 <= dur_s <= 45.0) else 1
        return (dur_penalty, lic_score, abs(dur_s - 10.0))

    filtered.sort(key=_rank_key)
    search_cache[cache_key] = {'ts': time.time(), 'items': filtered[:10]}
    _save_json(SEARCH_CACHE_PATH, search_cache)
    return filtered[:max_results]


def download_and_cache_openverse_item(item, timeout=6.0):
    """Download an Openverse audio item into `data/z-animator/sfx/openverse-cache/` and record its license in `manifest.json`."""
    if not isinstance(item, dict):
        return None
    dl_url = str(item.get('download_url') or '').strip()
    if not dl_url:
        return None

    ensure_cache_dirs()
    item_id = str(item.get('id') or hashlib.sha1(dl_url.encode('utf-8')).hexdigest()[:16])
    slug = re.sub(r'[^a-z0-9]+', '-', str(item.get('title') or 'sfx').lower()).strip('-')[:36] or 'sfx'
    ext = os.path.splitext(urllib.parse.urlparse(dl_url).path)[1].lower()
    if ext not in {'.mp3', '.ogg', '.wav', '.flac', '.m4a'}:
        ext = '.mp3'

    filename = f"openverse-{item_id[:12]}-{slug}{ext}"
    local_path = os.path.join(CACHE_DIR, filename)

    if not (os.path.exists(local_path) and os.path.getsize(local_path) > 512):
        try:
            req = urllib.request.Request(dl_url, headers={'User-Agent': USER_AGENT})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                data = resp.read(8 * 1024 * 1024)  # Cap at 8 MB for safety
            if not data or len(data) < 512:
                return None
            tmp_path = f"{local_path}.{os.getpid()}.tmp"
            with open(tmp_path, 'wb') as fh:
                fh.write(data)
            earshot_audio.replace_quietly(tmp_path, local_path)
        except Exception:
            return None

    # Record licence & attribution in manifest.json per real-sound skill rules
    manifest = _load_json(MANIFEST_PATH, {'entries': []})
    entries = manifest.get('entries') if isinstance(manifest, dict) else []
    if not isinstance(entries, list):
        entries = []
    rel_file = local_path.replace('\\', '/')
    if not any(isinstance(e, dict) and e.get('id') == item_id for e in entries):
        lic_code = str(item.get('license') or 'cc0').upper()
        lic_ver = str(item.get('license_version') or '4.0')
        lic_name = 'CC0 1.0' if lic_code == 'CC0' else ('Public Domain Mark 1.0' if lic_code == 'PDM' else f'CC BY {lic_ver}')
        entries.append({
            'id': item_id,
            'file': rel_file,
            'title': item.get('title'),
            'author': item.get('creator'),
            'source': item.get('source') or 'openverse',
            'page_url': item.get('foreign_landing_url'),
            'download_url': dl_url,
            'licence': lic_name,
            'licence_url': item.get('license_url'),
            'attribution': item.get('attribution') or f"\"{item.get('title')}\" by {item.get('creator')} ({item.get('foreign_landing_url')}), licensed under {lic_name}",
            'fetched_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
        })
        _save_json(MANIFEST_PATH, {'entries': entries})

    return local_path


def extract_best_earshot_window(local_path, target_dur_s, fade_in_s=0.12, fade_out_s=0.18):
    """
    Use Earshot (`earshot.audio.load`, `earshot.features.smooth_env`, `earshot.realness.signal_features`)
    to decode the recording at 48 kHz, verify it is genuine acoustic foley (not a pure synth tone or silent),
    and extract the cleanest, highest-energy active window of `target_dur_s` seconds.
    """
    try:
        stereo = earshot_audio.load(local_path, sr=SR, mono=False, cache=True)
    except Exception:
        return None, None

    if stereo is None or len(stereo) < int(0.25 * SR):
        return None, None

    mono = earshot_audio.to_mono(stereo)
    peak = float(np.max(np.abs(mono)))
    if peak < 1e-4:
        return None, None

    # Verify with Earshot realness signal_features that this is not a pure sine wave or corrupt clip
    sig_feats = earshot_realness.signal_features(mono[:min(len(mono), int(12.0 * SR))])
    if sig_feats is None:
        return None, None
    # Reject pure sine-like tones (tonal_frames > 0.78 and high line_share)
    if float(sig_feats.get('tonal_frames', 0.0)) > 0.78 and float(sig_feats.get('line_share', 0.0)) > 0.72:
        return None, None

    target_samples = max(int(0.4 * SR), int(round(float(target_dur_s) * SR)))

    # If the recording is shorter than target_dur_s, crossfade-tile or trim cleanly depending on whether it's sustained
    if len(stereo) <= target_samples:
        selected = stereo.copy().astype(np.float64)
        start_s = 0.0
    else:
        # Use Earshot 25ms RMS envelope (1 value per ms) to find the cleanest active window of length target_dur_s
        env_ms = earshot_features.smooth_env(mono, 25)
        win_ms = max(100, int(round(target_dur_s * 1000.0)))
        if len(env_ms) > win_ms + 20:
            # Sliding window integral of log-energy + penalty for dead silence frames
            active_thresh = float(np.max(env_ms)) * 0.06
            is_active = (env_ms >= active_thresh).astype(np.float64)
            csum_env = np.concatenate([[0.0], np.cumsum(env_ms)])
            csum_act = np.concatenate([[0.0], np.cumsum(is_active)])

            step_ms = 50  # 50ms search resolution
            candidates = np.arange(0, len(env_ms) - win_ms, step_ms)
            best_score = -1e9
            best_ms = 0
            for st_ms in candidates:
                ed_ms = st_ms + win_ms
                mean_e = (csum_env[ed_ms] - csum_env[st_ms]) / win_ms
                act_frac = (csum_act[ed_ms] - csum_act[st_ms]) / win_ms
                # Prefer windows with high active fraction (no dropouts) and strong RMS energy
                score = mean_e * (0.35 + 0.65 * act_frac)
                if score > best_score:
                    best_score = score
                    best_ms = int(st_ms)
            start_s = best_ms / 1000.0
        else:
            start_s = 0.0

        st_idx = min(max(0, int(round(start_s * SR))), max(0, len(stereo) - target_samples))
        selected = stereo[st_idx:st_idx + target_samples].copy().astype(np.float64)

    # Normalize clip peak to -1.5 dBFS (0.841)
    clip_peak = float(np.max(np.abs(selected)))
    if clip_peak > 1e-6:
        selected = selected * (0.841395 / clip_peak)

    # Apply smooth raised-cosine fade-in & fade-out so there is never a click or hard cut
    n_sel = len(selected)
    fi_n = min(n_sel // 3, max(64, int(round(fade_in_s * SR))))
    fo_n = min(n_sel // 3, max(64, int(round(fade_out_s * SR))))
    if fi_n > 0:
        fi_curve = 0.5 * (1.0 - np.cos(np.pi * np.linspace(0.0, 1.0, fi_n)))
        selected[:fi_n, 0] *= fi_curve
        selected[:fi_n, 1] *= fi_curve
    if fo_n > 0:
        fo_curve = 0.5 * (1.0 + np.cos(np.pi * np.linspace(0.0, 1.0, fo_n)))
        selected[-fo_n:, 0] *= fo_curve
        selected[-fo_n:, 1] *= fo_curve

    env_info = earshot_features.envelope_times(earshot_audio.to_mono(selected.astype(np.float32)))
    meta = {
        'dur_s': round(n_sel / SR, 3),
        'start_s': round(start_s, 3),
        'onset_s': float(env_info.get('attack_at', 0.0)),
        'tonal_frames': round(float(sig_feats.get('tonal_frames', 0.0)), 3),
        'bandwidth_khz': round(float(sig_feats.get('bandwidth_khz', 0.0)), 2),
    }
    return selected, meta


def fetch_real_openverse_clip(query, target_dur_s, fade_in_s=0.12, fade_out_s=0.18):
    """
    Search Openverse for `query`, download the best licensed recording, verify and trim with Earshot,
    and return `(stereo_array_48k, metadata_dict)`. Returns `(None, None)` if offline or no match.
    """
    candidates = search_openverse_audio(query, max_results=5)
    for item in candidates:
        local_path = download_and_cache_openverse_item(item)
        if not local_path:
            continue
        clip, clip_meta = extract_best_earshot_window(
            local_path,
            target_dur_s=target_dur_s,
            fade_in_s=fade_in_s,
            fade_out_s=fade_out_s,
        )
        if clip is not None:
            lic_code = str(item.get('license') or 'cc0').upper()
            lic_ver = str(item.get('license_version') or '4.0')
            return clip, {
                **clip_meta,
                'source': 'openverse',
                'openverse_id': item.get('id'),
                'title': item.get('title'),
                'creator': item.get('creator'),
                'license': 'CC0 1.0' if lic_code == 'CC0' else ('Public Domain Mark 1.0' if lic_code == 'PDM' else f"CC BY {lic_ver}"),
                'url': item.get('foreign_landing_url') or item.get('download_url'),
                'query': query,
                'file': local_path.replace('\\', '/'),
            }
    return None, None


def synthesize_continuous_foley(foley_type, duration_s, seed=42):
    """
    Multi-layered physical foley generator (48 kHz stereo) used when offline or to reinforce
    continuous environmental texture (rolling ocean surf, car engine + road sand, soaring wind,
    forest wind, crackling fire, rain storm). Pure acoustic/physical foley — zero musical notes!
    """
    from scipy import signal as sg

    n = max(int(0.4 * SR), int(round(float(duration_s) * SR)))
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(int(seed) & 0x7FFFFFFF)
    ft = str(foley_type or 'wind_soar').lower()

    white_l = rng.normal(0.0, 1.0, n)
    white_r = rng.normal(0.0, 1.0, n)

    if ft == 'ocean_waves':
        # Rolling ocean wave crests (0.22 Hz & 0.37 Hz) + breaking surf foam hiss + deep undertow rumble
        low_sos = sg.butter(3, [45, 280], btype='band', fs=SR, output='sos')
        surf_sos = sg.butter(2, [320, 4200], btype='band', fs=SR, output='sos')
        foam_sos = sg.butter(2, [1800, 8500], btype='band', fs=SR, output='sos')

        undertow_l = sg.sosfilt(low_sos, white_l)
        undertow_r = sg.sosfilt(low_sos, white_r)
        surf_l = sg.sosfilt(surf_sos, white_l)
        surf_r = sg.sosfilt(surf_sos, white_r)
        foam_l = sg.sosfilt(foam_sos, white_l)
        foam_r = sg.sosfilt(foam_sos, white_r)

        wave_env1 = 0.42 + 0.58 * (0.5 * (1.0 + np.sin(2.0 * np.pi * 0.24 * t - 0.6))) ** 1.8
        wave_env2 = 0.35 + 0.65 * (0.5 * (1.0 + np.sin(2.0 * np.pi * 0.39 * t + 0.9))) ** 2.2

        sig_l = 0.48 * undertow_l * wave_env1 + 0.42 * surf_l * wave_env1 + 0.25 * foam_l * wave_env2
        sig_r = 0.48 * undertow_r * wave_env1 + 0.42 * surf_r * wave_env2 + 0.25 * foam_r * wave_env1

    elif ft == 'car_drive':
        # Realistic combustion engine cylinder pulses + tire rolling on sand/asphalt + wind rush
        tire_sos = sg.butter(2, [180, 2600], btype='band', fs=SR, output='sos')
        rumble_sos = sg.butter(3, [38, 165], btype='band', fs=SR, output='sos')
        tire_l = sg.sosfilt(tire_sos, white_l)
        tire_r = sg.sosfilt(tire_sos, white_r)
        road_l = sg.sosfilt(rumble_sos, white_l)
        road_r = sg.sosfilt(rumble_sos, white_r)

        # Subtle RPM curve (accelerating then cruising)
        rpm_hz = 34.0 + 14.0 * np.sin(np.pi * np.minimum(1.0, t / max(1.5, duration_s * 0.7)))
        phase = 2.0 * np.pi * np.cumsum(rpm_hz) / SR
        engine_tex = (
            0.45 * np.sin(phase)
            + 0.28 * np.sin(2.0 * phase + 0.4)
            + 0.15 * np.sin(4.0 * phase + 1.1)
        ) * (0.75 + 0.25 * sg.sosfilt(sg.butter(2, 40, btype='low', fs=SR, output='sos'), white_l))

        doppler_l = 0.75 + 0.25 * np.cos(np.pi * (t / max(1.0, duration_s)))
        doppler_r = 0.75 - 0.25 * np.cos(np.pi * (t / max(1.0, duration_s)))

        sig_l = (0.48 * road_l + 0.38 * tire_l + 0.22 * engine_tex) * doppler_l
        sig_r = (0.48 * road_r + 0.38 * tire_r + 0.22 * engine_tex) * doppler_r

    elif ft == 'fire_crackle':
        rumble_sos = sg.butter(2, [60, 320], btype='band', fs=SR, output='sos')
        hiss_sos = sg.butter(2, [1200, 6500], btype='band', fs=SR, output='sos')
        pop_mask = (rng.uniform(0.0, 1.0, n) > 0.9975).astype(np.float64)
        pops = sg.sosfilt(sg.butter(2, [1500, 9000], btype='band', fs=SR, output='sos'), pop_mask * rng.normal(0.0, 4.5, n))
        sig_l = 0.45 * sg.sosfilt(rumble_sos, white_l) + 0.25 * sg.sosfilt(hiss_sos, white_l) + 0.55 * pops
        sig_r = 0.45 * sg.sosfilt(rumble_sos, white_r) + 0.25 * sg.sosfilt(hiss_sos, white_r) + 0.55 * np.roll(pops, 120)

    elif ft == 'rain_storm':
        rain_sos = sg.butter(2, [600, 7800], btype='band', fs=SR, output='sos')
        thunder_sos = sg.butter(3, [32, 140], btype='band', fs=SR, output='sos')
        drops = (rng.uniform(0.0, 1.0, n) > 0.996).astype(np.float64) * rng.normal(0.0, 1.8, n)
        drops_filt = sg.sosfilt(sg.butter(2, [1800, 8500], btype='band', fs=SR, output='sos'), drops)
        thunder_env = np.exp(-((t - min(1.2, duration_s * 0.35)) ** 2) / 0.9)
        sig_l = 0.50 * sg.sosfilt(rain_sos, white_l) + 0.35 * drops_filt + 0.45 * sg.sosfilt(thunder_sos, white_l) * thunder_env
        sig_r = 0.50 * sg.sosfilt(rain_sos, white_r) + 0.35 * np.roll(drops_filt, 85) + 0.45 * sg.sosfilt(thunder_sos, white_r) * thunder_env

    elif ft == 'forest_wind':
        breeze_sos = sg.butter(2, [180, 1900], btype='band', fs=SR, output='sos')
        leaves_sos = sg.butter(2, [2200, 7200], btype='band', fs=SR, output='sos')
        swell = 0.55 + 0.45 * np.sin(2.0 * np.pi * 0.31 * t + 0.3)
        sig_l = 0.55 * sg.sosfilt(breeze_sos, white_l) * swell + 0.30 * sg.sosfilt(leaves_sos, white_l) * (1.0 - 0.4 * swell)
        sig_r = 0.55 * sg.sosfilt(breeze_sos, white_r) * swell + 0.30 * sg.sosfilt(leaves_sos, white_r) * (0.6 + 0.4 * swell)

    else:
        # 'wind_soar' — dynamic high-altitude soaring wind + rushing air gusts
        low_wind = sg.sosfilt(sg.butter(2, [65, 380], btype='band', fs=SR, output='sos'), white_l)
        mid_wind_l = sg.sosfilt(sg.butter(2, [320, 2200], btype='band', fs=SR, output='sos'), white_l)
        mid_wind_r = sg.sosfilt(sg.butter(2, [320, 2200], btype='band', fs=SR, output='sos'), white_r)
        air_hiss_l = sg.sosfilt(sg.butter(2, [2000, 6800], btype='band', fs=SR, output='sos'), white_l)
        air_hiss_r = sg.sosfilt(sg.butter(2, [2000, 6800], btype='band', fs=SR, output='sos'), white_r)

        gust_env = 0.45 + 0.55 * (0.5 * (1.0 + np.sin(2.0 * np.pi * 0.35 * t - 0.4))) ** 1.5
        rush_env = 0.35 + 0.65 * (0.5 * (1.0 + np.sin(2.0 * np.pi * 0.58 * t + 0.8))) ** 1.8

        sig_l = 0.45 * low_wind * gust_env + 0.42 * mid_wind_l * gust_env + 0.22 * air_hiss_l * rush_env
        sig_r = 0.45 * low_wind * gust_env + 0.42 * mid_wind_r * rush_env + 0.22 * air_hiss_r * gust_env

    stereo = np.column_stack([sig_l, sig_r])
    peak = float(np.max(np.abs(stereo)))
    if peak > 1e-6:
        stereo = stereo * (0.80 / peak)

    # Smooth fade-in and fade-out
    fi_n = min(n // 4, max(64, int(0.18 * SR)))
    fo_n = min(n // 4, max(64, int(0.25 * SR)))
    if fi_n > 0:
        fi = 0.5 * (1.0 - np.cos(np.pi * np.linspace(0.0, 1.0, fi_n)))
        stereo[:fi_n, 0] *= fi
        stereo[:fi_n, 1] *= fi
    if fo_n > 0:
        fo = 0.5 * (1.0 + np.cos(np.pi * np.linspace(0.0, 1.0, fo_n)))
        stereo[-fo_n:, 0] *= fo
        stereo[-fo_n:, 1] *= fo

    return stereo, {
        'dur_s': round(n / SR, 3),
        'onset_s': 0.05,
        'source': 'physical_foley_fallback',
        'foley_type': ft,
    }


def main():
    parser = argparse.ArgumentParser(description='Search, download, verify and trim real SFX from Openverse with Earshot.')
    parser.add_argument('--query', '-q', required=True, help='Scene description or Openverse search query')
    parser.add_argument('--duration', '-d', type=float, default=5.0, help='Target clip duration in seconds')
    args = parser.parse_args()

    plan = extract_scene_openverse_queries(args.query)
    clip, meta = fetch_real_openverse_clip(plan['action_query'], target_dur_s=args.duration)
    if clip is None:
        clip, meta = fetch_real_openverse_clip(plan['env_query'], target_dur_s=args.duration)
    if clip is None:
        clip, meta = synthesize_continuous_foley(plan['env_fallback'], duration_s=args.duration)

    print(json.dumps({
        'success': clip is not None,
        'plan': plan,
        'meta': meta,
        'samples': len(clip) if clip is not None else 0,
    }, indent=2))
    return 0


if __name__ == '__main__':
    sys.exit(main())
