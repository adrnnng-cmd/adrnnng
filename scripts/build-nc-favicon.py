#!/usr/bin/env python3
"""Build the approved Option A NC favicon.

N and C are the unmodified path data from assets/brand/news-chart.svg.
Nothing is redrawn: no opened hairlines, no extra stroke, no bold cut.
The letters sit centered on a 3600 square with a white #ffffff field and
#111111 ink. The same SVG is the source for favicon.ico (16, 32, 48) and
assets/brand/apple-touch-icon.png (180).

The News Chart wordmark and the OG image are not written.
"""
from __future__ import annotations

import re
import shutil
import struct
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WORDMARK = ROOT / "assets/brand" / "news-chart.svg"
SVG_OUT = ROOT / "assets" / "brand" / "favicon.svg"
ICO_OUT = ROOT / "assets" / "brand" / "favicon.ico"
ROOT_ICO = ROOT / "favicon.ico"
APPLE_OUT = ROOT / "assets" / "brand" / "apple-touch-icon.png"

# Approved Option A canvas. 160 font units is the gap that centers the
# unmodified letters with the translates in the accepted SVG.
SIDE = 3600
GAP = 160
ICO_SIZES = (16, 32, 48)
APPLE_SIZE = 180
INK = "#111111"
FIELD = "#ffffff"


def paths(svg: str) -> list[str]:
    found = re.findall(r'<path d="([^"]+)"', svg)
    if len(found) != 9:
        raise SystemExit(f"expected 9 wordmark paths, found {len(found)}")
    return found


def bbox(d: str) -> tuple[float, float, float, float]:
    tokens = re.findall(r"[MLHVQZ]|-?\d+(?:\.\d+)?", d)
    xs: list[float] = []
    ys: list[float] = []
    i = 0
    cx = cy = 0.0
    while i < len(tokens):
        op = tokens[i]
        i += 1
        if op == "Z":
            continue
        if op == "H":
            cx = float(tokens[i])
            i += 1
            xs.append(cx)
            ys.append(cy)
        elif op == "V":
            cy = float(tokens[i])
            i += 1
            xs.append(cx)
            ys.append(cy)
        elif op in ("M", "L"):
            cx, cy = float(tokens[i]), float(tokens[i + 1])
            i += 2
            xs.append(cx)
            ys.append(cy)
        elif op == "Q":
            nums = [float(tokens[i + n]) for n in range(4)]
            i += 4
            xs.extend(nums[0::2])
            ys.extend(nums[1::2])
            cx, cy = nums[2], nums[3]
        else:
            raise SystemExit(f"unexpected path op {op}")
    return min(xs), min(ys), max(xs), max(ys)


def fmt(value: float) -> str:
    rounded = round(value, 2)
    if abs(rounded - round(rounded)) < 1e-9:
        return str(int(round(rounded)))
    return f"{rounded:.2f}".rstrip("0")


def build(svg: str) -> str:
    items = paths(svg)
    n_d = items[0]
    c_d = items[4]
    if not n_d.startswith("M235.5 1500") or "L233.5 1500H603" not in n_d:
        raise SystemExit("path 1 is not the News Chart N")
    if not c_d.startswith("M801.5 -20"):
        raise SystemExit("path 5 is not the News Chart C")
    if "stroke" in n_d or "stroke" in c_d:
        raise SystemExit("wordmark paths must stay unstroked")
    nx0, ny0, nx1, ny1 = bbox(n_d)
    cx0, cy0, cx1, cy1 = bbox(c_d)
    ink_w = (nx1 - nx0) + GAP + (cx1 - cx0)
    ink_h = max(ny1, cy1) - min(ny0, cy0)
    pad_x = (SIDE - ink_w) / 2
    pad_y = (SIDE - ink_h) / 2
    n_tx = pad_x - nx0
    c_tx = pad_x + (nx1 - nx0) + GAP - cx0
    origin = pad_y + max(ny1, cy1)
    comment = (
        "<!-- NC favicon using exact unmodified N and C paths "
        "from assets/brand/news-chart.svg -->"
    )
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {SIDE} {SIDE}" '
        f'fill="{INK}" role="img" aria-label="NC">\n'
        f"{comment}\n"
        f'<rect width="{SIDE}" height="{SIDE}" fill="{FIELD}"/>\n'
        f'<g transform="translate(0 {fmt(origin)}) scale(1 -1)">\n'
        f'<path d="{n_d}" transform="translate({fmt(n_tx)} 0)"/>\n'
        f'<path d="{c_d}" transform="translate({fmt(c_tx)} 0)"/>\n'
        f"</g>\n</svg>\n"
    )


def raster(svg: Path, size: int) -> bytes:
    proc = subprocess.run(
        [
            "rsvg-convert",
            "--width",
            str(size),
            "--height",
            str(size),
            "--background-color",
            FIELD,
            "--format",
            "png",
            str(svg),
        ],
        check=True,
        capture_output=True,
    )
    return flatten_png(proc.stdout)


def flatten_png(png: bytes):
    from PIL import Image
    import io

    image = Image.open(io.BytesIO(png)).convert("RGBA")
    field = Image.new("RGB", image.size, (255, 255, 255))
    field.paste(image, mask=image.getchannel("A"))
    out = io.BytesIO()
    field.save(out, format="PNG", optimize=True)
    return out.getvalue()


def pack_ico(frames: list[tuple[int, bytes]]) -> bytes:
    count = len(frames)
    header = struct.pack("<HHH", 0, 1, count)
    entries = b""
    blobs = b""
    offset = 6 + 16 * count
    for size, png in frames:
        if not 1 <= size <= 255:
            raise SystemExit(f"ICO size {size} does not fit a directory byte")
        entries += struct.pack("<BBBBHHII", size, size, 0, 0, 1, 32, len(png), offset)
        blobs += png
        offset += len(png)
    return header + entries + blobs


def write_rasters() -> None:
    if shutil.which("rsvg-convert") is None:
        raise SystemExit("rsvg-convert is required to rasterize the favicon")
    frames = [(size, raster(SVG_OUT, size)) for size in ICO_SIZES]
    ico = pack_ico(frames)
    ICO_OUT.write_bytes(ico)
    ROOT_ICO.write_bytes(ico)
    APPLE_OUT.write_bytes(raster(SVG_OUT, APPLE_SIZE))


def main() -> None:
    svg = build(WORDMARK.read_text())
    if 'stroke-width' in svg or 'fill="#fff"' in svg or 'fill="#000"' in svg:
        raise SystemExit("refusing to write a bold or inverted favicon")
    SVG_OUT.write_text(svg)
    write_rasters()
    print(SVG_OUT.relative_to(ROOT))
    print(ICO_OUT.relative_to(ROOT))
    print(ROOT_ICO.relative_to(ROOT))
    print(APPLE_OUT.relative_to(ROOT))


if __name__ == "__main__":
    sys.exit(main())
