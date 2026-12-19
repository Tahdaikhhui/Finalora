#!/usr/bin/env python3
"""Generate Finalora's raster brand assets (OG card + icon PNGs).

Everything here is drawn procedurally from Finalora's own mark geometry —
the same polygons as assets/logo.svg / favicon.svg / og.svg — with PIL.
No downloaded artwork, no stock, no embedded third-party assets. Type is
set in locally installed system fonts only (Noto family, with DejaVu /
Liberation fallbacks); the font files themselves are never bundled.

Outputs (into assets/):
  og.png               1200x630  social card (og:image / twitter:image)
  favicon-32.png         32x32   PNG favicon fallback
  apple-touch-icon.png  180x180  iOS home-screen icon (opaque, full bleed)
  icon-192.png          192x192  manifest icon (purpose: any)
  icon-512.png          512x512  manifest icon (purpose: any maskable;
                                 mark kept inside the maskable safe zone)

Reproducible: deterministic drawing, no randomness, no network.
Requires: Python 3 + Pillow. Run from anywhere:

    python3 scripts/generate-assets.py
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"

# --- Brand palette (from assets/*.svg and the studio tokens) -----------------
OBSIDIAN = (14, 18, 25)          # #0e1219
MARK = [                          # (polygon in the 64x64 mark box, colour)
    ([(10, 8), (34, 8), (26, 32), (10, 32)], (139, 156, 249)),   # #8b9cf9
    ([(38, 8), (54, 8), (46, 32), (30, 32)], (255, 157, 122)),   # #ff9d7a
    ([(26, 36), (46, 36), (36, 56)], (79, 209, 197)),            # #4fd1c5
]
GOLD = (245, 176, 76)             # #f5b04c
STUDIO_BARS = [                   # six studios, in dock order
    ("VIDEO", (91, 110, 225)),    # #5b6ee1
    ("IMAGE", (224, 101, 58)),    # #e0653a
    ("AUDIO", (20, 160, 143)),    # #14a08f
    ("CAPTIONS", (245, 197, 24)),  # #f5c518
    ("DOCUMENTS", (132, 146, 166)),  # #8492a6
    ("DELIVERY", (157, 107, 245)),  # #9d6bf5
]
INK = (242, 244, 248)             # #f2f4f8
MIST = (179, 191, 206)            # #b3bfce
FAINT = (133, 148, 168)

FONT_DIRS = [Path("/usr/share/fonts/truetype")]
FONT_CANDIDATES = {
    "display": ["noto/NotoSansDisplay-ExtraBold.ttf", "noto/NotoSans-ExtraBold.ttf",
                "dejavu/DejaVuSans-Bold.ttf", "liberation/LiberationSans-Bold.ttf"],
    "medium": ["noto/NotoSans-Medium.ttf", "noto/NotoSans-Regular.ttf",
               "dejavu/DejaVuSans.ttf", "liberation/LiberationSans-Regular.ttf"],
    "regular": ["noto/NotoSans-Regular.ttf", "dejavu/DejaVuSans.ttf",
                "liberation/LiberationSans-Regular.ttf"],
    "serif_italic": ["noto/NotoSerif-Italic.ttf", "dejavu/DejaVuSerif-Italic.ttf",
                     "liberation/LiberationSerif-Italic.ttf"],
}


def font_path(kind):
    for base in FONT_DIRS:
        for rel in FONT_CANDIDATES[kind]:
            p = base / rel
            if p.exists():
                return p
    raise SystemExit(f"No system font found for {kind!r}; tried {FONT_CANDIDATES[kind]}")


def font(kind, size):
    return ImageFont.truetype(str(font_path(kind)), size)


# --- Small drawing helpers ----------------------------------------------------

def lerp(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def shade(colour, factor):
    return tuple(max(0, min(255, round(c * factor))) for c in colour)


def diagonal_gradient(size, top_left, bottom_right):
    """Smooth diagonal gradient, built small and upscaled (cheap + soft)."""
    small = Image.new("RGB", (64, 64))
    px = small.load()
    for y in range(64):
        for x in range(64):
            px[x, y] = lerp(top_left, bottom_right, (x + y) / 126)
    return small.resize(size, Image.BICUBIC)


def glow(size, centre, radius, colour, peak_alpha):
    """One soft radial light, returned as an RGBA layer."""
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    cx, cy = centre
    steps = 24
    for i in range(steps, 0, -1):
        r = radius * i / steps
        alpha = round(peak_alpha * (1 - i / steps) ** 2)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=colour + (alpha,))
    return layer.filter(ImageFilter.GaussianBlur(radius / 6))


def facet_polygon(base, points, colour, light=1.18, dark=0.72):
    """Fill a polygon with a diagonal material gradient + a lit top edge."""
    xs = [p[0] for p in points]
    ys = [p[1] for p in points]
    box = (int(min(xs)), int(min(ys)), int(max(xs)) + 1, int(max(ys)) + 1)
    w, h = box[2] - box[0], box[3] - box[1]
    grad = diagonal_gradient((max(w, 2), max(h, 2)),
                             shade(colour, light), shade(colour, dark))
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).polygon([(x - box[0], y - box[1]) for x, y in points],
                                 fill=255)
    base.paste(grad, (box[0], box[1]), mask)
    # Lit edge along the first (top) segment, like light catching a facet.
    d = ImageDraw.Draw(base, "RGBA")
    d.line([points[0], points[1]], fill=(255, 255, 255, 110),
           width=max(2, round(w / 90)))


def draw_mark(base, origin, box_size, with_shadow=False):
    """Draw the faceted Finalora mark. `box_size` is the 64-unit box in px."""
    ox, oy = origin
    s = box_size / 64
    if with_shadow:
        shadow = Image.new("RGBA", base.size, (0, 0, 0, 0))
        sd = ImageDraw.Draw(shadow)
        for points, _ in MARK:
            sd.polygon([(ox + x * s, oy + y * s + box_size * 0.035)
                        for x, y in points], fill=(0, 0, 0, 150))
        base.alpha_composite(shadow.filter(
            ImageFilter.GaussianBlur(box_size * 0.045)))
    for points, colour in MARK:
        facet_polygon(base, [(ox + x * s, oy + y * s) for x, y in points], colour)
    # Gold finishing dot, with a soft halo.
    cx, cy, r = ox + 36 * s, oy + 56 * s, 3.4 * s
    base.alpha_composite(glow(base.size, (cx, cy), r * 4.2, GOLD, 90))
    d = ImageDraw.Draw(base, "RGBA")
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=GOLD + (255,))
    d.ellipse([cx - r * 0.45, cy - r * 0.55, cx + r * 0.1, cy - r * 0.05],
              fill=(255, 236, 200, 200))


def tracked_width(draw, text, fnt, tracking):
    return sum(draw.textlength(ch, font=fnt) for ch in text) \
        + tracking * (len(text) - 1)


def draw_tracked(draw, xy, text, fnt, fill, tracking):
    x, y = xy
    for ch in text:
        draw.text((x, y), ch, font=fnt, fill=fill)
        x += draw.textlength(ch, font=fnt) + tracking
    return x - tracking


def fit_font(kind, text, max_width, start_size, tracking_ratio=0.0):
    """Largest font (<= start_size) whose tracked width fits max_width."""
    probe = ImageDraw.Draw(Image.new("RGB", (8, 8)))
    size = start_size
    while size > 8:
        fnt = font(kind, size)
        if tracked_width(probe, text, fnt, size * tracking_ratio) <= max_width:
            return fnt, size * tracking_ratio
        size -= 2
    return font(kind, size), size * tracking_ratio


# --- OG card ------------------------------------------------------------------

def make_og():
    SS = 2  # supersample, then LANCZOS down to 1200x630
    W, H = 1200 * SS, 630 * SS
    img = diagonal_gradient((W, H), (18, 24, 38), (9, 12, 18)).convert("RGBA")

    # Spectral light: indigo behind the mark, coral/teal/violet at the edges.
    img.alpha_composite(glow((W, H), (250 * SS, 270 * SS), 430 * SS,
                             (91, 110, 225), 105))
    img.alpha_composite(glow((W, H), (1160 * SS, 40 * SS), 460 * SS,
                             (224, 101, 58), 52))
    img.alpha_composite(glow((W, H), (60 * SS, 640 * SS), 420 * SS,
                             (20, 160, 143), 46))
    img.alpha_composite(glow((W, H), (1180 * SS, 620 * SS), 440 * SS,
                             (157, 107, 245), 44))

    # Oversized ghost facets echoing the mark, upper right — depth, not noise.
    ghost = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(ghost)
    for pts, colour, alpha in [
        ([(880, -90), (1080, -90), (990, 210), (790, 210)], (139, 156, 249), 16),
        ([(1110, -90), (1280, -90), (1190, 210), (1020, 210)], (255, 157, 122), 13),
        ([(930, 240), (1130, 240), (1030, 440)], (79, 209, 197), 11),
    ]:
        gd.polygon([(x * SS, y * SS) for x, y in pts], fill=colour + (alpha,))
    img.alpha_composite(ghost)

    d = ImageDraw.Draw(img, "RGBA")
    # Hairline frame.
    d.rounded_rectangle([26 * SS, 26 * SS, 1174 * SS, 604 * SS],
                        radius=22 * SS, outline=(255, 255, 255, 26),
                        width=max(1, SS))

    # The mark, large, left of the wordmark.
    draw_mark(img, (78 * SS, 118 * SS), 322 * SS, with_shadow=True)
    d = ImageDraw.Draw(img, "RGBA")

    tx = 448 * SS
    right = 1116 * SS
    # Eyebrow.
    eyebrow = "PRIVACY-FIRST  ·  BROWSER-LOCAL  ·  NO ACCOUNT"
    fnt, trk = fit_font("medium", eyebrow, right - tx, 20 * SS, 0.16)
    draw_tracked(d, (tx, 132 * SS), eyebrow, fnt, (127, 216, 205, 255), trk)
    # Wordmark.
    fnt, trk = fit_font("display", "FINALORA", right - tx, 104 * SS, 0.10)
    draw_tracked(d, (tx - 3 * SS, 168 * SS), "FINALORA", fnt, INK + (255,), trk)
    # Slogan.
    fnt, _ = fit_font("medium", "Create. Refine. Deliver.", right - tx, 42 * SS)
    d.text((tx, 292 * SS), "Create. Refine. Deliver.", font=fnt,
           fill=(219, 228, 240, 255))
    # Tagline, serif italic in gold.
    tagline = "Every great creation deserves a perfect finish."
    fnt, _ = fit_font("serif_italic", tagline, right - tx, 31 * SS)
    d.text((tx, 356 * SS), tagline, font=fnt, fill=GOLD + (255,))
    # Factual sub-line + rule.
    d.line([tx, 428 * SS, tx + 64 * SS, 428 * SS], fill=GOLD + (220,),
           width=3 * SS)
    fnt, _ = fit_font("regular", "75 local tools  ·  Six studios  ·  Publishing Passport",
                      right - tx - 84 * SS, 21 * SS)
    d.text((tx + 84 * SS, 416 * SS),
           "75 local tools  ·  Six studios  ·  Publishing Passport",
           font=fnt, fill=MIST + (255,))

    # Six studio bars with labels along the foot.
    margin, gap, bar_y, bar_h = 84 * SS, 12 * SS, 522 * SS, 12 * SS
    bar_w = (W - 2 * margin - 5 * gap) / 6
    label_font = font("medium", 15 * SS)
    for i, (label, colour) in enumerate(STUDIO_BARS):
        x = margin + i * (bar_w + gap)
        grad = diagonal_gradient((round(bar_w), bar_h),
                                 shade(colour, 1.15), shade(colour, 0.8))
        mask = Image.new("L", (round(bar_w), bar_h), 0)
        ImageDraw.Draw(mask).rounded_rectangle(
            [0, 0, round(bar_w) - 1, bar_h - 1], radius=bar_h // 2, fill=255)
        img.paste(grad, (round(x), bar_y), mask)
        d = ImageDraw.Draw(img, "RGBA")
        lw = tracked_width(d, label, label_font, 2.2 * SS)
        draw_tracked(d, (x + (bar_w - lw) / 2, bar_y + 24 * SS), label,
                     label_font, FAINT + (255,), 2.2 * SS)

    return img.convert("RGB").resize((1200, 630), Image.LANCZOS)


# --- Icons --------------------------------------------------------------------

def make_icon(size, box_fraction, rounded, opaque):
    """Mark on obsidian. box_fraction = mark-box size as a share of canvas."""
    SS = 8 if size <= 192 else 4
    S = size * SS
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    bg = diagonal_gradient((S, S), (20, 27, 40), OBSIDIAN).convert("RGBA")
    bg.alpha_composite(glow((S, S), (S * 0.30, S * 0.26), S * 0.62,
                            (91, 110, 225), 70))
    bg.alpha_composite(glow((S, S), (S * 0.85, S * 0.95), S * 0.55,
                            (20, 160, 143), 40))
    if rounded:
        mask = Image.new("L", (S, S), 0)
        ImageDraw.Draw(mask).rounded_rectangle(
            [0, 0, S - 1, S - 1], radius=round(S * 14 / 64), fill=255)
        img.paste(bg, (0, 0), mask)
    else:
        img.paste(bg, (0, 0))
    box = S * box_fraction
    # Centre the mark's visual bbox (x 10..54, y 8..59.4 in the 64 box).
    ox = S / 2 - 32 * box / 64
    oy = S / 2 - 33.7 * box / 64
    draw_mark(img, (ox, oy), box)
    out = img.resize((size, size), Image.LANCZOS)
    return out.convert("RGB") if opaque else out


def save(img, name):
    path = ASSETS / name
    img.save(path, "PNG", optimize=True)
    print(f"{name:24s} {img.width}x{img.height:<5d} {path.stat().st_size:>8d} bytes")
    return path


def main():
    ASSETS.mkdir(parents=True, exist_ok=True)
    print("fonts:", {k: str(font_path(k)) for k in FONT_CANDIDATES})
    save(make_og(), "og.png")
    # Favicon / 192: rounded obsidian tile, mark near full-bleed like the SVG.
    save(make_icon(32, 0.94, rounded=True, opaque=False), "favicon-32.png")
    save(make_icon(192, 0.94, rounded=True, opaque=False), "icon-192.png")
    # Apple touch: opaque full bleed (iOS applies its own mask), padded mark.
    save(make_icon(180, 0.76, rounded=False, opaque=True), "apple-touch-icon.png")
    # 512 maskable: full bleed, mark box 72% of canvas. Farthest mark point
    # is ~33.8/64 of the box from its centre => 0.72*33.8/64 = 38% of canvas
    # from centre, inside the 40% maskable safe-zone radius. Safe to declare
    # purpose "any maskable".
    save(make_icon(512, 0.72, rounded=False, opaque=True), "icon-512.png")


if __name__ == "__main__":
    main()
