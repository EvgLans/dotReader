import json
import math
import os
import shutil
from PIL import Image, ImageDraw, ImageFont
from render_audio import render_challenge_track, render_groove_track

PROJECT_DIR = r"c:\Users\Evgeniy\Documents\Projects\dotReader"
MEDIA_ROOT = os.path.join(PROJECT_DIR, "docs", "media")
MARKETING_DIR = os.path.join(PROJECT_DIR, "marketing")
FRAMES_ROOT = r"C:\Users\Evgeniy\.gemini\antigravity\brain\62c574ab-430f-4fcf-8c19-82a64ad8e695\scratch\video_frames_v2"

os.makedirs(MARKETING_DIR, exist_ok=True)
if os.path.exists(FRAMES_ROOT):
    shutil.rmtree(FRAMES_ROOT)
os.makedirs(FRAMES_ROOT, exist_ok=True)

FONT_SERIF = r"C:\Windows\Fonts\georgia.ttf"
FONT_SERIF_BOLD = r"C:\Windows\Fonts\georgiab.ttf"
FONT_SERIF_ITALIC = r"C:\Windows\Fonts\georgiai.ttf"
FONT_SANS = r"C:\Windows\Fonts\segoeui.ttf"
FONT_SANS_SEMI = r"C:\Windows\Fonts\seguisb.ttf"
FONT_SANS_BOLD = r"C:\Windows\Fonts\segoeuib.ttf"
FONT_MONO = r"C:\Windows\Fonts\consola.ttf"

# Чистая яркая белая палитра для динамичных видео + тёмная Ночь для контраста
THEMES = {
    "white": {
        "bg": (255, 255, 255),
        "elevated": (250, 250, 252),
        "stage": (247, 247, 250),
        "border": (228, 228, 234),
        "guide": (196, 196, 206),
        "text": (17, 17, 20),
        "secondary": (84, 84, 94),
        "muted": (136, 136, 148),
        "accent": (214, 40, 40),
        "accent_soft": (250, 226, 226),
    },
    "night": {
        "bg": (19, 19, 21),
        "elevated": (27, 27, 31),
        "stage": (23, 23, 27),
        "border": (50, 50, 58),
        "guide": (72, 72, 82),
        "text": (236, 233, 225),
        "secondary": (165, 161, 152),
        "muted": (111, 108, 101),
        "accent": (226, 74, 86),
        "accent_soft": (62, 34, 39),
    },
}

_font_cache = {}


def font(path, size):
    key = (path, size)
    if key not in _font_cache:
        _font_cache[key] = ImageFont.truetype(path, size)
    return _font_cache[key]


def ease_out_cubic(t):
    t = max(0.0, min(1.0, t))
    return 1.0 - (1.0 - t) ** 3


def ease_in_out_sine(t):
    t = max(0.0, min(1.0, t))
    return -(math.cos(math.pi * t) - 1.0) / 2.0


def ease_in_out_cubic(t):
    t = max(0.0, min(1.0, t))
    return 4 * t * t * t if t < 0.5 else 1 - ((-2 * t + 2) ** 3) / 2


def compute_orp(word):
    letters = [i for i, ch in enumerate(word) if ch.isalnum()]
    if not letters:
        mid = len(word) // 2
        return word[:mid], word[mid : mid + 1], word[mid + 1 :]
    first, last = letters[0], letters[-1]
    core_len = last - first + 1
    if core_len <= 1:
        off = 0
    elif core_len <= 5:
        off = 1
    elif core_len <= 9:
        off = 2
    elif core_len <= 13:
        off = 3
    else:
        off = 4
    idx = min(first + off, last)
    if not word[idx].isalnum():
        if idx + 1 <= last and word[idx + 1].isalnum():
            idx += 1
        elif idx - 1 >= first and word[idx - 1].isalnum():
            idx -= 1
    return word[:idx], word[idx], word[idx + 1 :]


def draw_centered_text(draw, cx, y, text, fnt, fill):
    tw = draw.textlength(text, font=fnt)
    draw.text((cx - tw / 2, y), text, font=fnt, fill=fill)


def draw_brand_inline(draw, cx, cy, scale, theme, prefix_text=""):
    """Рисует стилизованный логотип dot●Reader (опционально с префиксом 'с помощью ' / 'with ')."""
    f_pre = font(FONT_SANS_SEMI, int(34 * scale))
    f_bold = font(FONT_SANS_BOLD, int(36 * scale))
    f_reg = font(FONT_SANS, int(36 * scale))

    w_pre = draw.textlength(prefix_text, font=f_pre) if prefix_text else 0
    w_dot = draw.textlength("dot", font=f_bold)
    w_reader = draw.textlength("Reader", font=f_reg)
    dot_gap = int(24 * scale)
    total_w = w_pre + w_dot + dot_gap + w_reader
    sx = cx - total_w / 2
    ty_pre = cy - int(22 * scale)
    ty = cy - int(24 * scale)

    if prefix_text:
        draw.text((sx, ty_pre), prefix_text, font=f_pre, fill=theme["secondary"])
    x_dot = sx + w_pre
    draw.text((x_dot, ty), "dot", font=f_bold, fill=theme["text"])
    dot_cx = x_dot + w_dot + dot_gap / 2
    dot_r = max(4, int(7 * scale))
    draw.ellipse([dot_cx - dot_r, cy - dot_r, dot_cx + dot_r, cy + dot_r], fill=theme["accent"])
    draw.text((x_dot + w_dot + dot_gap, ty), "Reader", font=f_reg, fill=theme["secondary"])


