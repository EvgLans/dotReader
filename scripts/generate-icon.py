import math
import os
import struct
import zlib

# Чистый Python-генератор high-res PNG и multi-size ICO (не требует Pillow)
# С суперсэмплингом 2x для идеального сглаживания всех дуг и линий.


def clamp(v, lo=0.0, hi=1.0):
    return lo if v < lo else (hi if v > hi else v)


def smoothstep(edge0, edge1, x):
    t = clamp((x - edge0) / (edge1 - edge0))
    return t * t * (3.0 - 2.0 * t)


def blend(dst, src):
    """Alpha-over blending of RGBA tuples in [0..1]."""
    sa = src[3]
    da = dst[3]
    out_a = sa + da * (1.0 - sa)
    if out_a <= 1e-6:
        return (0.0, 0.0, 0.0, 0.0)
    out_r = (src[0] * sa + dst[0] * da * (1.0 - sa)) / out_a
    out_g = (src[1] * sa + dst[1] * da * (1.0 - sa)) / out_a
    out_b = (src[2] * sa + dst[2] * da * (1.0 - sa)) / out_a
    return (out_r, out_g, out_b, out_a)


def sd_rounded_box(px, py, bx, by, r):
    qx = abs(px) - bx + r
    qy = abs(py) - by + r
    return math.hypot(max(qx, 0.0), max(qy, 0.0)) + min(max(qx, qy), 0.0) - r


def sample_icon(u, v):
    """
    u, v in [-1, 1] (normalized icon coordinates).
    Returns RGBA in [0..1].
    """
    px_size = 2.0 / 512.0
    # Outer rounded square (squircle-like)
    d_box = sd_rounded_box(u, v, 0.88, 0.88, 0.24)
    box_alpha = 1.0 - smoothstep(-px_size * 1.2, px_size * 1.2, d_box)
    if box_alpha <= 0.001:
        return (0.0, 0.0, 0.0, 0.0)

    # Warm paper gradient background (#F5F3EA -> #EAE6D7)
    t_bg = clamp((v + 0.88) / 1.76)
    bg_r = (245 + (234 - 245) * t_bg) / 255.0
    bg_g = (243 + (230 - 243) * t_bg) / 255.0
    bg_b = (234 + (215 - 234) * t_bg) / 255.0
    col = (bg_r, bg_g, bg_b, box_alpha)

    # Subtle bright reading band inside horizontal guides
    band_half = 0.34
    in_band = (1.0 - smoothstep(band_half - px_size, band_half + px_size, abs(v))) * box_alpha
    if in_band > 0:
        col = blend(col, (250 / 255.0, 249 / 255.0, 243 / 255.0, in_band * 0.85))

    # Thin horizontal guide lines (top & bottom of reading band)
    line_half = 0.015
    d_hlines = min(abs(v - band_half), abs(v + band_half))
    hline_a = (1.0 - smoothstep(line_half - px_size, line_half + px_size, d_hlines)) * box_alpha
    if hline_a > 0:
        col = blend(col, (145 / 255.0, 140 / 255.0, 128 / 255.0, hline_a * 0.52))

    # Vertical reticle ticks (top & bottom, centered)
    tick_w = 0.016
    in_top_tick = (
        (1.0 - smoothstep(tick_w - px_size, tick_w + px_size, abs(u)))
        * (1.0 - smoothstep(0.0, px_size * 1.5, -v - band_half))
        * (1.0 - smoothstep(0.0, px_size * 1.5, v + 0.21))
    )
    in_bot_tick = (
        (1.0 - smoothstep(tick_w - px_size, tick_w + px_size, abs(u)))
        * (1.0 - smoothstep(0.0, px_size * 1.5, v - band_half))
        * (1.0 - smoothstep(0.0, px_size * 1.5, -v + 0.21))
    )
    tick_a = clamp(in_top_tick + in_bot_tick) * box_alpha
    if tick_a > 0:
        col = blend(col, (72 / 255.0, 69 / 255.0, 62 / 255.0, tick_a * 0.65))

    # Soft crimson halo around the central red dot
    dist_center = math.hypot(u, v)
    halo_a = (1.0 - smoothstep(0.14, 0.30, dist_center)) * box_alpha
    if halo_a > 0:
        col = blend(col, (158 / 255.0, 31 / 255.0, 40 / 255.0, halo_a * 0.16))

    # Signature crimson red dot (#A41F29 -> #8B1720 subtle highlight)
    dot_r = 0.175
    dot_a = (1.0 - smoothstep(dot_r - px_size * 1.3, dot_r + px_size * 1.3, dist_center)) * box_alpha
    if dot_a > 0:
        hi = clamp(1.0 - math.hypot(u + 0.05, v + 0.05) / 0.24)
        dr = (156 + 26 * hi) / 255.0
        dg = (29 + 12 * hi) / 255.0
        db = (39 + 12 * hi) / 255.0
        col = blend(col, (dr, dg, db, dot_a))

    # Subtle outer crisp border
    border_a = (
        smoothstep(-0.022, -0.008, d_box)
        * (1.0 - smoothstep(-0.004, 0.006, d_box))
        * box_alpha
    )
    if border_a > 0:
        col = blend(col, (40 / 255.0, 38 / 255.0, 33 / 255.0, border_a * 0.18))

    return col


