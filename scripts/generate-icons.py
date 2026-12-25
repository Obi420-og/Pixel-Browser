#!/usr/bin/env python3
"""Generate Pixel app icons (macOS .icns, Windows .ico, Linux PNGs).

Requires Python 3.10+, Pillow and numpy. On macOS, iconutil is used to build
the .icns file. The generated files are checked into build/.
"""

from __future__ import annotations

import shutil
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
BUILD = ROOT / "build"
ICONS = BUILD / "icons"

BASE = 1024
SCALE = 2
SIZE = BASE * SCALE
MARGIN = 64 * SCALE
RADIUS = 228 * SCALE


def rounded_mask(size: int, margin: int, radius: int) -> Image.Image:
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle((margin, margin, size - margin, size - margin), radius=radius, fill=255)
    return mask


def make_background() -> Image.Image:
    y, x = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
    nx = x / SIZE
    ny = y / SIZE

    # Diagonal midnight gradient.
    diagonal = np.clip((nx + ny) / 2.0, 0, 1)[..., None]
    top = np.array([27, 18, 57], dtype=np.float32)
    bottom = np.array([7, 7, 16], dtype=np.float32)
    rgb = top * (1 - diagonal) + bottom * diagonal

    # Violet + cyan glows.
    def glow(cx: float, cy: float, spread: float, color: tuple[int, int, int], strength: float) -> None:
        nonlocal rgb
        distance = ((nx - cx) ** 2 + (ny - cy) ** 2) / (spread * spread)
        falloff = np.exp(-distance * 2.4)[..., None] * strength
        rgb = rgb + np.array(color, dtype=np.float32) * falloff

    glow(0.28, 0.18, 0.6, (139, 92, 246), 0.42)
    glow(0.8, 0.86, 0.55, (34, 211, 238), 0.2)
    glow(0.55, 0.5, 0.45, (76, 42, 138), 0.2)

    rgb = np.clip(rgb, 0, 255).astype(np.uint8)
    background = Image.fromarray(rgb, "RGB").convert("RGBA")
    background.putalpha(rounded_mask(SIZE, MARGIN, RADIUS))
    return background


def make_pixel_mask() -> Image.Image:
    cell = 96 * SCALE
    gap = 20 * SCALE
    origin = (SIZE - (5 * cell + 4 * gap)) // 2
    mask = Image.new("L", (SIZE, SIZE), 0)
    draw = ImageDraw.Draw(mask)

    cells = [
        (0, 0), (1, 0), (2, 0), (3, 0),
        (0, 1), (3, 1),
        (0, 2), (1, 2), (2, 2), (3, 2),
        (0, 3),
        (0, 4),
    ]

    def rect(col: int, row: int) -> None:
        x0 = origin + col * (cell + gap)
        y0 = origin + row * (cell + gap)
        draw.rounded_rectangle((x0, y0, x0 + cell, y0 + cell), radius=24 * SCALE, fill=255)

    for col, row in cells:
        rect(col, row)
    return mask, (4, 4)


def make_icon() -> Image.Image:
    background = make_background()
    cell = 96 * SCALE
    gap = 20 * SCALE
    origin = (SIZE - (5 * cell + 4 * gap)) // 2

    pixel_mask, dot_cell = make_pixel_mask()

    # Soft glow behind the pixel P.
    glow_mask = pixel_mask.filter(ImageFilter.GaussianBlur(36 * SCALE))
    glow = Image.new("RGBA", (SIZE, SIZE), (124, 92, 255, 0))
    glow.putalpha(glow_mask.point(lambda value: int(value * 0.58)))
    icon = Image.alpha_composite(background, glow)

    # Gradient fill for the pixel P.
    y, x = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
    diagonal = np.clip((x + y) / (2 * SIZE), 0, 1)
    stops = [
        (0.0, np.array([244, 240, 255], dtype=np.float32)),
        (0.35, np.array([187, 163, 255], dtype=np.float32)),
        (0.65, np.array([139, 92, 246], dtype=np.float32)),
        (1.0, np.array([34, 211, 238], dtype=np.float32)),
    ]
    foreground = np.zeros((SIZE, SIZE, 3), dtype=np.float32)
    for index in range(len(stops) - 1):
        left_pos, left_color = stops[index]
        right_pos, right_color = stops[index + 1]
        span = right_pos - left_pos
        weight = np.clip((diagonal - left_pos) / span, 0, 1)[..., None]
        segment = left_color * (1 - weight) + right_color * weight
        region = (diagonal >= left_pos) & (diagonal <= right_pos)
        foreground = np.where(region[..., None], segment, foreground)
    foreground = np.clip(foreground, 0, 255).astype(np.uint8)

    foreground_image = Image.fromarray(foreground, "RGB").convert("RGBA")
    foreground_image.putalpha(pixel_mask)
    icon = Image.alpha_composite(icon, foreground_image)

    # One cyan accent pixel.
    dot = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(dot)
    col, row = dot_cell
    x0 = origin + col * (cell + gap)
    y0 = origin + row * (cell + gap)
    draw.rounded_rectangle(
        (x0, y0, x0 + cell, y0 + cell),
        radius=24 * SCALE,
        fill=(34, 211, 238, 255),
    )
    icon = Image.alpha_composite(icon, dot)

    # Crisp rim highlight.
    rim = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    rim_draw = ImageDraw.Draw(rim)
    rim_draw.rounded_rectangle(
        (MARGIN, MARGIN, SIZE - MARGIN, SIZE - MARGIN),
        radius=RADIUS,
        outline=(255, 255, 255, 40),
        width=2 * SCALE,
    )
    icon = Image.alpha_composite(icon, rim)

    return icon.resize((BASE, BASE), Image.Resampling.LANCZOS)


def save_pngs(icon: Image.Image) -> None:
    icon.save(BUILD / "icon.png")
    ICONS.mkdir(parents=True, exist_ok=True)
    for size in (16, 24, 32, 48, 64, 128, 256, 512, 1024):
        icon.resize((size, size), Image.Resampling.LANCZOS).save(ICONS / f"{size}x{size}.png")


def save_ico(icon: Image.Image) -> None:
    ico = icon.resize((256, 256), Image.Resampling.LANCZOS)
    ico.save(
        BUILD / "icon.ico",
        format="ICO",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )


def save_icns(icon: Image.Image) -> None:
    if not shutil.which("iconutil"):
        print("iconutil not found; skipping .icns generation")
        return

    with tempfile.TemporaryDirectory() as temporary:
        iconset = Path(temporary) / "Pixel.iconset"
        iconset.mkdir()
        for filename, size in (
            ("icon_16x16.png", 16),
            ("icon_16x16@2x.png", 32),
            ("icon_32x32.png", 32),
            ("icon_32x32@2x.png", 64),
            ("icon_128x128.png", 128),
            ("icon_128x128@2x.png", 256),
            ("icon_256x256.png", 256),
            ("icon_256x256@2x.png", 512),
            ("icon_512x512.png", 512),
            ("icon_512x512@2x.png", 1024),
        ):
            icon.resize((size, size), Image.Resampling.LANCZOS).save(iconset / filename)
        subprocess.run(["iconutil", "-c", "icns", str(iconset), "-o", str(BUILD / "icon.icns")], check=True)
    print("wrote build/icon.icns")


def main() -> None:
    BUILD.mkdir(parents=True, exist_ok=True)
    icon = make_icon()
    save_pngs(icon)
    save_ico(icon)
    save_icns(icon)
    print("Pixel icons written to build/")


if __name__ == "__main__":
    main()
