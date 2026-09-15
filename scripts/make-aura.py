"""Генерирует public/hero/aura.webp — туманность (фиолетовый · маджента · синий) с золотой пылью и звёздами для героя (LCP-картинка).
Запуск: python scripts/make-aura.py"""
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

W, H = 720, 270
VIOLET = (128, 92, 255)
MAGENTA = (214, 78, 170)
BLUE = (72, 120, 255)
GOLD = (240, 123, 224)  # маджента вместо золота (v0.4 Noir)
WHITE = (250, 247, 242)
out = Path(__file__).resolve().parent.parent / "public" / "hero" / "aura.webp"
out.parent.mkdir(parents=True, exist_ok=True)

img = Image.new("RGBA", (W, H), (0, 0, 0, 0))


def glow(cx, cy, r, color, alpha, ratio=1.0, angle=0.0):
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    steps = 40
    for i in range(steps, 0, -1):
        k = i / steps
        a = int(alpha * (1 - k) ** 2)
        rx, ry = r * k, r * k * ratio
        d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=color + (a,))
    layer = layer.filter(ImageFilter.GaussianBlur(r * 0.2))
    if angle:
        layer = layer.rotate(angle, center=(cx, cy), resample=Image.BICUBIC)
    return layer


# облака туманности: широкий фиолетовый, маджента снизу, синий сверху, чуть золота у ядра
img = Image.alpha_composite(img, glow(W * 0.72, H * 0.45, 360, VIOLET, 135, 0.7, 12))
img = Image.alpha_composite(img, glow(W * 0.52, H * 0.85, 240, MAGENTA, 105, 0.6, -8))
img = Image.alpha_composite(img, glow(W * 0.92, H * 0.05, 200, BLUE, 95, 0.9))
img = Image.alpha_composite(img, glow(W * 0.80, H * 0.40, 110, (226, 55, 68), 60, 0.8))
img = Image.alpha_composite(img, glow(W * 0.18, H * 0.30, 150, VIOLET, 45, 0.8))

# звёзды и золотая пыль
dust = Image.new("RGBA", (W, H), (0, 0, 0, 0))
d = ImageDraw.Draw(dust)
random.seed(11)
for _ in range(260):
    x = random.random() * W
    y = random.random() * H
    dist = math.hypot((x - W * 0.75) / 380, (y - H * 0.5) / 300)
    if random.random() < dist * 0.45:
        continue
    kind = random.random()
    if kind < 0.55:
        col, r, a = WHITE, random.choice([0.5, 0.7, 0.9, 1.2]), random.uniform(90, 230)
    elif kind < 0.85:
        col, r, a = GOLD, random.choice([0.6, 0.9, 1.3]), random.uniform(70, 200)
    else:
        col, r, a = (200, 180, 255), random.choice([0.8, 1.1, 1.6]), random.uniform(80, 200)
    a = int(a * max(0.3, 1 - dist * 0.6))
    d.ellipse([x - r, y - r, x + r, y + r], fill=col + (a,))
# несколько ярких звёзд с лучами
for _ in range(7):
    x, y = random.uniform(W * 0.45, W * 0.98), random.uniform(10, H - 10)
    d.line([x - 6, y, x + 6, y], fill=WHITE + (150,), width=1)
    d.line([x, y - 6, x, y + 6], fill=WHITE + (150,), width=1)
    d.ellipse([x - 1.6, y - 1.6, x + 1.6, y + 1.6], fill=WHITE + (240,))
dust = dust.filter(ImageFilter.GaussianBlur(0.5))
img = Image.alpha_composite(img, dust)

img.save(out, "WEBP", quality=50, method=6)
print(out, out.stat().st_size, "bytes")