def draw_brand_pill(draw, cx, cy, scale, theme, dark=False):
    pw = int(280 * scale)
    ph = int(60 * scale)
    x0, y0 = cx - pw // 2, cy - ph // 2
    pill_bg = (20, 20, 24) if dark else theme["elevated"]
    pill_border = (48, 48, 56) if dark else theme["border"]
    txt_col = (255, 255, 255) if dark else theme["text"]
    reader_col = (184, 184, 196) if dark else theme["secondary"]

    draw.rounded_rectangle(
        [x0, y0, x0 + pw, y0 + ph],
        radius=ph // 2,
        fill=pill_bg,
        outline=pill_border,
        width=max(1, int(2 * scale)),
    )
    f_bold = font(FONT_SANS_BOLD, int(30 * scale))
    f_reg = font(FONT_SANS, int(30 * scale))
    w_dot = draw.textlength("dot", font=f_bold)
    w_reader = draw.textlength("Reader", font=f_reg)
    dot_gap = int(24 * scale)
    total_w = w_dot + dot_gap + w_reader
    sx = cx - total_w / 2
    ty = cy - int(19 * scale)
    draw.text((sx, ty), "dot", font=f_bold, fill=txt_col)
    dot_cx = sx + w_dot + dot_gap / 2
    dot_r = max(4, int(7 * scale))
    draw.ellipse([dot_cx - dot_r, cy - dot_r, dot_cx + dot_r, cy + dot_r], fill=theme["accent"])
    draw.text((sx + w_dot + dot_gap, ty), "Reader", font=f_reg, fill=reader_col)


def draw_rsvp_stage(
    img,
    x0,
    y0,
    w,
    h,
    word,
    font_size,
    theme_name="white",
    scan_progress=None,
    serif=True,
    axis_ratio=0.42,
):
    th = THEMES[theme_name]
    draw = ImageDraw.Draw(img, "RGBA")
    axis_x = x0 + w * axis_ratio

    draw.rectangle([x0, y0, x0 + w, y0 + h], fill=th["stage"])
    lw = max(1, int(h * 0.01))
    draw.line([(x0, y0), (x0 + w, y0)], fill=th["guide"], width=lw)
    draw.line([(x0, y0 + h), (x0 + w, y0 + h)], fill=th["guide"], width=lw)

    tick_h = int(h * 0.105)
    tick_w = max(2, int(h * 0.012))
    draw.rectangle([axis_x - tick_w / 2, y0, axis_x + tick_w / 2, y0 + tick_h], fill=th["guide"])
    draw.rectangle([axis_x - tick_w / 2, y0 + h - tick_h, axis_x + tick_w / 2, y0 + h], fill=th["guide"])

    before, orp, after = compute_orp(word) if word else ("", "", "")

    # Автофит размера шрифта, чтобы слово всегда вмещалось с запасом
    cur_size = font_size
    while cur_size > 28 and word:
        f_reg = font(FONT_SERIF if serif else FONT_SANS, cur_size)
        f_orp = font(FONT_SERIF_BOLD if serif else FONT_SANS_BOLD, cur_size)
        wb = draw.textlength(before, font=f_reg)
        wo = draw.textlength(orp, font=f_orp)
        wa = draw.textlength(after, font=f_reg)
        if (wb + wo / 2) <= (w * axis_ratio - 28) and (wa + wo / 2) <= (w * (1 - axis_ratio) - 28):
            break
        cur_size -= 4
    f_reg = font(FONT_SERIF if serif else FONT_SANS, cur_size)
    f_orp = font(FONT_SERIF_BOLD if serif else FONT_SANS_BOLD, cur_size)
    w_before = draw.textlength(before, font=f_reg)
    w_orp = draw.textlength(orp, font=f_orp)
    w_after = draw.textlength(after, font=f_reg)

    orp_x = axis_x - w_orp / 2
    before_x = orp_x - w_before
    after_x = orp_x + w_orp
    word_left = before_x
    word_right = after_x + w_after

    bbox = f_reg.getbbox("Др")
    text_h = bbox[3] - bbox[1]
    text_y = y0 + (h - text_h) / 2 - bbox[1] * 0.72
    dot_y_top = y0 + tick_h + int(h * 0.055)
    dot_y_bot = y0 + h - tick_h - int(h * 0.055)
    dot_r = max(4, int(h * 0.032))

    dot_x = axis_x
    dot_scale = 1.0
    if scan_progress is not None and word:
        acc = th["accent"]
        draw.ellipse(
            [axis_x - dot_r, dot_y_top - dot_r, axis_x + dot_r, dot_y_top + dot_r],
            fill=(acc[0], acc[1], acc[2], 55),
        )
        trail_y = y0 + h * 0.72
        if scan_progress <= 0.16:
            dot_x = axis_x
        elif scan_progress <= 0.25:
            p = ease_out_cubic((scan_progress - 0.16) / 0.09)
            dot_x = axis_x + (word_left - axis_x) * p
            dot_scale = 1.08
            draw.ellipse(
                [dot_x - cur_size * 0.65, y0 + h * 0.16, dot_x + cur_size * 0.65, y0 + h * 0.84],
                fill=(acc[0], acc[1], acc[2], int(48 * p)),
            )
        elif scan_progress <= 0.68:
            p = ease_in_out_sine((scan_progress - 0.25) / 0.43)
            dot_x = word_left + (word_right - word_left) * p
            dot_scale = 1.15
            draw.ellipse(
                [dot_x - cur_size * 0.7, y0 + h * 0.16, dot_x + cur_size * 0.7, y0 + h * 0.84],
                fill=(acc[0], acc[1], acc[2], 42),
            )
            if dot_x > word_left + 2:
                draw.rounded_rectangle(
                    [word_left, trail_y, dot_x, trail_y + max(3, int(h * 0.016))],
                    radius=2,
                    fill=(acc[0], acc[1], acc[2], 215),
                )
        elif scan_progress <= 0.82:
            p = ease_in_out_cubic((scan_progress - 0.68) / 0.14)
            dot_x = word_right + (axis_x - word_right) * p
            fade = 1.0 - p
            draw.rounded_rectangle(
                [word_left, trail_y, word_right, trail_y + max(3, int(h * 0.016))],
                radius=2,
                fill=(acc[0], acc[1], acc[2], int(175 * fade)),
            )
        else:
            p = ease_out_cubic((scan_progress - 0.82) / 0.18)
            dot_x = axis_x
            ring_r = dot_r * (1.2 + p * 3.2)
            ring_a = int(205 * (1.0 - p))
            if ring_a > 5:
                draw.ellipse(
                    [axis_x - ring_r, dot_y_top - ring_r, axis_x + ring_r, dot_y_top + ring_r],
                    outline=(acc[0], acc[1], acc[2], ring_a),
                    width=max(2, int(h * 0.014)),
                )

    r_now = dot_r * dot_scale
    acc = th["accent"]
    halo_r = r_now * 2.1
    draw.ellipse([dot_x - halo_r, dot_y_top - halo_r, dot_x + halo_r, dot_y_top + halo_r], fill=(acc[0], acc[1], acc[2], 38))
    draw.ellipse([dot_x - r_now, dot_y_top - r_now, dot_x + r_now, dot_y_top + r_now], fill=acc)
    bot_r = max(2, int(dot_r * 0.6))
    draw.ellipse([axis_x - bot_r, dot_y_bot - bot_r, axis_x + bot_r, dot_y_bot + bot_r], fill=(acc[0], acc[1], acc[2], 125))

    if word:
        if before:
            draw.text((before_x, text_y), before, font=f_reg, fill=th["text"])
        if orp:
            draw.text((orp_x, text_y), orp, font=f_orp, fill=th["accent"])
        if after:
            draw.text((after_x, text_y), after, font=f_reg, fill=th["text"])


