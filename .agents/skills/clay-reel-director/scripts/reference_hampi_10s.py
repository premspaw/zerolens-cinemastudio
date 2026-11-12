import math, wave, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

K = 4
W, H = 360 * K, 640 * K
FPS, DUR = 30, 10.0
FONT = "/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf"
CREAM, BROWN, CORAL, GOLD = (255, 246, 232), (107, 63, 34), (232, 100, 74), (255, 207, 99)
rng = np.random.default_rng(11)

def c01(x): return max(0.0, min(1.0, x))
def back(u):
    u = c01(u); a = 1.70158; b = a + 1
    return 1 + b * (u - 1) ** 3 + a * (u - 1) ** 2
def cubic(u): return 1 - (1 - c01(u)) ** 3
def hexc(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

def grad(w, h, cx, cy, r, stops):
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.clip(np.sqrt(((xs / w - cx) / r) ** 2 + ((ys / h - cy) / r) ** 2), 0, 1)
    offs = [s[0] for s in stops]
    out = np.stack([np.interp(d, offs, [hexc(s[1])[c] for s in stops]) for c in range(3)], -1)
    return Image.fromarray(out.astype(np.uint8))

def shape_fill(img, box, g, kind="rr", rad=0, corners=None):
    x0, y0, x1, y1 = [int(v) for v in box]
    m = Image.new("L", (x1 - x0, y1 - y0), 0); d = ImageDraw.Draw(m)
    if kind == "ell": d.ellipse((0, 0, x1 - x0 - 1, y1 - y0 - 1), fill=255)
    else: d.rounded_rectangle((0, 0, x1 - x0 - 1, y1 - y0 - 1), rad, fill=255, **({"corners": corners} if corners else {}))
    img.paste(g, (x0, y0), m)
    return m

def add_shadow(spr, blur=3 * K, dy=4 * K, alpha=0.45):
    a = spr.split()[3].filter(ImageFilter.GaussianBlur(blur)).point(lambda v: int(v * alpha))
    lay = Image.new("RGBA", spr.size, BROWN + (0,)); lay.putalpha(a)
    sh = Image.new("RGBA", spr.size, (0, 0, 0, 0)); sh.paste(lay, (0, dy))
    return Image.alpha_composite(sh, spr)

def bez(p0, p1, p2, n=40):
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0], (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]) for t in [i / n for i in range(n + 1)]]

def stroke_path(d, pts, wid, col, P):
    for x, y in pts:
        px, py = P(x, y); d.ellipse((px - wid * K / 2, py - wid * K / 2, px + wid * K / 2, py + wid * K / 2), fill=col)

# ---------------- background: Hampi sunset, boulder hills, sandy floor ----------------
yy = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]
top, bot = np.array(hexc("f7d3ae"), np.float32), np.array(hexc("f0ab82"), np.float32)
bg = Image.fromarray(((top * (1 - yy) + bot * yy) * np.ones((1, W, 1), np.float32)).astype(np.uint8)).convert("RGBA")
glow = Image.new("RGBA", bg.size, (0, 0, 0, 0)); gd = ImageDraw.Draw(glow)
sx_, sy_ = 285 * K, 160 * K
gd.ellipse((sx_ - 60 * K, sy_ - 60 * K, sx_ + 60 * K, sy_ + 60 * K), fill=(255, 238, 205, 120))
glow = glow.filter(ImageFilter.GaussianBlur(14 * K)); bg = Image.alpha_composite(bg, glow)
ImageDraw.Draw(bg).ellipse((sx_ - 30 * K, sy_ - 30 * K, sx_ + 30 * K, sy_ + 30 * K), fill=(255, 232, 190, 255))
def ell(cx, cy, rx, ry, c0, c1):
    box = ((cx - rx) * K, (cy - ry) * K, (cx + rx) * K, (cy + ry) * K)
    shape_fill(bg, box, grad(int(box[2] - box[0]), int(box[3] - box[1]), .4, .25, .9, [(0, c0), (1, c1)]), "ell")
for a in [(70, 462, 85, 42, "e6b79f", "cf9a85"), (290, 458, 95, 52, "e2b09a", "c98f7a"), (180, 466, 70, 30, "dfae98", "c58b77")]: ell(*a)
for a in [(40, 480, 105, 58, "d9a088", "b27560"), (318, 482, 120, 74, "cf957e", "a96d59"), (190, 486, 120, 34, "d6a089", "b47b66")]: ell(*a)
ell(180, 560, 330, 110, "ecc99d", "d7a979")

