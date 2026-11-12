import math, wave, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

K = 4                      # design unit -> px (360x640 design => 1440x2560 supersampled)
W, H = 360 * K, 640 * K
FPS, DUR = 30, 5.0
FONT = "/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf"
CREAM, BROWN, CORAL = (255, 246, 232), (107, 63, 34), (232, 100, 74)

def c01(x): return max(0.0, min(1.0, x))
def back(u):
    u = c01(u); a = 1.70158; b = a + 1
    return 1 + b * (u - 1) ** 3 + a * (u - 1) ** 2
def cubic(u): return 1 - (1 - c01(u)) ** 3

def hexc(h): h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))

def grad(w, h, cx, cy, r, stops):
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.clip(np.sqrt(((xs / w - cx) / r) ** 2 + ((ys / h - cy) / r) ** 2), 0, 1)
    offs = [s[0] for s in stops]
    out = np.stack([np.interp(d, offs, [hexc(s[1])[c] for s in stops]) for c in range(3)], -1)
    return Image.fromarray(out.astype(np.uint8))

def rr_fill(img, box, rad, g):
    x0, y0, x1, y1 = box
    m = Image.new("L", (x1 - x0, y1 - y0), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, x1 - x0 - 1, y1 - y0 - 1), rad, fill=255)
    img.paste(g, (x0, y0), m)

def add_shadow(spr, blur=3 * K, dy=4 * K, alpha=0.45):
    a = spr.split()[3].filter(ImageFilter.GaussianBlur(blur)).point(lambda v: int(v * alpha))
    lay = Image.new("RGBA", spr.size, BROWN + (0,)); lay.putalpha(a)
    sh = Image.new("RGBA", spr.size, (0, 0, 0, 0)); sh.paste(lay, (0, dy))
    return Image.alpha_composite(sh, spr)

# ---------------- background (static) ----------------
yy = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]
top, bot = np.array(hexc("f8e6d2"), np.float32), np.array(hexc("eec2a0"), np.float32)
bg = (top * (1 - yy) + bot * yy) * np.ones((1, W, 1), np.float32)
bg = Image.fromarray(bg.astype(np.uint8)).convert("RGBA")
fx0, fy0, fx1, fy1 = -150 * K, 390 * K, 510 * K, 610 * K
fl = grad(fx1 - fx0, fy1 - fy0, .5, .3, .8, [(0, "e9bf9a"), (1, "d49e76")])
fm = Image.new("L", fl.size, 0); ImageDraw.Draw(fm).ellipse((0, 0, fl.width - 1, fl.height - 1), fill=255)
bg.paste(fl, (fx0, fy0), fm)

# ---------------- jar sprite (static body, eyes per frame) ----------------
OX, OY, SW, SH = 80, 280, 200, 240
def P(x, y): return ((x - OX) * K, (y - OY) * K)
base = Image.new("RGBA", (SW * K, SH * K), (0, 0, 0, 0))
bx0, by0 = map(int, P(108, 338)); bx1, by1 = map(int, P(252, 486))
lx0, ly0 = map(int, P(118, 306)); lx1, ly1 = map(int, P(242, 344))
um = Image.new("L", base.size, 0); ud = ImageDraw.Draw(um)
ud.rounded_rectangle((bx0, by0, bx1, by1), 50 * K, fill=255); ud.rounded_rectangle((lx0, ly0, lx1, ly1), 16 * K, fill=255)
shl = Image.new("RGBA", base.size, BROWN + (0,)); shl.putalpha(um.filter(ImageFilter.GaussianBlur(3 * K)).point(lambda v: int(v * .45)))
sh0 = Image.new("RGBA", base.size, (0, 0, 0, 0)); sh0.paste(shl, (0, 4 * K)); base = Image.alpha_composite(base, sh0)
rr_fill(base, (bx0, by0, bx1, by1), 50 * K, grad(bx1 - bx0, by1 - by0, .35, .3, .9, [(0, "ffcf63"), (.55, "f0a22c"), (1, "b86a10")]))
hl = Image.new("L", base.size, 0); hx, hy = map(int, P(146, 372))
ImageDraw.Draw(hl).ellipse((hx - 20 * K, hy - 30 * K, hx + 20 * K, hy + 30 * K), fill=255)
hl = hl.rotate(-18, center=(hx, hy)).filter(ImageFilter.GaussianBlur(5 * K)).point(lambda v: int(v * .35))
white = Image.new("RGBA", base.size, (255, 255, 255, 0)); white.putalpha(hl); base = Image.alpha_composite(base, white)
rr_fill(base, (lx0, ly0, lx1, ly1), 16 * K, grad(lx1 - lx0, ly1 - ly0, .4, .3, .9, [(0, "d9a779"), (1, "9c6a44")]))
bd = ImageDraw.Draw(base)
def bez(p0, p1, p2, n=40):
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0], (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]) for t in [i / n for i in range(n + 1)]]
for p0, p1, p2 in [((132, 342), (136, 368), (144, 342)), ((196, 342), (201, 376), (210, 342))]:
    for x, y in bez(p0, p1, p2):
        px, py = P(x, y); bd.ellipse((px - 4.5 * K, py - 4.5 * K, px + 4.5 * K, py + 4.5 * K), fill=hexc("ffcf63"))
