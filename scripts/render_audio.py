"""
Кристально чистый синтезатор royalty-free музыки для dotReader (0% шума, 0% искажений).
Тёплое felt-piano / электропиано, мягкий бас, чистый деревянный клик (woodblock) и
гармоничная тональность Am -> Fmaj7 -> C -> G -> Cmaj9 без единой фальшивой ноты.
"""
import math
import wave
import numpy as np

SR = 44100


def midi_to_hz(m):
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def smooth_lowpass(sig, passes=2):
    """Мягкий симметричный сглаживающий фильтр — убирает любую цифровую резкость."""
    kernel = np.array([0.2, 0.6, 0.2], dtype=np.float64)
    out = sig
    for _ in range(passes):
        out = np.convolve(out, kernel, mode="same")
    return out


def write_stereo_wav(path, left, right):
    # Чистая линейная нормализация без клиппинга и без tanh-искажений (-2 dBFS)
    left = smooth_lowpass(left, passes=1)
    right = smooth_lowpass(right, passes=1)
    peak = max(float(np.max(np.abs(left))), float(np.max(np.abs(right))), 1e-6)
    gain = 0.78 / peak
    left = left * gain
    right = right * gain

    interleaved = np.empty((left.size * 2,), dtype=np.int16)
    interleaved[0::2] = np.clip(left * 32767.0, -32767, 32767).astype(np.int16)
    interleaved[1::2] = np.clip(right * 32767.0, -32767, 32767).astype(np.int16)

    with wave.open(path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(interleaved.tobytes())


def add_gentle_space(left, right):
    """Очень мягкий, чистый стерео-отклик без металлического звона."""
    out_l = left.copy()
    out_r = right.copy()
    # Мягкий сглаженный кросс-отклик для объёма
    wet_l = smooth_lowpass(left, passes=3)
    wet_r = smooth_lowpass(right, passes=3)
    for delay_s, amp in [(0.043, 0.14), (0.097, 0.08), (0.163, 0.04)]:
        shift = int(delay_s * SR)
        if shift < left.size:
            out_l[shift:] += wet_r[:-shift] * amp
            out_r[shift:] += wet_l[:-shift] * amp
    return out_l, out_r


def synth_felt_piano(freq, dur_s, vel=0.30):
    """Тёплое, мягкое felt-piano с естественным затуханием (без резких обертонов)."""
    n = max(1, int(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    attack = np.minimum(1.0, t / 0.016)
    # Гладкий хвост без щелчка в конце
    rel_n = min(n, int(0.06 * SR))
    release = np.ones(n, dtype=np.float64)
    if rel_n > 0:
        release[-rel_n:] = np.linspace(1.0, 0.0, rel_n)

    decay = np.exp(-t * 1.9)
    sig = (
        0.82 * np.sin(2.0 * math.pi * freq * t)
        + 0.14 * np.sin(2.0 * math.pi * freq * 2.0 * t) * np.exp(-t * 4.5)
        + 0.04 * np.sin(2.0 * math.pi * freq * 3.0 * t) * np.exp(-t * 11.0)
    )
    return sig * attack * decay * release * vel


def synth_warm_pad(freq, dur_s, vel=0.14):
    """Воздушный бархатный пэд (чистый синус + лёгкий детюн)."""
    n = max(1, int(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    att = np.minimum(1.0, t / 0.25)
    rel = np.minimum(1.0, (dur_s - t) / 0.35)
    env = np.maximum(0.0, np.minimum(att, rel))
    sig = (
        0.55 * np.sin(2.0 * math.pi * freq * t)
        + 0.45 * np.sin(2.0 * math.pi * (freq * 1.0025) * t + 0.4)
    )
    return sig * env * vel


def synth_pluck(freq, dur_s=0.28, vel=0.20):
    """Чистый мелодичный маримба/калимба-плак."""
    n = max(1, int(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    att = np.minimum(1.0, t / 0.006)
    dec = np.exp(-t * 8.5)
    sig = (
        0.88 * np.sin(2.0 * math.pi * freq * t)
        + 0.12 * np.sin(2.0 * math.pi * freq * 2.0 * t) * np.exp(-t * 18.0)
    )
    return sig * att * dec * vel


def synth_sub_bass(freq, dur_s, vel=0.28):
    """Чистый глубокий тёплый бас."""
    n = max(1, int(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    att = np.minimum(1.0, t / 0.020)
    rel = np.minimum(1.0, (dur_s - t) / 0.08)
    env = np.maximum(0.0, np.minimum(att, rel)) * np.exp(-t * 1.2)
    sig = 0.85 * np.sin(2.0 * math.pi * freq * t) + 0.15 * np.sin(2.0 * math.pi * freq * 2.0 * t)
    return sig * env * vel


def synth_clean_kick(vel=0.34):
    """Мягкий глубокий кик без щелчка и без шума."""
    n = int(0.16 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    f = 48.0 + 70.0 * np.exp(-t * 38.0)
    phase = 2.0 * math.pi * np.cumsum(f) / SR
    env = np.minimum(1.0, t / 0.005) * np.exp(-t * 18.0)
    return np.sin(phase) * env * vel


def synth_wood_click(vel=0.12, pitch=760.0):
    """Чистый мягкий деревянный клик (woodblock) — 0% шума, приятный ритм!"""
    n = int(0.045 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    f = pitch * (0.72 + 0.28 * np.exp(-t * 75.0))
    phase = 2.0 * math.pi * np.cumsum(f) / SR
    env = np.minimum(1.0, t / 0.002) * np.exp(-t * 80.0)
    return np.sin(phase) * env * vel


def mix_at(buf_l, buf_r, sig, start_s, pan=0.0):
    i0 = int(start_s * SR)
    if i0 < 0 or i0 >= buf_l.size:
        return
    end = min(buf_l.size, i0 + sig.size)
    chunk = sig[: end - i0]
    gl = math.sqrt(0.5 * (1.0 - pan))
    gr = math.sqrt(0.5 * (1.0 + pan))
    buf_l[i0:end] += chunk * gl
    buf_r[i0:end] += chunk * gr


def render_groove_track(out_wav, duration_s, bpm=110.0):
    """
    Чистый, современный, очень приятный продуктовый трек в Ля миноре / До мажоре:
    Am9 -> Fmaj7 -> Cmaj7 -> G6 (спокойный, вдохновляющий, без шипения).
    """
    total_n = int((duration_s + 0.3) * SR)
    buf_l = np.zeros(total_n, dtype=np.float64)
    buf_r = np.zeros(total_n, dtype=np.float64)

    bars = [
        # (bass, chord, melody 8th notes)
        (45, [57, 60, 64, 71], [72, None, 76, 74, 72, None, 69, 71]),  # Am9
        (41, [53, 57, 60, 64], [69, None, 72, 71, 69, None, 64, 67]),  # Fmaj7
        (48, [60, 64, 67, 71], [76, None, 74, 72, 71, None, 67, 72]),  # Cmaj7
        (43, [55, 59, 62, 64], [74, None, 71, 69, 67, None, 71, 74]),  # G6
    ]

    beat_s = 60.0 / bpm
    bar_s = beat_s * 4.0
    kick = synth_clean_kick(0.32)
    wood_hi = synth_wood_click(0.09, pitch=840.0)
    wood_lo = synth_wood_click(0.06, pitch=560.0)

    t_bar = 0.0
    bar_idx = 0
    while t_bar < duration_s:
        bass_m, chord, melody = bars[bar_idx % len(bars)]

        # Воздушный тёплый пэд + мягкий аккорд felt-piano
        for ci, m in enumerate(chord):
            mix_at(buf_l, buf_r, synth_felt_piano(midi_to_hz(m), bar_s * 1.05, vel=0.15), t_bar + ci * 0.018, pan=-0.22 + ci * 0.14)
            if ci in (0, 2):
                mix_at(buf_l, buf_r, synth_warm_pad(midi_to_hz(m), bar_s * 1.02, vel=0.07), t_bar, pan=0.18 if ci == 0 else -0.18)

        # Тёплый бас
        mix_at(buf_l, buf_r, synth_sub_bass(midi_to_hz(bass_m), beat_s * 2.2, vel=0.28), t_bar, 0.0)
        if t_bar + beat_s * 2.5 < duration_s - 0.6:
            mix_at(buf_l, buf_r, synth_sub_bass(midi_to_hz(bass_m), beat_s * 1.4, vel=0.20), t_bar + beat_s * 2.5, 0.0)

        # Мелодичный калимба-мотив
        for step, note_m in enumerate(melody):
            if note_m is None:
                continue
            st = t_bar + step * (beat_s * 0.5)
            if st < duration_s - 0.5:
                mix_at(buf_l, buf_r, synth_pluck(midi_to_hz(note_m), 0.34, vel=0.15), st, pan=-0.28 if step % 2 == 0 else 0.28)

        # Деликатный чистый пульс (без шума!)
        for b in range(4):
            bt = t_bar + b * beat_s
            if bt >= duration_s - 0.8:
                break
            if b in (0, 2):
                mix_at(buf_l, buf_r, kick, bt, 0.0)
            if b in (1, 3):
                mix_at(buf_l, buf_r, wood_hi, bt, 0.12)
            if bt + beat_s * 0.5 < duration_s - 0.8:
                mix_at(buf_l, buf_r, wood_lo, bt + beat_s * 0.5, -0.14)

        t_bar += bar_s
        bar_idx += 1

    buf_l, buf_r = add_gentle_space(buf_l, buf_r)

    fade_in = int(0.30 * SR)
    fade_out = int(1.2 * SR)
    buf_l[:fade_in] *= np.linspace(0, 1, fade_in)
    buf_r[:fade_in] *= np.linspace(0, 1, fade_in)
    buf_l[-fade_out:] *= np.linspace(1, 0, fade_out)
    buf_r[-fade_out:] *= np.linspace(1, 0, fade_out)

    write_stereo_wav(out_wav, buf_l[: int(duration_s * SR)], buf_r[: int(duration_s * SR)])


def render_challenge_track(out_wav, total_s, countdown_times, tier_segments, scan_window, outro_start):
    """
    Чистая, гармоничная, реально качающая музыка для шортса-челленджа!
    Вся композиция строго в одной тональности Ля минор / До мажор (Am -> F -> C -> G -> Am -> Cmaj9),
    ритм и мелодия плавно ускоряются вместе с уровнями WPM (250 -> 750) — 0% шума и фальши!
    """
    total_n = int((total_s + 0.3) * SR)
    buf_l = np.zeros(total_n, dtype=np.float64)
    buf_r = np.zeros(total_n, dtype=np.float64)

    kick = synth_clean_kick(0.36)
    wood_hi = synth_wood_click(0.11, pitch=880.0)
    wood_lo = synth_wood_click(0.075, pitch=590.0)

    # 1. Отсчёт «На старт! / Внимание! / Марш!» — чистое восходящее трезвучие A4 -> C5 -> E5
    cue_notes = [69, 72, 76]
    for idx, ct in enumerate(countdown_times[:3]):
        mix_at(buf_l, buf_r, synth_felt_piano(midi_to_hz(cue_notes[idx]), 0.65, vel=0.34), ct, 0.0)
        mix_at(buf_l, buf_r, synth_sub_bass(midi_to_hz(45), 0.45, vel=0.24), ct, 0.0)
        mix_at(buf_l, buf_r, kick, ct, 0.0)
        if idx == 2:
            # На «Марш!» открываем полный чистый Am аккорд
            for m in (57, 60, 64, 72):
                mix_at(buf_l, buf_r, synth_felt_piano(midi_to_hz(m), 0.9, vel=0.16), ct, pan=0.15)

    # 2. Пять уровней ускорения строго в одной тональности (гармоничная прогрессия!)
    tier_music = [
        # (bpm, bass, chord, arp_melody)
        (102.0, 45, [57, 60, 64, 69], [69, 72, 76, 72]),  # 250 WPM: Am (спокойный старт)
        (118.0, 41, [53, 57, 60, 64], [69, 72, 76, 74]),  # 325 WPM: Fmaj7 (тёплое раскрытие)
        (134.0, 48, [60, 64, 67, 72], [72, 76, 79, 76]),  # 425 WPM: C (подъём энергии)
        (152.0, 43, [55, 59, 62, 67], [71, 74, 79, 76]),  # 550 WPM: G (драйв и напряжение)
        (172.0, 45, [57, 60, 64, 72], [76, 79, 81, 79]),  # 750 WPM: Am7 high (максимальный темп!)
    ]

    for t_idx, (seg_start, seg_end) in enumerate(tier_segments):
        bpm, bass_m, chord, arp = tier_music[min(t_idx, len(tier_music) - 1)]
        beat_s = 60.0 / bpm
        seg_dur = max(0.5, seg_end - seg_start)

        # Тёплый гармонический пэд держит тональность всего уровня
        for ci, m in enumerate(chord[:3]):
            mix_at(
                buf_l,
                buf_r,
                synth_warm_pad(midi_to_hz(m), seg_dur + 0.25, vel=0.085),
                seg_start,
                pan=-0.25 + ci * 0.25,
            )

        # Чистый вход аккордом felt-piano
        for ci, m in enumerate(chord):
            mix_at(
                buf_l,
                buf_r,
                synth_felt_piano(midi_to_hz(m), min(1.8, seg_dur), vel=0.14),
                seg_start + ci * 0.012,
                pan=-0.2 + ci * 0.13,
            )

        cur = seg_start
        step = 0
        while cur < seg_end - 0.04:
            in_scan = scan_window is not None and (scan_window[0] <= cur <= scan_window[1])
            if not in_scan:
                # Кик на сильные доли + мягкий бас
                if step % 2 == 0:
                    mix_at(buf_l, buf_r, kick, cur, 0.0)
                    mix_at(buf_l, buf_r, synth_sub_bass(midi_to_hz(bass_m), beat_s * 1.1, vel=0.26), cur, 0.0)
                else:
                    mix_at(buf_l, buf_r, wood_hi, cur, 0.14)

                # Мелодичный чистый плак ведёт темп
                m_note = arp[step % len(arp)]
                mix_at(buf_l, buf_r, synth_pluck(midi_to_hz(m_note), 0.24, vel=0.17), cur, pan=-0.26 if step % 2 == 0 else 0.26)

                # Восьмая доля добавляет лёгкий грув, а на 550-750 WPM — плотный драйв
                half = cur + beat_s * 0.5
                if half < seg_end - 0.04:
                    mix_at(buf_l, buf_r, wood_lo, half, -0.14)
                    if t_idx >= 1:
                        m_note2 = arp[(step + 1) % len(arp)]
                        mix_at(buf_l, buf_r, synth_pluck(midi_to_hz(m_note2), 0.18, vel=0.10 + t_idx * 0.01), half, pan=0.22 if step % 2 == 0 else -0.22)

            cur += beat_s
            step += 1

    # 3. Нежный воздушный аккорд на момент «Прохода» по сложному слову (Fmaj7 -> G6)
    if scan_window is not None:
        s0, s1 = scan_window
        for ci, m in enumerate([60, 64, 67, 71]):
            mix_at(
                buf_l,
                buf_r,
                synth_felt_piano(midi_to_hz(m), (s1 - s0) * 1.05, vel=0.15),
                s0 + ci * 0.11,
                pan=-0.25 + ci * 0.16,
            )

    # 4. Светлое, позитивное финальное разрешение в До мажор (Cmaj9) на вопросе «Какую скорость ты выдержал?»
    outro_dur = max(2.4, total_s - outro_start)
    mix_at(buf_l, buf_r, synth_sub_bass(midi_to_hz(48), outro_dur * 0.9, vel=0.28), outro_start, 0.0)
    for ci, m in enumerate([60, 64, 67, 71, 74, 76]):
        mix_at(
            buf_l,
            buf_r,
            synth_felt_piano(midi_to_hz(m), outro_dur * 0.95, vel=0.17),
            outro_start + ci * 0.055,
            pan=-0.30 + ci * 0.12,
        )

    buf_l, buf_r = add_gentle_space(buf_l, buf_r)
    fade_out = int(1.0 * SR)
    buf_l[-fade_out:] *= np.linspace(1, 0, fade_out)
    buf_r[-fade_out:] *= np.linspace(1, 0, fade_out)

    write_stereo_wav(out_wav, buf_l[: int(total_s * SR)], buf_r[: int(total_s * SR)])