# ---------------- character sprites ----------------
def P_(ox, oy): return lambda x, y: ((x - ox) * K, (y - oy) * K)
BOX, BOY, BSW, BSH = 80, 330, 200, 175
PB = P_(BOX, BOY)
def make_boulder():
    s = Image.new("RGBA", (BSW * K, BSH * K), (0, 0, 0, 0))
    x0, y0 = map(int, PB(105, 356)); x1, y1 = map(int, PB(255, 486))
    um = Image.new("L", s.size, 0); ImageDraw.Draw(um).rounded_rectangle((x0, y0, x1, y1), 58 * K, fill=255)
    sh = Image.new("RGBA", s.size, BROWN + (0,)); sh.putalpha(um.filter(ImageFilter.GaussianBlur(3 * K)).point(lambda v: int(v * .45)))
    t = Image.new("RGBA", s.size, (0, 0, 0, 0)); t.paste(sh, (0, 4 * K)); s = Image.alpha_composite(t, s)
    m = shape_fill(s, (x0, y0, x1, y1), grad(x1 - x0, y1 - y0, .35, .3, .9, [(0, "e6cbbb"), (.55, "b38f7e"), (1, "7d5f52")]), "rr", 58 * K)
    sp = Image.new("RGBA", s.size, (0, 0, 0, 0)); sd = ImageDraw.Draw(sp)
    for _ in range(90):
        px, py = rng.uniform(x0, x1), rng.uniform(y0, y1)
        if m.getpixel((int(px - x0) % (x1 - x0), int(py - y0) % (y1 - y0))) > 200:
            r = rng.uniform(.8, 2.2) * K; col = (90, 66, 58, 150) if rng.random() < .6 else (245, 225, 210, 150)
            sd.ellipse((px - r, py - r, px + r, py + r), fill=col)
    s = Image.alpha_composite(s, sp)
    hl = Image.new("L", s.size, 0); hx, hy = map(int, PB(150, 392))
    ImageDraw.Draw(hl).ellipse((hx - 18 * K, hy - 24 * K, hx + 18 * K, hy + 24 * K), fill=255)
    hl = hl.rotate(-16, center=(hx, hy)).filter(ImageFilter.GaussianBlur(5 * K)).point(lambda v: int(v * .32))
    wh = Image.new("RGBA", s.size, (255, 255, 255, 0)); wh.putalpha(hl); s = Image.alpha_composite(s, wh)
    ch = Image.new("RGBA", s.size, (0, 0, 0, 0)); cd = ImageDraw.Draw(ch)
    for cx in (138, 222):
        px, py = PB(cx, 432); cd.ellipse((px - 10 * K, py - 6 * K, px + 10 * K, py + 6 * K), fill=CORAL + (130,))
    return Image.alpha_composite(s, ch)
BOULDER = make_boulder()
CRACK = [(180, 357), (172, 374), (189, 391), (176, 409), (187, 427), (178, 446), (184, 470)]

def boulder_sprite(look, blink, ow, crack_n):
    s = BOULDER.copy(); d = ImageDraw.Draw(s)
    for cx in (155, 205):
        px, py = PB(cx, 408); ry = max(2, 14 * K * blink)
        d.ellipse((px - 12 * K, py - ry, px + 12 * K, py + ry), fill=(255, 250, 240))
        qy = py + look * K * blink; pr = max(1.5, 6 * K * blink)
        d.ellipse((px - 6 * K, qy - pr, px + 6 * K, qy + pr), fill=hexc("2b1a10"))
        if blink > .5: d.ellipse((px, qy - 4 * K, px + 4 * K, qy), fill=(255, 255, 255))
    if ow:
        px, py = PB(180, 440); d.ellipse((px - 7 * K, py - 9 * K, px + 7 * K, py + 9 * K), fill=hexc("2b1a10"))
    else:
        stroke_path(d, bez((166, 436), (180, 452), (194, 436)), 5, hexc("2b1a10"), PB)
    n = int(crack_n)
    pts = CRACK[:n + 1]
    if n < len(CRACK) - 1 and crack_n > 0:
        a, b = CRACK[n], CRACK[n + 1]; f = crack_n - n; pts = pts + [(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)]
    if crack_n > 0:
        seg = []
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            seg += [(x0 + (x1 - x0) * i / 12, y0 + (y1 - y0) * i / 12) for i in range(13)]
        stroke_path(d, seg, 3.2, (62, 42, 36), PB)
    return s

