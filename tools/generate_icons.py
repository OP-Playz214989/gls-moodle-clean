"""Generate crisp anti-aliased PNG icons for GLS Moodle Clean."""

from pathlib import Path
from PIL import Image, ImageDraw

OUT_DIR = Path(__file__).resolve().parent.parent / "icons"
SIZES = [16, 48, 128]
SCALE = 8


def make_icon(size: int) -> Image.Image:
    s = size * SCALE
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))

    # Rounded macOS-style squircle mask
    mask = Image.new("L", (s, s), 0)
    md = ImageDraw.Draw(mask)
    pad = int(s * 0.04)
    radius = int(s * 0.25)
    md.rounded_rectangle([pad, pad, s - pad, s - pad], radius=radius, fill=255)

    # Refined calm cobalt gradient (Apple-inspired crisp blue)
    grad = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    top_rgb = (47, 114, 240)
    bot_rgb = (24, 72, 196)
    gd = ImageDraw.Draw(grad)
    for y in range(s):
        t = y / max(1, s - 1)
        r = int(top_rgb[0] + (bot_rgb[0] - top_rgb[0]) * t)
        g = int(top_rgb[1] + (bot_rgb[1] - top_rgb[1]) * t)
        b = int(top_rgb[2] + (bot_rgb[2] - top_rgb[2]) * t)
        gd.line([(0, y), (s, y)], fill=(r, g, b, 255))

    img.paste(grad, (0, 0), mask)

    # Subtle inner border highlight
    gloss = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    gld = ImageDraw.Draw(gloss)
    gld.rounded_rectangle(
        [pad + int(s * 0.008), pad + int(s * 0.008), s - pad - int(s * 0.008), s - pad - int(s * 0.008)],
        radius=max(1, radius - int(s * 0.008)),
        outline=(255, 255, 255, 64),
        width=max(1, int(s * 0.016)),
    )
    img = Image.alpha_composite(img, gloss)

    draw = ImageDraw.Draw(img)

    # Clean minimal layered-page icon (Notion/Apple-minimal aesthetic)
    # Back translucent page tilted slightly inside rounded box
    back = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    bd = ImageDraw.Draw(back)
    bw = s * 0.50
    bh = s * 0.60
    bx1 = (s - bw) / 2 + s * 0.055
    by1 = (s - bh) / 2 - s * 0.045
    bd.rounded_rectangle(
        [bx1, by1, bx1 + bw, by1 + bh],
        radius=int(s * 0.075),
        fill=(255, 255, 255, 92),
    )
    img = Image.alpha_composite(img, back)

    # Front crisp white page card with subtle drop shadow
    shadow = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    fx1 = (s - bw) / 2 - s * 0.035
    fy1 = (s - bh) / 2 + s * 0.035
    sd.rounded_rectangle(
        [fx1, fy1 + s * 0.025, fx1 + bw, fy1 + bh + s * 0.025],
        radius=int(s * 0.08),
        fill=(15, 23, 42, 65),
    )
    img = Image.alpha_composite(img, shadow)

    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle(
        [fx1, fy1, fx1 + bw, fy1 + bh],
        radius=int(s * 0.08),
        fill=(255, 255, 255, 252),
    )

    # Minimal cobalt header bar + two clean horizontal lines on the page
    mx = fx1 + s * 0.085
    my = fy1 + s * 0.115
    mw = bw - s * 0.17

    if size >= 48:
        # Small top pill accent
        draw.rounded_rectangle(
            [mx, my, mx + mw * 0.52, my + s * 0.068],
            radius=int(s * 0.034),
            fill=(37, 99, 235, 240),
        )
        # Clean rounded lines
        for idx, frac in enumerate([0.96, 0.78, 0.60]):
            ly = my + s * (0.145 + idx * 0.092)
            draw.rounded_rectangle(
                [mx, ly, mx + mw * frac, ly + s * 0.044],
                radius=int(s * 0.022),
                fill=(203, 213, 225, 255) if idx > 0 else (148, 163, 184, 210),
            )
    else:
        # Bold simplified lines at 16px so it stays super legible
        draw.rounded_rectangle(
            [mx, my + s * 0.01, mx + mw * 0.62, my + s * 0.09],
            radius=int(s * 0.035),
            fill=(37, 99, 235, 245),
        )
        draw.rounded_rectangle(
            [mx, my + s * 0.17, mx + mw, my + s * 0.24],
            radius=int(s * 0.03),
            fill=(148, 163, 184, 230),
        )
        draw.rounded_rectangle(
            [mx, my + s * 0.30, mx + mw * 0.72, my + s * 0.37],
            radius=int(s * 0.03),
            fill=(148, 163, 184, 200),
        )

    return img.resize((size, size), Image.Resampling.LANCZOS)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for size in SIZES:
        out_path = OUT_DIR / f"icon-{size}.png"
        icon = make_icon(size)
        icon.save(out_path, format="PNG")
        print(f"Created {out_path} ({icon.width}x{icon.height})")


if __name__ == "__main__":
    main()
