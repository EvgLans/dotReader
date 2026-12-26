<p align="center">
  <img src="build/icon.png" width="96" height="96" alt="dotReader icon" />
</p>

<h1 align="center">dotReader</h1>

<p align="center">
  <strong>Minimalist RSVP speed reader for Windows with a red focal dot, smart term scanning, and personal dictionary.</strong>
</p>

<p align="center">
  <a href="https://github.com/EvgLans/dotReader/releases/latest">
    <img src="https://img.shields.io/github/v/release/EvgLans/dotReader?style=flat-square&color=9E1F28" alt="Latest Release" />
  </a>
  <img src="https://img.shields.io/badge/platform-Windows%2010%2F11-1B1A17?style=flat-square" alt="Windows 10/11" />
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/license-MIT-2B7A4B?style=flat-square" alt="MIT License" />
  </a>
  <img src="https://img.shields.io/badge/offline-100%25%20local-5C5950?style=flat-square" alt="100% Offline" />
</p>

<p align="center">
  <strong>English</strong> · <a href="README.ru.md">Русский</a>
</p>

<p align="center">
  <img src="docs/media/en/demo.gif" width="820" alt="dotReader RSVP reading and Smart Term Scan demo" />
</p>

---

## Why dotReader?

Traditional reading forces the eyes to spend up to 80% of reading time making tiny horizontal jumps across lines. **dotReader** eliminates eye movement by presenting text one word at a time, locked precisely to the **Optimal Recognition Point (ORP)** — a single crimson focal dot slightly left of center.

Unlike rigid metronome RSVP demos that quickly cause fatigue on real books, **dotReader** adapts to the natural rhythm of text and smoothly guides the gaze across difficult terminology, years, quotes, and proper names.

**Free, open source (MIT), 100% offline. No account, no registration, no ads, and no telemetry.**

---

## How It Works

1. **Drop any text or book** — drag & drop `FB2`, `FB2.ZIP`, `EPUB`, `PDF`, `TXT`/`MD`, paste text from the clipboard, or paste a web article URL (automatically cleaned via Mozilla Readability).
2. **Focus on the red dot** — press `Space` to start reading. The anchor letter stays mathematically locked to the reticle axis with zero horizontal jitter across any typeface.
3. **Never lose the thread** — press `←` to rewind with a short focus pause and smooth ramp-up, pause to see the full surrounding paragraph with clickable words, or press `D` to save an unfamiliar word into the built-in dictionary.

---

## Key Features

### Smart Rhythm & Red-Dot Term Scan
- **Adaptive Smart Pacing:** Automatic micro-pauses at commas, periods, paragraph breaks, and long words (can be switched to a strict metronome at any time).
- **3-Phase Smart Term Scan:** On complex terminology (*phenomenology*, *neuroplasticity*), years (*1978*), short quoted phrases (*«Smart Pacing»*), acronyms (*RSVP*, *API*), and paired first+last names, the red focal dot smoothly glides left-to-right across the word and returns focus to the center before resuming.
- **Advanced Scan Tuning:** Collapsible settings to customize scan sweep speed, minimum complex word length, complexity level, and individual toggles for years, quotes, names, and acronyms.

### Built for Full Books & Articles
- **Multi-format support:** `FB2` / `FB2.ZIP` (including `windows-1251` and cover art), `EPUB`, `PDF` (with hyphen de-splitting), `TXT`/`MD`, clipboard auto-detection, and clean article extraction from web URLs.
- **Automatic Table of Contents Skip:** Opens books straight at the main text, skipping title pages and contents lists.
- **Library & Navigation:** Shelf with progress bars, reading time estimates, chapters drawer, bookmarks (`B`), and full paragraph context on pause.

### Personal Dictionary
- **One-key saving:** Press `D` while paused to save the current word together with its source book and full sentence context.
- **Folders & Instant Definitions:** Organize words into custom categories, fetch definitions automatically (Wikipedia / Wiktionary / Dictionary API), open Google search in one click, or export to Markdown.

### Speed Calibration Mini-Game & Onboarding
- **Built-in Speed Test:** Located right on the shelf — smoothly accelerates from 180 to 930 WPM to measure the comprehension ceiling and automatically apply a comfortable book-reading pace (~75% of peak).
- **4-Step First-Run Setup:** Live preview for theme, reticle style, RSVP font/size, and a real-time comparison of Slowdown vs. Scan mode.

### Eye-Friendly Design & Typography
- **3 Carefully Tuned Themes:** Warm archival **Paper**, deep graphite **Night**, and crisp **Light**.
- **5 RSVP-Optimized Fonts:** **Literata** (book serif), **IBM Plex Sans** (clean speed), **Andika** (maximum letter distinction), **JetBrains Mono** (steady width), and **Lexend** (engineered to eliminate visual crowding for English).
- **Full Localization & Auto-Updates:** Instant switch between **English** and **Russian**, layout-independent keyboard shortcuts, and automatic updates via GitHub Releases.

---

## Screenshots

<table>
  <tr>
    <td width="50%">
      <img src="docs/media/en/reader-paper.png" alt="Paper theme reader with paragraph context" />
      <p align="center"><em>Paper theme · Pause context & one-click dictionary saving</em></p>
    </td>
    <td width="50%">
      <img src="docs/media/en/reader-night.png" alt="Night theme reader" />
      <p align="center"><em>Night theme · Calm evening reading</em></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/media/en/library.png" alt="Library shelf and calibration mini-game" />
      <p align="center"><em>Library shelf · Books, URLs & Speed Calibration Game</em></p>
    </td>
    <td width="50%">
      <img src="docs/media/en/dictionary.png" alt="Personal dictionary with folders" />
      <p align="center"><em>Personal dictionary · Categories, context & auto-definitions</em></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/media/en/settings.png" alt="Minimalist settings sheet" />
      <p align="center"><em>Live settings sheet · Instant preview on the stage</em></p>
    </td>
    <td width="50%">
      <img src="docs/media/en/onboarding.png" alt="4-step setup wizard" />
      <p align="center"><em>4-step onboarding · Interactive first-run setup</em></p>
    </td>
  </tr>
</table>

---

## Installation (Windows 10 / 11)

### Option 1 — Winget
```powershell
winget install -e --id EvgLans.dotReader
```

### Option 2 — Installer from GitHub Releases
1. Download the latest `dotReader-Setup-*.exe` from [**GitHub Releases**](https://github.com/EvgLans/dotReader/releases/latest).
2. Run the installer. Future updates are downloaded automatically in the background.

---

## Keyboard Shortcuts

All shortcuts use physical key codes and work seamlessly on any keyboard layout.

| Shortcut | Action |
|---|---|
| `Space` | Play / Pause |
| `←` / `→` | Rewind / Forward by step (with focus pause) |
| `Shift + ←` / `→` | Previous / Next sentence |
| `Home` / `End` | Jump to start / end of document |
| `↑` / `↓` | Adjust speed ±25 WPM on the fly |
| `D` | Save current word to personal dictionary |
| `B` | Toggle bookmark |
| `T` | Open chapters & bookmarks drawer |
| `F` or `F11` | Fullscreen Zen mode |
| `Esc` | Close drawer / Exit fullscreen / Return to shelf |

---

## Building from Source

Requires Node.js 20+.

```powershell
git clone https://github.com/EvgLans/dotReader.git
cd dotReader
npm install
npm run download:fonts   # optional: bundle offline .woff2 RSVP fonts
npm run dev              # start in development mode
npm run build:win        # build Windows NSIS installer into release/
```

---

## License

Licensed under the [MIT License](LICENSE).
