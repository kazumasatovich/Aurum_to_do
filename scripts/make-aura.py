"""Генерирует public/hero/aura.webp — мягкое золотое свечение с «пылью» для героя (LCP-картинка).
Запуск: python scripts/make-aura.py"""
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

W, H = 960, 360
GOLD = (232, 163, 61)
DEEP = (201, 162, 39)
out = Path(__file__).resolve().parent.parent / "public" / "hero" / "aura.webp"
out.parent.mkdir(parents=True, exist_ok=True)

img = Image.new("RGBA", (W, H), (0, 0, 0, 0))


def glow(cx, cy, r, color, alpha, ratio=1.0):
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    steps = 40
    for i in range(steps, 0, -1):
        k = i / steps
        a = int(alpha * (1 - k) ** 2)
        rx, ry = r * k, r * k * ratio
        d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=color + (a,))
    layer = layer.filter(ImageFilter.GaussianBlur(r * 0.18))
    return layer


img = Image.alpha_composite(img, glow(W * 0.78, H * 0.5, 320, GOLD, 120, 0.85))
img = Image.alpha_composite(img, glow(W * 0.62, H * 0.72, 180, DEEP, 90, 0.7))
img = Image.alpha_composite(img, glow(W * 0.9, H * 0.2, 140, GOLD, 70, 1.0))

# золотая пыль — плотнее к правому краю
dust = Image.new("RGBA", (W, H), (0, 0, 0, 0))
d = ImageDraw.Draw(dust)
random.seed(7)
for _ in range(300):
    x = W * (0.35 + 0.65 * random.random() ** 0.6)
    y = random.random() * H
    dist = math.hypot((x - W * 0.78) / 320, (y - H * 0.5) / 270)
    if random.random() < dist * 0.55:
        continue
    r = random.choice([0.6, 0.8, 1.0, 1.3, 1.8])
    a = int(random.uniform(60, 220) * max(0.25, 1 - dist))
    col = GOLD if random.random() < 0.7 else (250, 247, 242)
    d.ellipse([x - r, y - r, x + r, y + r], fill=col + (a,))
dust = dust.filter(ImageFilter.GaussianBlur(0.4))
img = Image.alpha_composite(img, dust)

img.save(out, "WEBP", quality=66, method=6)
print(out, out.stat().st_size, "bytes")