def tier_sprite(w, h, door=False, cap=False):
    top = 46 if cap else 10; cw, chh = w + 40, h + top + 24
    s = Image.new("RGBA", (cw * K, chh * K), (0, 0, 0, 0))
    x0, y0, x1, y1 = 20 * K, top * K, (20 + w) * K, (top + h) * K
    shape_fill(s, (x0, y0, x1, y1), grad(x1 - x0, y1 - y0, .35, .25, .9, [(0, "ecd5c6"), (1, "b39280")]), "rr", 12 * K)
    d = ImageDraw.Draw(s)
    d.rounded_rectangle((x0 + 8 * K, y0 + 4 * K, x1 - 8 * K, y0 + 8 * K), 2 * K, fill=(255, 255, 255, 70))
    d.rounded_rectangle((x0 + 6 * K, y1 - 7 * K, x1 - 6 * K, y1 - 4 * K), 2 * K, fill=(120, 90, 76, 90))
    cx = (cw / 2) * K
    if door: d.rounded_rectangle((cx - 17 * K, y1 - 36 * K, cx + 17 * K, y1), 17 * K, fill=(78, 54, 46), corners=(True, True, False, False))
    if cap:
        d.rounded_rectangle((cx - 3 * K, y0 - 26 * K, cx + 3 * K, y0 + 2 * K), 3 * K, fill=GOLD)
        d.ellipse((cx - 9 * K, y0 - 36 * K, cx + 9 * K, y0 - 18 * K), fill=GOLD)
        d.ellipse((cx - 5 * K, y0 - 33 * K, cx - 1 * K, y0 - 27 * K), fill=(255, 240, 200))
    return add_shadow(s), (cw / 2 * K, (top + h) * K), (cx, y0)
TIERS = [  # (w, h, bottom_y, drop_time, kwargs)
    (230, 42, 486, 5.30, dict(door=True)), (190, 42, 444, 5.62, {}), (150, 42, 402, 5.94, {}), (110, 42, 360, 6.26, {}),
    (80, 46, 318, 6.70, dict(cap=True))]
TS = [tier_sprite(w, h, **kw) for (w, h, b, t0, kw) in TIERS]

def cap_with_face(blink):
    spr, anc, (cx, y0) = TS[4]; s = spr.copy(); d = ImageDraw.Draw(s)
    for dx in (-15, 15):
        px, py = cx + dx * K, y0 + 20 * K; ry = max(2, 9.5 * K * blink)
        d.ellipse((px - 8 * K, py - ry, px + 8 * K, py + ry), fill=(255, 250, 240))
        pr = max(1.5, 4.5 * K * blink); d.ellipse((px - 4.5 * K, py - pr, px + 4.5 * K, py + pr), fill=hexc("2b1a10"))
    for x, y in bez((-8, 32), (0, 41), (8, 32)):
        d.ellipse((cx + x * K - 1.5 * K, y0 + y * K - 1.5 * K, cx + x * K + 1.5 * K, y0 + y * K + 1.5 * K), fill=hexc("2b1a10"))
    for dx in (-24, 24):
        px, py = cx + dx * K, y0 + 30 * K; d.ellipse((px - 6 * K, py - 4 * K, px + 6 * K, py + 4 * K), fill=CORAL + (130,))
    return s, anc

def make_wedge():
    s = Image.new("RGBA", (60 * K, 60 * K), (0, 0, 0, 0)); d = ImageDraw.Draw(s)
    tri = [(13 * K, 8 * K), (47 * K, 8 * K), (30 * K, 44 * K)]
    d.polygon(tri, fill=(132, 150, 165)); d.line(tri + [tri[0]], fill=(132, 150, 165), width=6 * K, joint="curve")
    d.polygon([(15 * K, 10 * K), (30 * K, 10 * K), (30 * K, 40 * K)], fill=(168, 184, 197))
    return add_shadow(s)
