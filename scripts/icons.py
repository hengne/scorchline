# Draws the app icon (crosshair over desert blocks) and writes every size the packages need.
from PIL import Image, ImageDraw
import os, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'platforms', 'icons'); os.makedirs(D, exist_ok=True)
S = 2048
def art(bg=True):
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); u = S / 1024
    if bg:
        for y in range(S):
            t = y / S; a, b = (63, 127, 196), (236, 214, 176); d.line([(0, y), (S, y)], fill=tuple(int(a[i] + (b[i] - a[i]) * min(1, t * 1.5)) for i in range(3)) + (255,))
        R = lambda *p, f: d.rectangle([v * u for v in p], fill=f)
        R(0, 560, 300, 1024, f=(196, 152, 98)); R(0, 540, 316, 580, f=(222, 184, 130)); R(700, 480, 1024, 1024, f=(164, 88, 60)); R(684, 460, 1024, 504, f=(200, 118, 84)); R(780, 600, 860, 720, f=(40, 44, 52)); R(90, 660, 160, 770, f=(40, 44, 52)); R(0, 800, 1024, 1024, f=(214, 180, 126)); d.polygon([(0, 1024 * u), (420 * u, 800 * u), (604 * u, 800 * u), (1024 * u, 1024 * u)], fill=(232, 202, 150))
    c = 512 * u
    # soldier silhouette
    k = (24, 26, 22, 255); d.ellipse([c - 82 * u, 330 * u, c + 82 * u, 500 * u], fill=k); d.rounded_rectangle([c - 150 * u, 484 * u, c + 150 * u, 1040 * u], 70 * u, fill=k); d.rounded_rectangle([c - 100 * u, 416 * u, c + 100 * u, 446 * u], 10 * u, fill=(232, 176, 74, 255)); d.polygon([(c - 230 * u, 700 * u), (c + 250 * u, 560 * u), (c + 262 * u, 602 * u), (c - 210 * u, 760 * u)], fill=(12, 13, 11, 255))
    g = (255, 90, 60, 255); w = 34 * u; r = 330 * u
    d.ellipse([c - r, c - r, c + r, c + r], outline=g, width=int(w))
    for a in ((c - w / 2, 90 * u, c + w / 2, 290 * u), (c - w / 2, 734 * u, c + w / 2, 934 * u), (90 * u, c - w / 2, 290 * u, c + w / 2), (734 * u, c - w / 2, 934 * u, c + w / 2)): d.rectangle(a, fill=g)
    return im
full = art().convert('RGB'); full.resize((1024, 1024), Image.LANCZOS).save(f'{D}/icon-1024.png')
for s in (512, 432, 192, 180, 167, 152, 120, 87, 80, 58, 40): full.resize((s, s), Image.LANCZOS).save(f'{D}/icon-{s}.png')
m = Image.new('L', (S, S), 0); ImageDraw.Draw(m).rounded_rectangle([S * .098, S * .098, S * .902, S * .902], S * .18, fill=255)
mac = Image.new('RGBA', (S, S), (0, 0, 0, 0)); q = int(S * .804); mac.paste(full.resize((q, q), Image.LANCZOS), (int(S * .098), int(S * .098))); mac.putalpha(m); mac = mac.resize((1024, 1024), Image.LANCZOS); mac.save(f'{D}/icon-mac.png'); mac.save(f'{D}/icon.icns')
mm = Image.new('L', (S, S), 0); ImageDraw.Draw(mm).rounded_rectangle([0, 0, S, S], S * .16, fill=255); w = full.convert('RGBA'); w.putalpha(mm); w.resize((256, 256), Image.LANCZOS).save(f'{D}/icon.ico', sizes=[(x, x) for x in (16, 24, 32, 48, 64, 128, 256)])
