from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
icon_path = ROOT / "img" / "icon.png"
out_dir = ROOT / "app" / "src" / "main" / "res"
preview = ROOT / "icon-preview.png"
circle_preview = ROOT / "icon-preview-circle.png"

BG = (0, 0, 0, 255)
# Adaptive icons are cropped by the launcher. A square frame must fit inside the
# circular safe zone, so keep the drawing well below the 66% viewport.
SAFE_RATIO = 0.48

source = Image.open(icon_path).convert("RGBA")


def compose(size, ratio=SAFE_RATIO):
    canvas = Image.new("RGBA", (size, size), BG)
    target = max(1, int(size * ratio))
    scale = target / max(source.size)
    width = max(1, int(source.size[0] * scale))
    height = max(1, int(source.size[1] * scale))
    icon = source.resize((width, height), Image.Resampling.LANCZOS)
    canvas.alpha_composite(icon, ((size - width) // 2, (size - height) // 2))
    return canvas


def circle_crop(image):
    size = image.size[0]
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).ellipse((1, 1, size - 2, size - 2), fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(image, (0, 0))
    out.putalpha(mask)
    return out


fg = compose(432)
fg_px = fg.load()
for y in range(fg.size[1]):
    for x in range(fg.size[0]):
        r, g, b, a = fg_px[x, y]
        if r < 12 and g < 12 and b < 12:
            fg_px[x, y] = (0, 0, 0, 0)

bg = Image.new("RGBA", (432, 432), BG)
master = compose(512)
master.save(preview)
circle_crop(master).save(circle_preview)

sizes = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}
for folder, size in sizes.items():
    directory = out_dir / folder
    directory.mkdir(parents=True, exist_ok=True)
    icon = master.resize((size, size), Image.Resampling.LANCZOS)
    icon.save(directory / "ic_launcher.png")
    circle_crop(icon).save(directory / "ic_launcher_round.png")

drawable = out_dir / "drawable"
drawable.mkdir(parents=True, exist_ok=True)
fg.save(drawable / "ic_launcher_foreground.png")
bg.save(drawable / "ic_launcher_background.png")
print("wrote", preview)
print("wrote", circle_preview)