WEDGE = make_wedge()
def make_mallet():
    s = Image.new("RGBA", (140 * K, 90 * K), (0, 0, 0, 0)); d = ImageDraw.Draw(s)
    d.rounded_rectangle((28 * K, 40 * K, 112 * K, 50 * K), 5 * K, fill=(156, 106, 68))
    d.rounded_rectangle((12 * K, 16 * K, 46 * K, 74 * K), 9 * K, fill=(125, 140, 152))
    d.rounded_rectangle((16 * K, 20 * K, 26 * K, 70 * K), 5 * K, fill=(170, 184, 196))
    return add_shadow(s)
MALLET = make_mallet()

# ---------------- text ----------------
def font(size): return ImageFont.truetype(FONT, max(8, int(size * K)))
def text_sprite(txt, size, fill, stroke, scol, pill=None, maxw=300):
    f = font(size); wd = f.getlength(txt)
    if wd > maxw * K: size = size * maxw * K / wd; f = font(size)
    sw = int(stroke / 2 * K); l, t, r, b = f.getbbox(txt, anchor="mm", stroke_width=sw)
    tw, th = r - l, b - t; pad = 70
    w, h = int(tw + 2 * pad + (36 * K if pill else 0)), int(th + 2 * pad + (14 * K if pill else 0))
    s = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(s)
    if pill: d.rounded_rectangle((w / 2 - tw / 2 - 18 * K, h / 2 - th / 2 - 7 * K, w / 2 + tw / 2 + 18 * K, h / 2 + th / 2 + 7 * K), 40 * K, fill=pill)
    d.text((w / 2, h / 2), txt, font=f, fill=fill, anchor="mm", stroke_width=sw, stroke_fill=scol)
    return add_shadow(s)
def sub_sprite(parts, size, maxw=310):
    tot = sum(font(size).getlength(p[0]) for p in parts)
    if tot > maxw * K: size = size * maxw * K / tot
    f = font(size); sw = int(5 / 2 * K); widths = [f.getlength(p[0]) for p in parts]; total = sum(widths)
    w, h = int(total + 160), int(size * K + 160)
    s = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(s); x = (w - total) / 2
    for (txt, col), wd in zip(parts, widths):
        d.text((x, h / 2), txt, font=f, fill=col, anchor="lm", stroke_width=sw, stroke_fill=BROWN); x += wd
    return add_shadow(s)
CO2, BR2 = hexc("8c2f1b"), BROWN
HOW = text_sprite("HOW", 50, CREAM, 7, BR2); HAMPI = text_sprite("HAMPI", 50, CREAM, 5, CO2, pill=CORAL); WAS = text_sprite("WAS BUILT?", 46, CREAM, 7, BR2)
SPL = text_sprite("SPLIT IT", 50, CREAM, 7, BR2); WED = text_sprite("WITH WEDGES", 40, CREAM, 5, CO2, pill=CORAL, maxw=250)
STK = text_sprite("STACK IT", 50, CREAM, 7, BR2); BBB = text_sprite("BLOCK BY BLOCK", 40, CREAM, 5, CO2, pill=CORAL, maxw=250)
BLT = text_sprite("BUILT BY", 50, CREAM, 7, BR2); VJ = text_sprite("VIJAYANAGARA", 40, CREAM, 5, CO2, pill=CORAL, maxw=250)
SB = sub_sprite([("Hammer + wedge = granite blocks", CREAM)], 19)
SC1 = sub_sprite([("Stone posts and beams,", CREAM)], 19); SC2 = sub_sprite([("capped by ", CREAM), ("granite slabs", hexc("ff7a5c"))], 21)
SD1 = sub_sprite([("1336–1570 · Hampi, Karnataka", CREAM)], 19); SD2 = sub_sprite([("UNESCO", hexc("ff7a5c")), (" World Heritage Site", CREAM)], 21)
fnum = font(40)
def number_group(label, frac):
    w, h = 300 * K, 110 * K; ox, oy = w // 2, 70 * K
    s = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(s)
    d.text((ox, oy), label, font=fnum, fill=CREAM, anchor="ms", stroke_width=int(6 / 2 * K), stroke_fill=BROWN)
    bx0, bx1 = ox - 130 * K, ox + 130 * K; y0, y1 = oy + 14 * K, oy + 32 * K
    d.rounded_rectangle((bx0, y0, bx1, y1), 9 * K, fill=(185, 138, 102, 140))
    fw = 260 * K * frac
    if fw > 2: d.rounded_rectangle((bx0, y0, bx0 + fw, y1), min(9 * K, fw / 2), fill=hexc("f0a22c"))
    return add_shadow(s), (ox, oy)