chk = Image.new("RGBA", base.size, (0, 0, 0, 0)); cd = ImageDraw.Draw(chk)
for cx in (132, 228):
    px, py = P(cx, 424); cd.ellipse((px - 10 * K, py - 6 * K, px + 10 * K, py + 6 * K), fill=CORAL + (140,))
base = Image.alpha_composite(base, chk); bd = ImageDraw.Draw(base)
for x, y in bez((166, 428), (180, 444), (194, 428)):
    px, py = P(x, y); bd.ellipse((px - 2.5 * K, py - 2.5 * K, px + 2.5 * K, py + 2.5 * K), fill=hexc("2b1a10"))

def jar_sprite(look, blink):
    s = base.copy(); d = ImageDraw.Draw(s)
    for cx in (152, 208):
        px, py = P(cx, 396); ry = max(2, 15 * K * blink)
        d.ellipse((px - 13 * K, py - ry, px + 13 * K, py + ry), fill=(255, 250, 240))
        qy = py + look * K * blink; pr = max(1.5, 6.5 * K * blink)
        d.ellipse((px - 6.5 * K, qy - pr, px + 6.5 * K, qy + pr), fill=hexc("2b1a10"))
        if blink > .5: d.ellipse((px + 2 * K - 2 * K, qy - 2 * K - 2 * K, px + 2 * K + 2 * K, qy - 2 * K + 2 * K), fill=(255, 255, 255))
    return s

# ---------------- text sprites ----------------
def font(size): return ImageFont.truetype(FONT, int(size * K))
def text_sprite(txt, size, fill, stroke, scol, pill=None):
    f = font(size); sw = int(stroke / 2 * K)
    l, t, r, b = f.getbbox(txt, anchor="mm", stroke_width=sw)
    tw, th = r - l, b - t
    pad = 70 * 1; w, h = tw + 2 * pad + (36 * K if pill else 0), th + 2 * pad + (14 * K if pill else 0)
    s = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(s)
    if pill: d.rounded_rectangle((w / 2 - tw / 2 - 18 * K, h / 2 - th / 2 - 7 * K, w / 2 + tw / 2 + 18 * K, h / 2 + th / 2 + 7 * K), 40 * K, fill=pill)
    d.text((w / 2, h / 2), txt, font=f, fill=fill, anchor="mm", stroke_width=sw, stroke_fill=scol)
    return add_shadow(s)

TS = 50
W1 = text_sprite("HONEY", TS, CREAM, 7, BROWN)
W2 = text_sprite("NEVER", TS, CREAM, 5, hexc("8c2f1b"), pill=CORAL)
W3 = text_sprite("SPOILS", TS, CREAM, 7, BROWN)

def sub_sprite(parts, size):
    f = font(size); sw = int(5 / 2 * K)
    widths = [f.getlength(p[0]) for p in parts]; total = sum(widths)
    w, h = int(total + 160), int(size * K + 160)
    s = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(s); x = (w - total) / 2
    for (txt, col), wd in zip(parts, widths):
        d.text((x, h / 2), txt, font=f, fill=col, anchor="lm", stroke_width=sw, stroke_fill=BROWN); x += wd
    return add_shadow(s)