def crop_zoom_image(src_img, out_w, out_h, zoom, focus_x=0.5, focus_y=0.5):
    """Шёлковый субпиксельный Ken Burns зум без 1px тряски (float box в resize)."""
    sw, sh = src_img.size
    aspect = out_w / out_h
    if sw / sh > aspect:
        base_h = float(sh)
        base_w = sh * aspect
    else:
        base_w = float(sw)
        base_h = sw / aspect

    cw = max(80.0, base_w / zoom)
    ch = max(80.0, base_h / zoom)
    cx = sw * focus_x
    cy = sh * focus_y
    x0 = max(0.0, min(sw - cw, cx - cw / 2.0))
    y0 = max(0.0, min(sh - ch, cy - ch / 2.0))
    return src_img.resize(
        (out_w, out_h),
        resample=Image.Resampling.LANCZOS,
        box=(x0, y0, x0 + cw, y0 + ch),
    )


def paste_rounded_card(canvas, card_img, x, y, radius=18, border_color=(220, 220, 228)):
    """Вставляет карточку со скруглёнными углами и мягкой тенью на белый фон."""
    w, h = card_img.size
    d = ImageDraw.Draw(canvas, "RGBA")
    # Мягкая многослойная тень
    for off, alpha in [(14, 10), (8, 16), (3, 22)]:
        d.rounded_rectangle(
            [x - off // 2, y + off, x + w + off // 2, y + h + off + 4],
            radius=radius + 2,
            fill=(17, 17, 24, alpha),
        )
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, w, h], radius=radius, fill=255)
    canvas.paste(card_img, (x, y), mask)
    d.rounded_rectangle([x, y, x + w, y + h], radius=radius, outline=border_color, width=2)


# ==============================================================================
# 1. Animated README GIFs (EN & RU) — чистый светлый/ночной стиль
# ==============================================================================
def render_readme_gif(lang="en"):
    out_gif = os.path.join(MEDIA_ROOT, lang, "demo.gif")
    print(f"Rendering {out_gif}...")
    W, H = 960, 540
    fps = 20
    frames = []

    def make_shell(theme_name, caption, wpm_text):
        th = THEMES[theme_name]
        im = Image.new("RGB", (W, H), th["bg"])
        d = ImageDraw.Draw(im)
        d.line([(0, 44), (W, 44)], fill=th["border"], width=1)
        f_b = font(FONT_SANS_BOLD, 16)
        f_r = font(FONT_SANS, 16)
        d.text((20, 12), "dot", font=f_b, fill=th["text"])
        d.ellipse([48, 19, 55, 26], fill=th["accent"])
        d.text((60, 12), "Reader", font=f_r, fill=th["secondary"])
        draw_centered_text(d, W / 2, 13, caption, font(FONT_SANS, 13), th["muted"])
        draw_centered_text(d, W / 2, 368, wpm_text, font(FONT_SERIF_ITALIC, 18), th["secondary"])
        return im

    if lang == "ru":
        top_cap = "RSVP + Умный проход по сложным словам"
        wpm_day = "250 слов/мин · Светлая тема"
        scan_hint = "Умный проход: красная точка ведёт взгляд по термину и возвращает фокус в центр"
        night_cap = "Темы: Свет · Бумага · Ночь"
        wpm_night = "350 слов/мин · Ночная тема"
        seq_day = [
            ("Смотрите", 0.24, False),
            ("на", 0.18, False),
            ("одну", 0.20, False),
            ("красную", 0.24, False),
            ("точку.", 0.40, False),
            ("Читайте", 0.22, False),
            ("книги", 0.22, False),
            ("быстрее", 0.24, False),
            ("—", 0.20, False),
            ("даже", 0.20, False),
            ("феноменология", 1.55, True),
            ("и", 0.18, False),
            ("1978", 1.05, True),
            ("легко.", 0.50, False),
        ]
        seq_night = [
            ("Ночная", 0.26, False),
            ("тема", 0.24, False),
            ("для", 0.20, False),
            ("спокойного", 0.28, False),
            ("чтения.", 0.65, False),
        ]
    else:
        top_cap = "RSVP + Smart Term Scan"
        wpm_day = "250 WPM · Light theme"
        scan_hint = "Smart Scan: the red dot guides your gaze across complex terms and returns to center"
        night_cap = "Themes: Light · Paper · Night"
        wpm_night = "350 WPM · Night theme"
        seq_day = [
            ("Focus", 0.24, False),
            ("on", 0.18, False),
            ("one", 0.20, False),
            ("red", 0.22, False),
            ("dot.", 0.40, False),
            ("Read", 0.22, False),
            ("books", 0.22, False),
            ("faster", 0.24, False),
            ("—", 0.20, False),
            ("even", 0.20, False),
            ("phenomenology", 1.55, True),
            ("and", 0.18, False),
            ("1978", 1.05, True),
            ("effortlessly.", 0.50, False),
        ]
        seq_night = [
            ("Night", 0.26, False),
            ("theme", 0.24, False),
            ("for", 0.20, False),
            ("calm", 0.26, False),
            ("reading.", 0.65, False),
        ]

    for word, dur, is_scan in seq_day:
        n = max(1, int(round(dur * fps)))
        for i in range(n):
            im = make_shell("white", top_cap, wpm_day)
            sp = (i / max(1, n - 1)) if is_scan else None
            draw_rsvp_stage(im, 70, 170, W - 140, 175, word, 56, "white", scan_progress=sp)
            if is_scan:
                draw_centered_text(ImageDraw.Draw(im), W / 2, 418, scan_hint, font(FONT_SANS, 14), THEMES["white"]["accent"])
            frames.append(im)

    for word, dur, _ in seq_night:
        n = max(1, int(round(dur * fps)))
        for _ in range(n):
            im = make_shell("night", night_cap, wpm_night)
            draw_rsvp_stage(im, 70, 170, W - 140, 175, word, 56, "night")
            frames.append(im)

    p_frames = [f.quantize(colors=96, method=Image.Quantize.MEDIANCUT) for f in frames]
    p_frames[0].save(
        out_gif,
        save_all=True,
        append_images=p_frames[1:],
        duration=int(1000 / fps),
        loop=0,
        optimize=True,
    )
    print(f"  Saved {out_gif} ({os.path.getsize(out_gif) // 1024} KB)")


