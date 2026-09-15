"""Генерирует public/wallpaper/neon.webp — обои за контентом: маджента-градиент и неоновая линия-созвездие (планета с кольцом).
Референс — кастомная тема Telegram (неоновый контур на мадженте). Запуск: python scripts/make-wallpaper.py"""
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

W, H = 1600, 900
out = Path(__file__).resolve().parent.parent / "public" / "wallpaper" / "neon.webp"
out.parent.mkdir(parents=True, exist_ok=True)

# фон: тёмная маджента → почти чёрный к левому краю (там карточки), яркое пятно справа
bg = Image.new("RGB", (W, H), (10, 4, 12))
px = bg.load()
for y in range(H):
    for x in range(W):
        dx = (x - W * 0.82) / (W * 0.55)
        dy = (y - H * 0.45) / (H * 0.7)
        d = math.sqrt(dx * dx + dy * dy)
        k = max(0.0, 1 - d) ** 1.6
        r = int(10 + 150 * k)
        g = int(4 + 8 * k)
        b = int(12 + 165 * k)
        px[x, y] = (r, g, b)
bg = bg.filter(ImageFilter.GaussianBlur(2))

# неоновый контур: планета, кольцо, орбита луны, лучи-созвездие
neon = Image.new("RGBA", (W, H), (0, 0, 0, 0))
d = ImageDraw.Draw(neon)
cx, cy, R = W * 0.78, H * 0.48, 150
WHITE = (255, 240, 255)
d.ellipse([cx - R, cy - R, cx + R, cy + R], outline=WHITE + (255,), width=6)
# кольцо — эллипс под наклоном (рисуем на отдельном слое и поворачиваем)
ring = Image.new("RGBA", (W, H), (0, 0, 0, 0))
rd = ImageDraw.Draw(ring)
rd.ellipse([cx - R * 2.1, cy - R * 0.5, cx + R * 2.1, cy + R * 0.5], outline=WHITE + (255,), width=6)
ring = ring.rotate(-18, center=(cx, cy), resample=Image.BICUBIC)
neon = Image.alpha_composite(neon, ring)
d = ImageDraw.Draw(neon)
# орбита луны и луна
d.ellipse([cx - R * 2.6, cy - R * 2.6 * 0.42, cx + R * 2.6, cy + R * 2.6 * 0.42], outline=WHITE + (140,), width=2)
mx, my = cx - R * 2.2, cy + R * 0.9
d.ellipse([mx - 22, my - 22, mx + 22, my + 22], outline=WHITE + (255,), width=5)
# созвездие: точки и линии слева-сверху от планеты
pts = [(cx - 520, cy - 300), (cx - 380, cy - 250), (cx - 300, cy - 350), (cx - 180, cy - 290), (cx - 90, cy - 380), (cx + 60, cy - 330), (cx + 180, cy - 400)]
for a, b in zip(pts, pts[1:]):
    d.line([a, b], fill=WHITE + (170,), width=3)
for (x, y) in pts:
    d.ellipse([x - 7, y - 7, x + 7, y + 7], fill=WHITE + (255,))
# зигзаг-молния как отсылка к референсу (внизу справа)
z = [(cx + 260, cy + 60), (cx + 330, cy + 150), (cx + 290, cy + 160), (cx + 360, cy + 270)]
d.line(z, fill=WHITE + (230,), width=6, joint="curve")

# свечение: размытая копия контура в мадженте + белое ядро
glow = neon.filter(ImageFilter.GaussianBlur(18))
glow_px = Image.new("RGBA", (W, H), (255, 80, 230, 0))
glow_px.putalpha(glow.split()[3])
soft = neon.filter(ImageFilter.GaussianBlur(4))
result = bg.convert("RGBA")
result = Image.alpha_composite(result, glow_px)
result = Image.alpha_composite(result, soft)
result = Image.alpha_composite(result, neon)
result.convert("RGB").save(out, "WEBP", quality=60, method=6)
print(out, out.stat().st_size, "bytes")