S1 = sub_sprite([("Found in Egyptian tombs,", CREAM)], 19)
S2 = sub_sprite([("still ", CREAM), ("edible", hexc("ff7a5c"))], 22)

def place(canvas, spr, cx, cy, s, rot=0, anchor=None):
    if s <= 0.02: return
    w, h = spr.size; ax, ay = anchor if anchor else (w / 2, h / 2)
    spr = spr.resize((max(1, int(w * s)), max(1, int(h * s))), Image.BICUBIC)
    ax, ay = ax * s, ay * s
    if rot: spr = spr.rotate(-rot, resample=Image.BICUBIC, center=(ax, ay))
    canvas.paste(spr, (int(cx * K - ax), int(cy * K - ay)), spr)

fnum = font(40)
def number_group(n, frac):
    w, h = 300 * K, 110 * K; ox, oy = w // 2, 70 * K
    s = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(s)
    d.text((ox, oy), f"{n:,} YEARS", font=fnum, fill=CREAM, anchor="ms", stroke_width=int(6 / 2 * K), stroke_fill=BROWN)
    bx0, bx1 = ox - 130 * K, ox + 130 * K; y0, y1 = oy + 14 * K, oy + 32 * K
    d.rounded_rectangle((bx0, y0, bx1, y1), 9 * K, fill=(185, 138, 102, 140))
    fw = 260 * K * frac
    if fw > 2: d.rounded_rectangle((bx0, y0, bx0 + fw, y1), min(9 * K, fw / 2), fill=hexc("f0a22c"))
    return add_shadow(s), (ox, oy)