# ==============================================================================
# 2. Dynamic YouTube Promo Video (1920x1080, 30fps, WHITE BG, Bottom Captions, Music) — EN & RU
# ==============================================================================
def render_youtube_promo(lang="en"):
    print(f"Rendering Dynamic YouTube Promo ({lang.upper()}, 1920x1080)...")
    W, H = 1920, 1080
    fps = 30
    out_dir = os.path.join(FRAMES_ROOT, f"promo_{lang}")
    os.makedirs(out_dir, exist_ok=True)
    media_lang = os.path.join(MEDIA_ROOT, lang)
    th = THEMES["white"]
    idx = 0

    def save_frame(im):
        nonlocal idx
        im.save(os.path.join(out_dir, f"frame_{idx:05d}.png"))
        idx += 1

    if lang == "ru":
        intro_title = "Минималистичная RSVP-читалка для Windows"
        intro_sub = "Бесплатно  ·  Open Source  ·  100% оффлайн  ·  Без рекламы"
        scan_note = "Красная точка ведёт взгляд слева направо и возвращает фокус в центр"
        rsvp_seq = [
            ("Хватит", 0.22, False, "250 слов/мин", "white"),
            ("прыгать", 0.22, False, "250 слов/мин", "white"),
            ("глазами", 0.22, False, "250 слов/мин", "white"),
            ("по строкам.", 0.38, False, "250 слов/мин", "white"),
            ("Удерживайте", 0.24, False, "350 слов/мин", "white"),
            ("взгляд", 0.20, False, "350 слов/мин", "white"),
            ("на", 0.16, False, "350 слов/мин", "white"),
            ("одной", 0.18, False, "350 слов/мин", "white"),
            ("точке.", 0.36, False, "350 слов/мин", "white"),
            ("Сложные", 0.22, False, "350 слов/мин", "white"),
            ("слова?", 0.28, False, "350 слов/мин", "white"),
            ("нейропластичность", 1.75, True, "Умный проход по термину", "white"),
            ("1978", 1.15, True, "Проход по датам", "white"),
            ("«Умный ритм»", 1.40, True, "Проход по кавычкам", "white"),
        ]
        # Динамичные UI-сцены (Ken Burns зум + кроссфейд темы + подписи СНИЗУ!)
        ui_scenes = [
            ("library-light.png", None, 1.0, 1.14, 0.50, 0.38, "Все книги и статьи на одной полке", "FB2 · EPUB · PDF · TXT · Ссылки на статьи с очисткой рекламы"),
            ("reader-light.png", "reader-night.png", 1.0, 1.08, 0.50, 0.52, "Светлая, бумажная и ночная темы + контекст на паузе", "Нажмите пробел — увидите весь абзац и сможете перейти к любому слову"),
            ("dictionary-light.png", None, 1.0, 1.15, 0.56, 0.45, "Личный словарь прямо внутри читалки", "Клавиша D на паузе · Папки-категории · Автопоиск определений"),
            ("calibration-light.png", None, 1.0, 1.10, 0.50, 0.52, "Встроенный тест и калибровка скорости", "Находит предел восприятия и подбирает комфортный темп в 1 клик"),
        ]
        outro_h = "Читайте быстрее. Сохраняйте фокус."
        outro_sub = "Бесплатно и с открытым кодом (MIT) для Windows 10 / 11"
    else:
        intro_title = "Minimalist RSVP Speed Reader for Windows"
        intro_sub = "Free  ·  Open Source  ·  100% Offline  ·  No Ads"
        scan_note = "The red dot guides your gaze left-to-right and pulls focus back to center"
        rsvp_seq = [
            ("Stop", 0.22, False, "250 WPM", "white"),
            ("jumping", 0.22, False, "250 WPM", "white"),
            ("across", 0.20, False, "250 WPM", "white"),
            ("lines.", 0.36, False, "250 WPM", "white"),
            ("Lock", 0.20, False, "350 WPM", "white"),
            ("your", 0.18, False, "350 WPM", "white"),
            ("gaze", 0.20, False, "350 WPM", "white"),
            ("on", 0.16, False, "350 WPM", "white"),
            ("one", 0.18, False, "350 WPM", "white"),
            ("dot.", 0.36, False, "350 WPM", "white"),
            ("Hard", 0.20, False, "350 WPM", "white"),
            ("words?", 0.28, False, "350 WPM", "white"),
            ("phenomenology", 1.75, True, "Smart Term Scan", "white"),
            ("1978", 1.15, True, "Smart Scan on Years", "white"),
            ("«Smart Pacing»", 1.40, True, "Smart Scan on Quotes", "white"),
        ]
        ui_scenes = [
            ("library-light.png", None, 1.0, 1.14, 0.50, 0.38, "All Your Books & Web Articles in One Place", "FB2 · EPUB · PDF · TXT · Clean article import from any URL"),
            ("reader-light.png", "reader-night.png", 1.0, 1.08, 0.50, 0.52, "Light, Paper & Night Themes + Context on Pause", "Pause anytime to view the full paragraph and click any word"),
            ("dictionary-light.png", None, 1.0, 1.15, 0.56, 0.45, "Built-in Personal Dictionary", "Press D while paused · Custom folders · One-click auto-definitions"),
            ("calibration-light.png", None, 1.0, 1.10, 0.50, 0.52, "Built-in Speed Calibration Mini-Game", "Finds your peak reading speed and sets a comfortable book pace"),
        ]
        outro_h = "Read faster. Stay focused."
        outro_sub = "100% Free & Open Source (MIT) for Windows 10 / 11"

    # 1. Динамичный интро-кадр на чистом белом (2.6s)
    for i in range(int(2.6 * fps)):
        p = ease_out_cubic(i / (0.65 * fps))
        im = Image.new("RGB", (W, H), th["bg"])
        d = ImageDraw.Draw(im)
        # Пульсирующая красная линия-акцент
        lw_bar = int(120 * p)
        d.rounded_rectangle([W // 2 - lw_bar, 290, W // 2 + lw_bar, 294], radius=2, fill=th["accent"])
        draw_brand_pill(d, W // 2, int(410 - (1 - p) * 24), 1.95, th, dark=False)
        draw_centered_text(d, W // 2, int(545 + (1 - p) * 18), intro_title, font(FONT_SERIF, 48), th["text"])
        draw_centered_text(d, W // 2, int(630 + (1 - p) * 18), intro_sub, font(FONT_SANS, 28), th["secondary"])
        save_frame(im)

    # 2. Живое RSVP + 3-фазный Проход (~9.2s)
    for word, dur, is_scan, label, tname in rsvp_seq:
        n = max(1, int(round(dur * fps)))
        cth = THEMES[tname]
        for i in range(n):
            im = Image.new("RGB", (W, H), cth["bg"])
            d = ImageDraw.Draw(im)
            draw_brand_pill(d, W // 2, 115, 1.15, cth, dark=False)
            sp = (i / max(1, n - 1)) if is_scan else None
            draw_rsvp_stage(im, 180, 320, W - 360, 320, word, 108, tname, scan_progress=sp)
            draw_centered_text(d, W // 2, 700, label, font(FONT_SERIF_ITALIC, 34), cth["secondary"])
            if is_scan:
                draw_centered_text(d, W // 2, 770, scan_note, font(FONT_SANS_SEMI, 27), cth["accent"])
            save_frame(im)

    # 3. Динамичные UI-сцены (Ken Burns зум + кроссфейд тем + подписи СТРОГО СНИЗУ!)
    card_w, card_h = 1380, 740
    card_x = (W - card_w) // 2
    card_y = 64

    for s_idx, (img1_name, img2_name, z0, z1, fx, fy, cap_title, cap_sub) in enumerate(ui_scenes):
        im1 = Image.open(os.path.join(media_lang, img1_name)).convert("RGB")
        im2 = Image.open(os.path.join(media_lang, img2_name)).convert("RGB") if img2_name else None
        scene_frames = int(2.8 * fps) if im2 else int(2.4 * fps)

        for i in range(scene_frames):
            t_norm = i / max(1, scene_frames - 1)
            enter_p = ease_out_cubic(min(1.0, i / (0.35 * fps)))
            zoom = z0 + (z1 - z0) * ease_in_out_sine(t_norm)

            im = Image.new("RGB", (W, H), th["bg"])
            card_view = crop_zoom_image(im1, card_w, card_h, zoom, fx, fy)

            # Если есть 2-й скриншот (живой переход Свет -> Ночь прямо на сцене!)
            if im2 is not None and t_norm > 0.42:
                blend_p = ease_in_out_cubic(min(1.0, (t_norm - 0.42) / 0.25))
                card_view2 = crop_zoom_image(im2, card_w, card_h, zoom, fx, fy)
                card_view = Image.blend(card_view, card_view2, blend_p)

            slide_x = int(card_x + (1.0 - enter_p) * 90)
            paste_rounded_card(im, card_view, slide_x, card_y, radius=18, border_color=th["border"])

            # Текст СТРОГО СНИЗУ (чисто, читаемо, с акцентной красной точкой и прогресс-индикатором!)
            d = ImageDraw.Draw(im)
            cap_y = card_y + card_h + 44 + int((1.0 - enter_p) * 16)
            # Точки-шаги сцен
            dot_y = cap_y - 18
            for k in range(len(ui_scenes)):
                dx = W // 2 + (k - (len(ui_scenes) - 1) / 2.0) * 22
                r = 5 if k == s_idx else 3
                c = th["accent"] if k == s_idx else th["guide"]
                d.ellipse([dx - r, dot_y - r, dx + r, dot_y + r], fill=c)

            draw_centered_text(d, W // 2, cap_y + 2, cap_title, font(FONT_SERIF_BOLD, 40), th["text"])
            draw_centered_text(d, W // 2, cap_y + 58, cap_sub, font(FONT_SANS, 25), th["secondary"])
            save_frame(im)

    # 4. Финал на чистом белом (3.8s)
    for i in range(int(3.8 * fps)):
        p = ease_out_cubic(min(1.0, i / (0.5 * fps)))
        im = Image.new("RGB", (W, H), th["bg"])
        d = ImageDraw.Draw(im)
        draw_brand_pill(d, W // 2, int(290 - (1 - p) * 16), 1.9, th, dark=False)
        draw_centered_text(d, W // 2, 420, outro_h, font(FONT_SERIF, 58), th["text"])
        draw_centered_text(d, W // 2, 520, outro_sub, font(FONT_SANS_SEMI, 30), th["accent"])

        bx, by, bw, bh = W // 2 - 430, 625, 860, 76
        d.rounded_rectangle([bx, by, bx + bw, by + bh], radius=16, fill=th["elevated"], outline=th["border"], width=2)
        draw_centered_text(d, W // 2, by + 20, "winget install -e --id EvgLans.dotReader", font(FONT_MONO, 28), th["text"])
        draw_centered_text(d, W // 2, 755, "github.com/EvgLans/dotReader", font(FONT_SANS_SEMI, 28), th["secondary"])
        save_frame(im)

    total_s = idx / fps
    wav_path = os.path.join(FRAMES_ROOT, f"promo_{lang}.wav")
    render_groove_track(wav_path, total_s, bpm=112.0)
    print(f"  Promo ({lang}) ready: {idx} frames ({total_s:.1f}s) + audio")
    return {"frames": out_dir, "audio": wav_path, "out": os.path.join(MARKETING_DIR, f"dotReader-promo-{lang}-1080p.mp4"), "w": W, "h": H, "fps": fps}


# ==============================================================================
# 3. Viral Speed-Challenge Shorts (1080x1920, WHITE BG, Ready/Set/Go, Accelerating Music!)
# ==============================================================================
def render_challenge_short(lang="ru"):
    print(f"Rendering Challenge Short ({lang.upper()}, 1080x1920)...")
    W, H = 1080, 1920
    fps = 30
    out_dir = os.path.join(FRAMES_ROOT, f"challenge_{lang}")
    os.makedirs(out_dir, exist_ok=True)
    th = THEMES["white"]
    idx = 0

    def save_frame(im):
        nonlocal idx
        im.save(os.path.join(out_dir, f"frame_{idx:05d}.png"))
        idx += 1

    if lang == "ru":
        hook_1 = "Какую скорость"
        hook_2 = "ты выдержишь?"
        hook_sub = "Смотри точно на красную точку"
        countdown = [("На старт!", 0.75), ("Внимание!", 0.75), ("Марш!", 0.65)]
        tiers = [
            (250, "250 слов/мин", ["Сейчас", "совсем", "легко.", "Просто", "удерживай", "взгляд", "на", "красной", "точке."]),
            (325, "325 слов/мин", ["Глаза", "больше", "не", "прыгают", "по", "строкам,", "а", "мозг", "считывает", "слова", "целиком."]),
            (425, "425 слов/мин", ["Сложный", "термин?", "нейропластичность", "Точка", "сама", "ведёт", "взгляд", "и", "возвращает", "фокус."]),
            (550, "550 слов/мин", ["Уже", "в", "два", "раза", "быстрее", "обычного", "чтения!", "Всё", "ещё", "успеваешь", "улавливать", "смысл?"]),
            (750, "750 слов/мин", ["Максимальный", "разгон!", "Если", "ты", "читаешь", "эти", "слова", "прямо", "сейчас", "—", "это", "просто", "космос!"]),
        ]
        scan_word = "нейропластичность"
        scan_badge = "Умный проход по сложному слову"
        cta_q = "Какую скорость ты выдержал?"
        cta_a = "Напиши в комментариях!"
        cta_app_1 = "Читай любые книги и статьи так же"
        cta_with_prefix = "с помощью "
        cta_free = "Бесплатно · Open Source · Windows"
        cta_link = "github.com/EvgLans/dotReader"
    else:
        hook_1 = "What reading speed"
        hook_2 = "can you handle?"
        hook_sub = "Lock your eyes on the red dot"
        countdown = [("Ready!", 0.75), ("Set!", 0.75), ("Go!", 0.65)]
        tiers = [
            (250, "250 WPM", ["Starting", "calm.", "Just", "keep", "your", "eyes", "locked", "on", "the", "red", "dot."]),
            (325, "325 WPM", ["No", "more", "eye", "jumps", "across", "lines", "—", "your", "brain", "reads", "whole", "words", "instantly."]),
            (425, "425 WPM", ["Hard", "term?", "phenomenology", "The", "red", "dot", "scans", "it", "and", "pulls", "focus", "back."]),
            (550, "550 WPM", ["Already", "twice", "as", "fast", "as", "normal", "reading!", "Still", "catching", "every", "word?"]),
            (750, "750 WPM", ["Full", "overdrive!", "If", "you", "can", "still", "read", "this", "right", "now", "your", "focus", "is", "unreal!"]),
        ]
        scan_word = "phenomenology"
        scan_badge = "Smart Term Scan"
        cta_q = "What speed did you handle?"
        cta_a = "Drop your WPM in the comments!"
        cta_app_1 = "Read any book or article like this"
        cta_with_prefix = "with "
        cta_free = "Free · Open Source · Windows"
        cta_link = "github.com/EvgLans/dotReader"

    def make_base():
        im = Image.new("RGB", (W, H), th["bg"])
        draw_brand_pill(ImageDraw.Draw(im), W // 2, 235, 1.55, th, dark=True)
        return im

    # 1. Отсчёт прямо в полосе текста: «На старт!» -> «Внимание!» -> «Марш!»
    countdown_times = []
    for cue_word, cue_dur in countdown:
        countdown_times.append(idx / fps)
        n = int(round(cue_dur * fps))
        for _ in range(n):
            im = make_base()
            d = ImageDraw.Draw(im)
            draw_centered_text(d, W // 2, 420, hook_1, font(FONT_SERIF, 72), th["text"])
            draw_centered_text(d, W // 2, 510, hook_2, font(FONT_SERIF_BOLD, 74), th["accent"])
            draw_rsvp_stage(im, 0, 740, W, 330, cue_word, 102, "white")
            draw_centered_text(d, W // 2, 1140, hook_sub, font(FONT_SANS_SEMI, 38), th["secondary"])
            save_frame(im)

    # 2. Уровни ускорения (запоминаем тайминги для синхронного ускорения музыки!)
    tier_segments = []
    scan_window = None

    for wpm, label, words in tiers:
        seg_start = idx / fps
        base_dur = 60.0 / wpm
        for word in words:
            is_scan = word == scan_word
            if is_scan:
                s0 = idx / fps
                dur = 1.65
                scan_window = (s0, s0 + dur)
            else:
                dur = base_dur * 1.45 if word.endswith((".", "!", "?")) else base_dur
            n = max(2, int(round(dur * fps)))
            for i in range(n):
                im = make_base()
                d = ImageDraw.Draw(im)
                draw_centered_text(d, W // 2, 480, hook_sub, font(FONT_SANS, 34), th["muted"])
                sp = (i / max(1, n - 1)) if is_scan else None
                draw_rsvp_stage(im, 0, 740, W, 330, word, 104, "white", scan_progress=sp)
                draw_centered_text(d, W // 2, 1135, label, font(FONT_SERIF_ITALIC, 54), th["text"])
                if is_scan:
                    draw_centered_text(d, W // 2, 1230, scan_badge, font(FONT_SANS_SEMI, 34), th["accent"])
                draw_centered_text(d, W // 2, 1590, cta_free, font(FONT_SANS, 30), th["muted"])
                save_frame(im)
        tier_segments.append((seg_start, idx / fps))

    # 3. Позитивный финал + стилизованное «с помощью dot●Reader» (4.5s)
    outro_start = idx / fps
    for _ in range(int(4.5 * fps)):
        im = make_base()
        d = ImageDraw.Draw(im)
        draw_rsvp_stage(im, 0, 560, W, 270, "", 96, "white")
        draw_centered_text(d, W // 2, 880, "750 слов/мин" if lang == "ru" else "750 WPM", font(FONT_SERIF_ITALIC, 44), th["muted"])
        draw_centered_text(d, W // 2, 975, cta_q, font(FONT_SERIF, 54), th["text"])
        draw_centered_text(d, W // 2, 1055, cta_a, font(FONT_SERIF_BOLD, 54), th["accent"])

        bx, by, bw, bh = 74, 1200, W - 148, 295
        d.rounded_rectangle([bx, by, bx + bw, by + bh], radius=30, fill=th["elevated"], outline=th["border"], width=3)
        draw_centered_text(d, W // 2, by + 34, cta_app_1, font(FONT_SANS_SEMI, 36), th["text"])
        draw_brand_inline(d, W // 2, by + 122, 1.15, th, prefix_text=cta_with_prefix)
        draw_centered_text(d, W // 2, by + 182, cta_free, font(FONT_SANS, 29), th["accent"])
        draw_centered_text(d, W // 2, by + 232, cta_link, font(FONT_MONO, 29), th["secondary"])
        save_frame(im)

    total_s = idx / fps
    wav_path = os.path.join(FRAMES_ROOT, f"challenge_{lang}.wav")
    render_challenge_track(wav_path, total_s, countdown_times, tier_segments, scan_window, outro_start)
    print(f"  Challenge Short ({lang}) ready: {idx} frames ({total_s:.1f}s) + adaptive music")
    return {"frames": out_dir, "audio": wav_path, "out": os.path.join(MARKETING_DIR, f"dotReader-challenge-{lang}-1080x1920.mp4"), "w": W, "h": H, "fps": fps}


# ==============================================================================
# 4. Feature-Showcase Shorts (1080x1920, WHITE BG, Dynamic Zoom, Music) — RU & EN
# ==============================================================================
def render_features_short(lang="ru"):
    print(f"Rendering Features Short ({lang.upper()}, 1080x1920)...")
    W, H = 1080, 1920
    fps = 30
    out_dir = os.path.join(FRAMES_ROOT, f"features_{lang}")
    os.makedirs(out_dir, exist_ok=True)
    media_lang = os.path.join(MEDIA_ROOT, lang)
    th = THEMES["white"]
    idx = 0

    def save_frame(im):
        nonlocal idx
        im.save(os.path.join(out_dir, f"frame_{idx:05d}.png"))
        idx += 1

    if lang == "ru":
        hook_top = "Читай книги в 2× быстрее"
        hook_bot = "Бесплатная open-source читалка"
        rsvp_demo = [
            ("Одна", 0.24, False),
            ("красная", 0.24, False),
            ("точка.", 0.36, False),
            ("Ноль", 0.22, False),
            ("лишних", 0.22, False),
            ("движений", 0.24, False),
            ("глаз.", 0.36, False),
            ("феноменология", 1.55, True),
            ("1978", 1.05, True),
        ]
        scan_sub = "Умный проход сам ведёт взгляд по сложным терминам и датам"
        ui_cards = [
            ("library-light.png", None, 1.05, 1.24, 0.50, 0.38, "Любые книги и статьи", "FB2 · EPUB · PDF · TXT · Ссылки на статьи"),
            ("reader-light.png", "reader-night.png", 1.05, 1.18, 0.50, 0.52, "3 темы и контекст на паузе", "Свет, Бумага и Ночь · Клик по любому слову"),
            ("dictionary-light.png", None, 1.08, 1.26, 0.55, 0.45, "Личный словарь в 1 клик", "Нажмите D на паузе · Папки · Автоопределения"),
            ("calibration-light.png", None, 1.05, 1.18, 0.50, 0.52, "Тест скорости внутри", "Подбирает комфортный темп за 20 секунд"),
        ]
        cta_1 = "Попробуй бесплатно"
        cta_2 = "Open Source · Без рекламы · Без трекеров"
    else:
        hook_top = "Read books 2× faster"
        hook_bot = "Free open-source desktop reader"
        rsvp_demo = [
            ("One", 0.22, False),
            ("red", 0.22, False),
            ("dot.", 0.36, False),
            ("Zero", 0.22, False),
            ("eye", 0.20, False),
            ("jumps.", 0.36, False),
            ("phenomenology", 1.55, True),
            ("1978", 1.05, True),
        ]
        scan_sub = "Smart Term Scan glides across hard words & dates automatically"
        ui_cards = [
            ("library-light.png", None, 1.05, 1.24, 0.50, 0.38, "Any Book or Web Article", "FB2 · EPUB · PDF · TXT · Clean URL import"),
            ("reader-light.png", "reader-night.png", 1.05, 1.18, 0.50, 0.52, "3 Themes & Pause Context", "Light, Paper & Night · Click any word to jump"),
            ("dictionary-light.png", None, 1.08, 1.26, 0.55, 0.45, "Built-in Dictionary", "Press D on pause · Folders · Auto-definitions"),
            ("calibration-light.png", None, 1.05, 1.18, 0.50, 0.52, "Speed Calibration Game", "Finds your ideal reading pace in 20 seconds"),
        ]
        cta_1 = "Download for free"
        cta_2 = "Open Source · No Ads · 100% Offline"

    # 1. Хук (2.2s)
    for i in range(int(2.2 * fps)):
        p = ease_out_cubic(min(1.0, i / (0.5 * fps)))
        im = Image.new("RGB", (W, H), th["bg"])
        d = ImageDraw.Draw(im)
        draw_brand_pill(d, W // 2, int(680 - (1 - p) * 20), 2.0, th, dark=True)
        draw_centered_text(d, W // 2, 850, hook_top, font(FONT_SERIF_BOLD, 68), th["text"])
        draw_centered_text(d, W // 2, 960, hook_bot, font(FONT_SANS_SEMI, 38), th["accent"])
        save_frame(im)

    # 2. Живое RSVP + Умный проход (4.8s)
    for word, dur, is_scan in rsvp_demo:
        n = max(2, int(round(dur * fps)))
        for i in range(n):
            im = Image.new("RGB", (W, H), th["bg"])
            d = ImageDraw.Draw(im)
            draw_brand_pill(d, W // 2, 235, 1.5, th, dark=True)
            sp = (i / max(1, n - 1)) if is_scan else None
            draw_rsvp_stage(im, 0, 700, W, 330, word, 102, "white", scan_progress=sp)
            if is_scan:
                draw_centered_text(d, W // 2, 1135, scan_sub[:38], font(FONT_SANS_SEMI, 34), th["accent"])
                if len(scan_sub) > 38:
                    # Аккуратный перенос по словам
                    parts = scan_sub.split(" ")
                    mid = len(parts) // 2
                    im2 = Image.new("RGB", (W, H), th["bg"])
                    d2 = ImageDraw.Draw(im2)
                    draw_brand_pill(d2, W // 2, 235, 1.5, th, dark=True)
                    draw_rsvp_stage(im2, 0, 700, W, 330, word, 102, "white", scan_progress=sp)
                    draw_centered_text(d2, W // 2, 1125, " ".join(parts[:mid]), font(FONT_SANS_SEMI, 36), th["accent"])
                    draw_centered_text(d2, W // 2, 1180, " ".join(parts[mid:]), font(FONT_SANS_SEMI, 36), th["accent"])
                    im = im2
            save_frame(im)

    # 3. 4 динамичные карточки возможностей с подписями СНИЗУ (~2.6s каждая)
    cw, ch = 960, 720
    cx = (W - cw) // 2
    cy = 430
    for c_idx, (img1_name, img2_name, z0, z1, fx, fy, title, sub) in enumerate(ui_cards):
        im1 = Image.open(os.path.join(media_lang, img1_name)).convert("RGB")
        im2 = Image.open(os.path.join(media_lang, img2_name)).convert("RGB") if img2_name else None
        n_frames = int(2.7 * fps) if im2 else int(2.4 * fps)

        for i in range(n_frames):
            t_norm = i / max(1, n_frames - 1)
            enter_p = ease_out_cubic(min(1.0, i / (0.3 * fps)))
            zoom = z0 + (z1 - z0) * ease_in_out_sine(t_norm)

            im = Image.new("RGB", (W, H), th["bg"])
            d = ImageDraw.Draw(im)
            draw_brand_pill(d, W // 2, 235, 1.45, th, dark=True)

            view = crop_zoom_image(im1, cw, ch, zoom, fx, fy)
            if im2 is not None and t_norm > 0.42:
                bp = ease_in_out_cubic(min(1.0, (t_norm - 0.42) / 0.25))
                view2 = crop_zoom_image(im2, cw, ch, zoom, fx, fy)
                view = Image.blend(view, view2, bp)

            paste_rounded_card(im, view, int(cx + (1 - enter_p) * 80), cy, radius=24, border_color=th["border"])

            # Текст СНИЗУ под окном!
            ty = cy + ch + 75 + int((1 - enter_p) * 18)
            for k in range(len(ui_cards)):
                dx = W // 2 + (k - (len(ui_cards) - 1) / 2.0) * 26
                r = 6 if k == c_idx else 4
                d.ellipse([dx - r, ty - 28 - r, dx + r, ty - 28 + r], fill=th["accent"] if k == c_idx else th["guide"])

            draw_centered_text(d, W // 2, ty + 4, title, font(FONT_SERIF_BOLD, 52), th["text"])
            draw_centered_text(d, W // 2, ty + 84, sub, font(FONT_SANS, 34), th["secondary"])
            save_frame(im)

    # 4. Финал (3.4s)
    for _ in range(int(3.4 * fps)):
        im = Image.new("RGB", (W, H), th["bg"])
        d = ImageDraw.Draw(im)
        draw_brand_pill(d, W // 2, 620, 2.0, th, dark=True)
        draw_centered_text(d, W // 2, 790, cta_1, font(FONT_SERIF_BOLD, 64), th["text"])
        draw_centered_text(d, W // 2, 890, cta_2, font(FONT_SANS_SEMI, 34), th["accent"])
        bx, by, bw, bh = 80, 1020, W - 160, 170
        d.rounded_rectangle([bx, by, bx + bw, by + bh], radius=24, fill=th["elevated"], outline=th["border"], width=3)
        draw_centered_text(d, W // 2, by + 32, "github.com/EvgLans/dotReader", font(FONT_MONO, 34), th["text"])
        draw_centered_text(d, W // 2, by + 96, "winget install EvgLans.dotReader", font(FONT_MONO, 30), th["secondary"])
        save_frame(im)

    total_s = idx / fps
    wav_path = os.path.join(FRAMES_ROOT, f"features_{lang}.wav")
    render_groove_track(wav_path, total_s, bpm=118.0)
    print(f"  Features Short ({lang}) ready: {idx} frames ({total_s:.1f}s) + audio")
    return {"frames": out_dir, "audio": wav_path, "out": os.path.join(MARKETING_DIR, f"dotReader-features-{lang}-1080x1920.mp4"), "w": W, "h": H, "fps": fps}


if __name__ == "__main__":
    # Пропускаем повторный рендер GIF если уже готовы (перерендериваем только видео и аудио)
    if not os.path.exists(os.path.join(MEDIA_ROOT, "en", "demo.gif")):
        render_readme_gif("en")
    if not os.path.exists(os.path.join(MEDIA_ROOT, "ru", "demo.gif")):
        render_readme_gif("ru")
    jobs = [
        render_youtube_promo("en"),
        render_youtube_promo("ru"),
        render_challenge_short("ru"),
        render_challenge_short("en"),
        render_features_short("ru"),
        render_features_short("en"),
    ]
    manifest = os.path.join(FRAMES_ROOT, "encode_jobs.json")
    with open(manifest, "w", encoding="utf-8") as f:
        json.dump(jobs, f, indent=2)
    print("ALL_V2_MEDIA_READY:", manifest)
