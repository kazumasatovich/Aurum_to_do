# Иконки и сплэш Android из public/icons/icon-512.png (Pillow, без @capacitor/assets и sharp).
# ic_launcher / ic_launcher_round — квадрат/круг; ic_launcher_foreground — адаптивная (108dp, логотип в безопасной зоне 66dp); splash — чёрный фон + логотип.
import os
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
RES = os.path.join(ROOT, "android", "app", "src", "main", "res")
SRC = Image.open(os.path.join(ROOT, "public", "icons", "icon-512.png")).convert("RGBA")
MASKABLE = os.path.join(ROOT, "public", "icons", "icon-512-maskable.png")
FG = Image.open(MASKABLE).convert("RGBA") if os.path.exists(MASKABLE) else SRC
DENS = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
BG = (0, 0, 0, 255)

def fit(img, size):
    return img.resize((size, size), Image.LANCZOS)

def rounded(img, radius_ratio=0.18):
    s = img.size[0]
    mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, s - 1, s - 1], radius=int(s * radius_ratio), fill=255)
    out = Image.new("RGBA", (s, s), (0, 0, 0, 0)); out.paste(img, (0, 0), mask); return out

def circle(img):
    s = img.size[0]
    mask = Image.new("L", (s, s), 0); ImageDraw.Draw(mask).ellipse([0, 0, s - 1, s - 1], fill=255)
    out = Image.new("RGBA", (s, s), (0, 0, 0, 0)); out.paste(img, (0, 0), mask); return out

for name, k in DENS.items():
    d = os.path.join(RES, f"mipmap-{name}"); os.makedirs(d, exist_ok=True)
    s = int(48 * k)
    rounded(fit(SRC, s)).save(os.path.join(d, "ic_launcher.png"))
    circle(fit(SRC, s)).save(os.path.join(d, "ic_launcher_round.png"))
    # адаптивная: полотно 108dp, содержимое — центральные 72dp (безопасная зона 66dp)
    canvas = int(108 * k); inner = int(72 * k)
    fg = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    fg.paste(fit(FG, inner), ((canvas - inner) // 2, (canvas - inner) // 2))
    fg.save(os.path.join(d, "ic_launcher_foreground.png"))

# сплэш: 2732×2732 логика Capacitor — рисуем в нужных размерах прямо
SPLASH = {"drawable": (480, 320), "drawable-land-mdpi": (480, 320), "drawable-land-hdpi": (800, 480), "drawable-land-xhdpi": (1280, 720), "drawable-land-xxhdpi": (1600, 960), "drawable-land-xxxhdpi": (1920, 1280),
          "drawable-port-mdpi": (320, 480), "drawable-port-hdpi": (480, 800), "drawable-port-xhdpi": (720, 1280), "drawable-port-xxhdpi": (960, 1600), "drawable-port-xxxhdpi": (1280, 1920)}
for folder, (w, h) in SPLASH.items():
    d = os.path.join(RES, folder); os.makedirs(d, exist_ok=True)
    im = Image.new("RGBA", (w, h), BG)
    logo = rounded(fit(SRC, int(min(w, h) * 0.28)), 0.22)
    im.paste(logo, ((w - logo.size[0]) // 2, (h - logo.size[1]) // 2), logo)
    im.convert("RGB").save(os.path.join(d, "splash.png"))

with open(os.path.join(RES, "values", "ic_launcher_background.xml"), "w", encoding="utf-8") as f:
    f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#000000</color>\n</resources>\n')
print("android assets: icons x5 densities, splash x11")