def render_rgba(size):
    rows = bytearray()
    # 2x2 supersampling per pixel
    offsets = (-0.25, 0.25)
    for y in range(size):
        for x in range(size):
            r = g = b = a = 0.0
            for oy in offsets:
                for ox in offsets:
                    u = ((x + 0.5 + ox) / size) * 2.0 - 1.0
                    v = ((y + 0.5 + oy) / size) * 2.0 - 1.0
                    sr, sg, sb, sa = sample_icon(u, v)
                    r += sr * sa
                    g += sg * sa
                    b += sb * sa
                    a += sa
            a /= 4.0
            if a > 1e-6:
                r = clamp(r / 4.0 / a)
                g = clamp(g / 4.0 / a)
                b = clamp(b / 4.0 / a)
            else:
                r = g = b = 0.0
            rows.append(int(round(r * 255)))
            rows.append(int(round(g * 255)))
            rows.append(int(round(b * 255)))
            rows.append(int(round(clamp(a) * 255)))
    return bytes(rows)


def encode_png(width, height, rgba_bytes):
    def chunk(tag, data):
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)  # filter type 0
        raw.extend(rgba_bytes[y * stride : (y + 1) * stride])

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw), level=9)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", idat)
        + chunk(b"IEND", b"")
    )


def write_ico(path, png_images):
    """Writes a multi-resolution ICO file with PNG-encoded entries."""
    count = len(png_images)
    header = struct.pack("<HHH", 0, 1, count)
    offset = 6 + 16 * count
    entries = bytearray()
    blobs = bytearray()
    for size, png_data in png_images:
        dim = 0 if size >= 256 else size
        entries.extend(
            struct.pack("<BBBBHHII", dim, dim, 0, 0, 1, 32, len(png_data), offset)
        )
        offset += len(png_data)
        blobs.extend(png_data)
    with open(path, "wb") as f:
        f.write(header + entries + blobs)


def main():
    os.makedirs("build", exist_ok=True)
    sizes_for_ico = [16, 24, 32, 48, 64, 128, 256]
    ico_entries = []
    for s in sizes_for_ico:
        rgba = render_rgba(s)
        png = encode_png(s, s, rgba)
        ico_entries.append((s, png))
        if s == 256:
            with open(os.path.join("build", "icon.png"), "wb") as f:
                f.write(png)

    write_ico(os.path.join("build", "icon.ico"), ico_entries)
    print("Generated build/icon.png (256x256) and build/icon.ico (multi-size).")


if __name__ == "__main__":
    main()