def place(cv, spr, cx, cy, s, rot=0, anchor=None):
    if s <= 0.02: return
    w, h = spr.size; ax, ay = anchor if anchor else (w / 2, h / 2)
    spr = spr.resize((max(1, int(w * s)), max(1, int(h * s))), Image.BICUBIC); ax, ay = ax * s, ay * s
    if rot: spr = spr.rotate(-rot, resample=Image.BICUBIC, center=(ax, ay))
    cv.paste(spr, (int(cx * K - ax), int(cy * K - ay)), spr)
def place2(cv, spr, anchor, ax_d, ay_d, sx, sy, rot=0):
    w, h = spr.size; ax, ay = anchor
    spr = spr.resize((max(1, int(w * sx)), max(1, int(h * sy))), Image.BICUBIC); ax, ay = ax * sx, ay * sy
    if abs(rot) > .01: spr = spr.rotate(-rot, resample=Image.BICUBIC, center=(ax, ay))
    cv.paste(spr, (int(ax_d * K - ax), int(ay_d * K - ay)), spr)
def vis(t, tin, tout):
    if t < tin: return 0.0
    if t < tout: return back((t - tin) / .35)
    return max(0.0, 1 - cubic((t - tout) / .22))
def contact(cv, cx, cy, rxd, a):
    if a <= 0.01: return
    sh = Image.new("RGBA", (1500, 320), (0, 0, 0, 0)); rx = rxd * K
    ImageDraw.Draw(sh).ellipse((750 - rx, 160 - 12 * K, 750 + rx, 160 + 12 * K), fill=(122, 74, 38, int(255 * a)))
    sh = sh.filter(ImageFilter.GaussianBlur(5 * K)); cv.paste(sh, (int(cx * K - 750), int(cy * K - 160)), sh)

CAPS = [(HOW, 118, .5, 2.4, -2), (HAMPI, 182, .75, 2.4, 2), (WAS, 246, 1.0, 2.4, -2),
        (SPL, 128, 2.6, 5.0, -2), (WED, 192, 2.8, 5.0, 2),
        (STK, 128, 5.2, 7.6, -2), (BBB, 192, 5.4, 7.6, 2),
        (BLT, 128, 7.8, 99, -2), (VJ, 192, 8.0, 99, 2)]
SUBS = [(SB, 590, 3.0, 5.0), (SC1, 580, 5.6, 7.6), (SC2, 606, 5.85, 7.6), (SD1, 580, 8.5, 99), (SD2, 606, 8.9, 99)]
HITS = [3.175, 3.525, 3.875]; BURST = 4.3
CHUNKS = [(i * 36 + rng.uniform(-10, 10), rng.uniform(110, 190), rng.uniform(6, 11)) for i in range(10)]
CHUNKCOL = [(176, 140, 124), (150, 118, 104), (205, 172, 154), (132, 100, 88)]

def drop_motion(t, t0, bottom, amp=1.0):
    if t < t0: return None
    if t < t0 + .28:
        u = (t - t0) / .28; return -(bottom + 70) * (1 - u * u), .94, 1.1
    v = t - t0 - .28; s = math.exp(-6 * v) * math.cos(18 * v)
    return 0.0, 1 + .14 * amp * s, 1 - .2 * amp * s

