"""A szoba falára kerülő képek (saját rajzok, kódból): tájkép, csillagtérkép, dínós nyomat. Futtatás: python rajzol.py (Pillow kell)."""
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter
KI = Path(__file__).parent


def papir(k, ero=7):
    r = random.Random(3); z = Image.effect_noise(k.size, ero * 4).convert("L"); return Image.blend(k, Image.merge("RGB", [z] * 3), .035)


def taj():
    W, H = 1040, 752; k = Image.new("RGB", (W, H)); d = ImageDraw.Draw(k)
    for y in range(H): t = y / H; d.line([(0, y), (W, y)], fill=tuple(int(a + (b - a) * min(1, t * 1.5)) for a, b in zip((222, 200, 168), (246, 226, 190))))
    d.ellipse([680, 130, 800, 250], fill=(236, 158, 96)); r = random.Random(5)
    for i, (sz, y0, a) in enumerate([((178, 184, 172), 340, 70), ((138, 158, 146), 420, 60), ((94, 126, 116), 500, 46), ((58, 92, 86), 585, 34), ((38, 64, 62), 660, 22)]):
        f = r.uniform(0, 6); p = [(x, y0 + a * math.sin(x / 170 + f) * .6 + a * .5 * math.sin(x / 71 + f * 2) - (a if i < 2 else 0) * abs(math.sin(x / 240 + f))) for x in range(0, W + 9, 8)]; d.polygon(p + [(W, H), (0, H)], fill=sz)
        if i == 3:
            for _ in range(26): x = r.randrange(W); y = p[x // 8][1] + 8; h = r.randrange(34, 70); [d.polygon([(x - h * .22 * (1 - q * .24), y - h * q * .26), (x + h * .22 * (1 - q * .24), y - h * q * .26), (x, y - h * (q * .26 + .42))], fill=(44, 74, 70)) for q in range(3)]
    papir(k.filter(ImageFilter.GaussianBlur(.7))).save(KI / "taj.png")


def csillag():
    W, H = 840, 1125; k = Image.new("RGB", (W, H), (27, 41, 58)); d = ImageDraw.Draw(k); r = random.Random(9); a = (214, 178, 112); cx, cy, R = W / 2, 520, 350
    for q in (1, 1.035, .72, .42): d.ellipse([cx - R * q, cy - R * q, cx + R * q, cy + R * q], outline=a, width=3 if q >= 1 else 1)
    for i in range(24): w = i * math.pi / 12; d.line([(cx + math.cos(w) * R * (1 if i % 2 else .1), cy + math.sin(w) * R * (1 if i % 2 else .1)), (cx + math.cos(w) * R * 1.035, cy + math.sin(w) * R * 1.035)], fill=(110, 104, 92), width=1)
    for _ in range(330): w, q = r.uniform(0, 6.283), R * math.sqrt(r.random()) * .97; s = r.choice([1, 1, 1.6, 2.4]); x, y = cx + math.cos(w) * q, cy + math.sin(w) * q; d.ellipse([x - s, y - s, x + s, y + s], fill=(240, 230, 205))
    for kep in [[(-210, -120), (-150, -160), (-90, -140), (-40, -110), (-20, -50), (50, -40), (40, -110), (-40, -110)], [(80, 60), (120, 130), (110, 190), (190, 210), (200, 140), (120, 130)], [(-180, 90), (-130, 150), (-80, 100), (-30, 170), (10, 120)], [(120, -220), (170, -170), (220, -190), (240, -120)]]:
        p = [(cx + x, cy + y) for x, y in kep]; d.line(p, fill=a, width=3)
        for x, y in p: d.ellipse([x - 6, y - 6, x + 6, y + 6], fill=(255, 244, 214))
    for i in range(8): x, q = cx - 245 + i * 70, 22; y = 985; d.ellipse([x - q, y - q, x + q, y + q], outline=a, width=2); d.ellipse([x - q + 1 + i * 5.2, y - q + 1, x + q, y + q - 1], fill=a) if i < 8 else 0
    papir(k).save(KI / "csillag.png")


def dino():
    W, H = 1072, 784; k = Image.new("RGB", (W * 2, H * 2), (238, 226, 200)); d = ImageDraw.Draw(k); s = (62, 84, 72)

    def test(p):   # vastagodó gerincvonal köröklel: [(x, y, sugár)…]
        for (x, y, r), (x2, y2, r2) in zip(p, p[1:]):
            for i in range(60): t = i / 60; q = r + (r2 - r) * t; a, b = x + (x2 - x) * t, y + (y2 - y) * t; d.ellipse([a - q, b - q, a + q, b + q], fill=s)
    g = lambda P: [tuple(sum(math.comb(len(P) - 1, i) * t ** i * (1 - t) ** (len(P) - 1 - i) * P[i][j] for i in range(len(P))) for j in range(3)) for t in [q / 40 for q in range(41)]]
    P = lambda *a: test([tuple(x) for x in g(a)])
    P((250, 1010, 6), (520, 1060, 16), (700, 830, 70), (900, 790, 170), (1080, 830, 165), (1250, 830, 120)); P((1200, 800, 110), (1400, 760, 60), (1470, 560, 44), (1500, 340, 30)); P((1490, 330, 34), (1560, 300, 40), (1640, 345, 18))
    for x, y in ((800, 900), (930, 930), (1130, 930), (1240, 880)): P((x, y, 62), (x + 8, 1080, 44), (x + 4, 1200, 38)); d.rounded_rectangle([x - 40, 1180, x + 58, 1222], 18, fill=s)
    d.ellipse([1548, 288, 1562, 302], fill=(238, 226, 200)); d.line([(180, 1224), (1960, 1224)], fill=(150, 120, 86), width=6)
    for x, h in ((300, 170), (360, 230), (1800, 260), (1870, 180)):
        for a in range(-60, 61, 20): d.line([(x, 1222), (x + math.sin(math.radians(a)) * h, 1222 - math.cos(math.radians(a)) * h)], fill=(150, 108, 70), width=9)
    d.rectangle([60, 60, W * 2 - 60, H * 2 - 60], outline=(150, 120, 86), width=5); papir(k.resize((W, H), Image.LANCZOS)).save(KI / "dino.png")


taj(); csillag(); dino()