# ---------------- grain / vignette ----------------
rng = np.random.default_rng(7)
noise = rng.normal(0, 1, (H // 2, W // 2, 1)).astype(np.float32)
yv, xv = np.mgrid[0:H // 2, 0:W // 2].astype(np.float32)
vig = (1 - 0.14 * (((xv / (W / 2) - .5) ** 2 + (yv / (H / 2) - .5) ** 2) * 2))[..., None]

# ---------------- frame ----------------
def frame(t):
    cv = bg.copy()
    # jar motion
    y, sx, sy, rot = 0.0, 1.0, 1.0, 0.0
    if t < 0.4:
        u = t / 0.4; y = -430 * (1 - u * u); sx, sy = .92, 1.14
    else:
        v = t - 0.4; s = math.exp(-5 * v) * math.cos(16 * v)
        sx = 1 + .2 * s + .012 * math.sin(t * 3.2); sy = 1 - .28 * s - .012 * math.sin(t * 3.2)
    if 3.3 < t < 3.85:
        h = (t - 3.3) / .55; y -= 17 * math.sin(math.pi * h); sy += .08 * math.sin(math.pi * h); sx -= .05 * math.sin(math.pi * h)
    if t > 4.4: rot = 5 * math.sin((t - 4.4) * 24) * math.exp(-(t - 4.4) * 2.2)
    hgt = max(0, -y) / 430
    # contact shadow
    sh = Image.new("RGBA", (1100, 320), (0, 0, 0, 0)); rx = 82 * (1 - .5 * hgt) * sx * K
    ImageDraw.Draw(sh).ellipse((550 - rx, 160 - 12 * K, 550 + rx, 160 + 12 * K), fill=(122, 74, 38, int(255 * .35 * (1 - .7 * hgt))))
    sh = sh.filter(ImageFilter.GaussianBlur(5 * K)); cv.paste(sh, (int(180 * K - 550), int(486 * K - 160)), sh)
    # eyes
    look = -3 + 6 * c01((t - 1.6) / .4); bl = 1.0
    for a, b in ((2.2, 2.36), (4.0, 4.14)):
        if a < t < b: bl = abs(1 - 2 * (t - a) / (b - a)) * .9 + .1
    spr = jar_sprite(look, bl)
    ax, ay = (180 - OX) * K, (486 - OY) * K
    place(cv, spr, 180, 486 + y, 1, 0, None) if False else None
    w0, h0 = spr.size
    spr = spr.resize((int(w0 * sx), int(h0 * sy)), Image.BICUBIC); axs, ays = ax * sx, ay * sy
    if abs(rot) > .01: spr = spr.rotate(-rot, resample=Image.BICUBIC, center=(axs, ays))
    cv.paste(spr, (int(180 * K - axs), int((486 + y) * K - ays)), spr)
    # title words, number, subtitle
    r1 = c01((t - .8) / .5); r2 = c01((t - 1.05) / .5); r3 = c01((t - 1.3) / .5)
    place(cv, W1, 180, 118, back((t - .8) / .35), -2 * (1 - r1))
    place(cv, W2, 180, 182, back((t - 1.05) / .35), 2 * (1 - r2))
    place(cv, W3, 180, 246, back((t - 1.3) / .35), -2 * (1 - r3))
    n = cubic((t - 1.9) / 1.3); g, anc = number_group(round(3000 * n), n)
    place(cv, g, 180, 532, back((t - 1.8) / .35), 0, anc)
    place(cv, S1, 180, 580, back((t - 3.0) / .35))
    place(cv, S2, 180, 606, back((t - 3.3) / .35))
    # camera push-in, downscale (anti-alias), grain + vignette
    z = 1 + .05 * (t / DUR); cw, ch = W / z, H / z
    box = ((W - cw) / 2, (H - ch) / 2, (W + cw) / 2, (H + ch) / 2)
    im = cv.convert("RGB").resize((W // 2, H // 2), Image.LANCZOS, box=box)
    a = np.asarray(im, np.float32) * (1 + .035 * noise) * vig
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

# ---------------- audio ----------------
SR = 44100
aud = np.zeros(int(SR * DUR), np.float32)
def add(t0, sig, g=1.0):
    i = int(t0 * SR); j = min(len(aud), i + len(sig))
    if i < len(aud): aud[i:j] += sig[:j - i] * g
def tone(f0, f1, dur, decay, harm=False):
    n = int(SR * dur); tt = np.arange(n) / SR; f = f0 + (f1 - f0) * (tt / dur)
    ph = 2 * np.pi * np.cumsum(f) / SR; s = np.sin(ph) + (.35 * np.sin(4 * ph) if harm else 0)
    return (s * np.exp(-tt * decay)).astype(np.float32)
add(0.4, tone(150, 45, .3, 14), .9)                                    # impact thud
nz = rng.normal(0, 1, int(SR * .35)).astype(np.float32); k = np.ones(40) / 40
nz = np.convolve(nz, k, "same") * np.hanning(len(nz)); add(0.05, nz, .5)   # fall whoosh
for t0 in (.8, 1.05, 1.3, 1.8, 3.0, 3.3): add(t0, tone(520, 900, .12, 30, True), .45)  # pops
add(3.3, tone(280, 620, .16, 14), .35); add(3.85, tone(120, 50, .2, 18), .5)           # hop + land
for i, t0 in enumerate(np.arange(1.9, 3.2, .1)): add(float(t0), tone(900 + 25 * i, 900 + 25 * i, .03, 90), .12)  # counter ticks
notes = [523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33]   # marimba bed, 120 bpm eighths
for i in range(int(DUR / .25)):
    f = notes[i % 8]; add(i * .25, (tone(f, f, .4, 9) + .3 * tone(f * 4, f * 4, .4, 22)), .09)
aud *= np.clip(np.minimum(1, (DUR - np.arange(len(aud)) / SR) / .4), 0, 1)
aud = (aud / max(1e-6, np.abs(aud).max()) * .85 * 32767).astype(np.int16)
with wave.open("/tmp/clay.wav", "wb") as wf:
    wf.setnchannels(1); wf.setsampwidth(2); wf.setframerate(SR); wf.writeframes(aud.tobytes())

if __name__ == "__main__":
    only = [float(a) for a in sys.argv[1:]]
    if only:
        for t in only: frame(t).save(f"/tmp/frames/test_{t:.2f}.png")
    else:
        for i in range(int(FPS * DUR)):
            frame(min(i / FPS, DUR)).save(f"/tmp/frames/f{i:03d}.png")
        print("frames done")