rngn = np.random.default_rng(7)
noise = rngn.normal(0, 1, (H // 2, W // 2, 1)).astype(np.float32)
yv, xv = np.mgrid[0:H // 2, 0:W // 2].astype(np.float32)
vig = (1 - 0.14 * (((xv / (W / 2) - .5) ** 2 + (yv / (H / 2) - .5) ** 2) * 2))[..., None]

def frame(t):
    cv = bg.copy()
    # ----- boulder (0 .. BURST) -----
    if t < BURST + .12:
        y, sx, sy = 0.0, 1.0, 1.0
        if t < .4: u = t / .4; y = -430 * (1 - u * u); sx, sy = .92, 1.14
        else: v = t - .4; s = math.exp(-5 * v) * math.cos(16 * v); sx, sy = 1 + .2 * s, 1 - .28 * s
        for h in HITS:
            dt = t - h
            if 0 < dt < .12: sy -= .06 * math.sin(math.pi * dt / .12); sx += .03 * math.sin(math.pi * dt / .12)
        jx = 0.0
        if 4.05 < t < BURST:
            q = c01((t - 4.05) / (BURST - 4.05)); sx += .1 * q; sy += .1 * q; jx = 2.2 * math.sin(t * 90)
        hgt = max(0, -y) / 430
        contact(cv, 180, 486, 78 * (1 - .5 * hgt) * sx, .35 * (1 - .7 * hgt) * (1 - c01((t - BURST) / .1)))
        squint = 3.0 < t < BURST
        bl = .35 if squint else 1.0
        for a, b in ((2.55, 2.7),):
            if a < t < b: bl = abs(1 - 2 * (t - a) / (b - a)) * .9 + .1
        look = -3 if t < 2.5 else 0
        spr = boulder_sprite(look, bl, 3.1 < t < BURST, 6.0 * c01((t - HITS[0]) / 1.05))
        if t >= BURST: sx *= 1 - cubic((t - BURST) / .12); sy *= 1 - cubic((t - BURST) / .12)
        if sx > .03 and sy > .03: place2(cv, spr, ((180 - BOX) * K, (486 - BOY) * K), 180 + jx, 486 + y, sx, sy)
    # ----- wedge + mallet -----
    sink = sum(7 * cubic((t - h) / .06) for h in HITS)
    wtop = 326 + sink; wp = vis(t, 2.85, 4.1)
    if wp > 0: place(cv, WEDGE, 180, wtop + 18, wp, 0, (30 * K, 26 * K))
    mp = vis(t, 2.95, 4.1)
    if mp > 0:
        rot = 50.0
        for h in HITS:
            u = (t - (h - .175)) / .35
            if 0 <= u < 1: rot = 50 * math.cos(math.pi * u) ** 2
        place(cv, MALLET, 260, wtop - 27 + 0.0, mp, rot, (110 * K, 45 * K))
    # ----- burst: puffs + chunks -----
    if BURST <= t < BURST + .9:
        dt = t - BURST
        for i in range(6):
            ang = math.radians(i * 60 + 15); r = 8 + 34 * cubic(dt / .35); r *= max(0, 1 - c01((dt - .25) / .25))
            px, py = 180 + math.cos(ang) * 38 * cubic(dt / .4), 430 + math.sin(ang) * 30 * cubic(dt / .4)
            if r > 1: ImageDraw.Draw(cv).ellipse(((px - r) * K, (py - r) * K, (px + r) * K, (py + r) * K), fill=(246, 236, 226, 255))
        for i, (a, v, r0) in enumerate(CHUNKS):
            ang = math.radians(a); px = 180 + math.cos(ang) * v * dt; py = 430 + math.sin(ang) * v * dt - 60 * dt + 500 * dt * dt
            r = r0 * max(0, 1 - c01((dt - .4) / .5))
            if r > .5: ImageDraw.Draw(cv).ellipse(((px - r) * K, (py - r) * K, (px + r) * K, (py + r) * K), fill=CHUNKCOL[i % 4])
    # ----- temple tower -----
    contact(cv, 180, 486, 128, .35 * c01((t - 5.3) / .15) if t >= 5.3 else 0)
    for k, (w, h, bottom, t0, kw) in enumerate(TIERS):
        mo = drop_motion(t, t0, bottom, 1.0 if k < 4 else 1.4)
        if mo is None: continue
        y, sx, sy = mo
        hs = 8.0 + k * .07
        if t > hs + k * .07 and t < hs + k * .07 + .45:
            hp = (t - hs - k * .07) / .45; y -= (14 + 3 * k) * math.sin(math.pi * hp); sy += .06 * math.sin(math.pi * hp); sx -= .04 * math.sin(math.pi * hp)
        rot = 0.0
        if k == 4 and t > 9.2: rot = 6 * math.sin((t - 9.2) * 26) * math.exp(-(t - 9.2) * 2.5)
        if k == 4:
            bl = 1.0
            for a, b in ((7.9, 8.05), (9.5, 9.64)):
                if a < t < b: bl = abs(1 - 2 * (t - a) / (b - a)) * .9 + .1
            spr, anc = cap_with_face(bl)
        else: spr, anc, _ = TS[k]
        place2(cv, spr, anc, 180, bottom + y, sx, sy, rot)
    # ----- captions, number, subtitles -----
    for spr, cy, tin, tout, r0 in CAPS:
        place(cv, spr, 180, cy, vis(t, tin, tout), r0 * (1 - c01((t - tin) / .5)))
    n = cubic((t - 8.4) / 1.3); g, anc = number_group(f"{round(234 * n)} YEARS", n)
    place(cv, g, 180, 532, vis(t, 8.2, 99), 0, anc)
    for spr, cy, tin, tout in SUBS: place(cv, spr, 180, cy, vis(t, tin, tout))
    # ----- camera, grain, vignette -----
    z = 1 + .05 * (t / DUR); cw, ch = W / z, H / z
    box = ((W - cw) / 2, (H - ch) / 2, (W + cw) / 2, (H + ch) / 2)
    im = cv.convert("RGB").resize((W // 2, H // 2), Image.LANCZOS, box=box)
    a = np.asarray(im, np.float32) * (1 + .035 * noise) * vig
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

# ---------------- audio ----------------
SR = 44100; aud = np.zeros(int(SR * DUR), np.float32)
def add(t0, sig, g=1.0):
    i = int(t0 * SR); j = min(len(aud), i + len(sig))
    if 0 <= i < len(aud): aud[i:j] += sig[:j - i] * g
def tone(f0, f1, dur, decay, harm=False):
    n = int(SR * dur); tt = np.arange(n) / SR; f = f0 + (f1 - f0) * (tt / dur)
    ph = 2 * np.pi * np.cumsum(f) / SR; s = np.sin(ph) + (.35 * np.sin(4 * ph) if harm else 0)
    return (s * np.exp(-tt * decay)).astype(np.float32)
def noise_burst(dur, decay, lp=1):
    n = int(SR * dur); x = rng.normal(0, 1, n).astype(np.float32)
    if lp > 1: x = np.convolve(x, np.ones(lp) / lp, "same")
    return x * np.exp(-np.arange(n) / SR * decay)
add(.4, tone(150, 45, .3, 14), .9); add(.05, np.convolve(rng.normal(0, 1, int(SR * .35)), np.ones(40) / 40, "same").astype(np.float32) * np.hanning(int(SR * .35)), .5)
pops = [c[2] for c in CAPS] + [2.85, 2.95] + [s[2] for s in SUBS] + [8.2]
for t0 in pops: add(t0, tone(520, 900, .12, 30, True), .4)
for h in HITS: add(h, tone(1300, 900, .05, 60) + noise_burst(.05, 90) * .6, .7)
for i in range(14): add(3.2 + i * .075, noise_burst(.03, 120, 6), .35 * (.4 + i / 14))
add(BURST, tone(110, 40, .45, 7), 1.0); add(BURST, noise_burst(.35, 9, 12), .9)
for k, f in enumerate((110, 125, 140, 160)): add(TIERS[k][3] + .28, tone(f * 1.2, f * .5, .22, 16), .8)
add(TIERS[4][3] + .28, tone(300, 700, .18, 12), .5)
for i, t0 in enumerate(np.arange(8.4, 9.7, .1)): add(float(t0), tone(900 + 25 * i, 900 + 25 * i, .03, 90), .12)
for k in range(5): add(8.0 + k * .07, tone(600 + 120 * k, 900 + 120 * k, .1, 20, True), .3)
notes = [587.33, 659.25, 739.99, 880.0, 987.77, 880.0, 739.99, 659.25]
for i in range(int(DUR / .25)):
    f = notes[i % 8]; add(i * .25, tone(f, f, .4, 9) + .3 * tone(f * 4, f * 4, .4, 22), .07)
aud *= np.clip(np.minimum(1, (DUR - np.arange(len(aud)) / SR) / .5), 0, 1)
aud = (aud / max(1e-6, np.abs(aud).max()) * .85 * 32767).astype(np.int16)
with wave.open("/tmp/hampi.wav", "wb") as wf:
    wf.setnchannels(1); wf.setsampwidth(2); wf.setframerate(SR); wf.writeframes(aud.tobytes())

if __name__ == "__main__":
    only = [float(a) for a in sys.argv[1:]]
    if only:
        for t in only: frame(t).save(f"/tmp/frames/h_{t:.2f}.png")
    else:
        import os
        for i in range(int(FPS * DUR)):
            p = f"/tmp/frames/h{i:03d}.png"
            if not os.path.exists(p): frame(min(i / FPS, DUR)).save(p)
        print("frames done")
