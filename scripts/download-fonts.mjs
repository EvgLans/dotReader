/**
 * Скачивает официальные открытые RSVP-шрифты (OFL) с полной поддержкой кириллицы
 * (Literata, IBM Plex Sans, Andika, JetBrains Mono) в public/fonts/ для 100% оффлайн-работы.
 * Запуск: node scripts/download-fonts.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const FONTS_DIR = path.resolve('src', 'assets', 'fonts');
const CSS_OUT = path.resolve('src', 'styles', 'fonts.css');

const FONT_FAMILIES = [
  {
    name: 'Literata',
    query: 'Literata:wght@400;600',
    slug: 'literata',
  },
  {
    name: 'IBM Plex Sans',
    query: 'IBM+Plex+Sans:wght@400;600',
    slug: 'ibm-plex-sans',
  },
  {
    name: 'Andika',
    query: 'Andika:wght@400;700',
    slug: 'andika',
  },
  {
    name: 'JetBrains Mono',
    query: 'JetBrains+Mono:wght@400;600',
    slug: 'jetbrains-mono',
  },
  {
    name: 'Lexend',
    query: 'Lexend:wght@400;600',
    slug: 'lexend',
  },
];

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

await fs.mkdir(FONTS_DIR, { recursive: true });

const cssBlocks = [
  '/* Автоматически сгенерировано scripts/download-fonts.mjs — встроенные оффлайн RSVP-шрифты */',
];

for (const fam of FONT_FAMILIES) {
  const cssUrl = `https://fonts.googleapis.com/css2?family=${fam.query}&display=swap`;
  console.log(`Fetching CSS for ${fam.name}...`);
  const res = await fetch(cssUrl, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${fam.name}`);
  const css = await res.text();

  // Выбираем только блоки cyrillic и latin (остальные подмножества не раздувают бандл)
  const blockRe = /\/\*\s*(cyrillic|latin)\s*\*\/\s*@font-face\s*\{([^}]+)\}/g;
  let match;
  while ((match = blockRe.exec(css)) !== null) {
    const subset = match[1];
    const body = match[2];
    const weightMatch = body.match(/font-weight:\s*(\d+)/);
    const urlMatch = body.match(/url\((https:\/\/[^)]+\.woff2)\)/);
    const rangeMatch = body.match(/unicode-range:\s*([^;]+);/);
    if (!weightMatch || !urlMatch) continue;

    const weight = weightMatch[1];
    const fileName = `${fam.slug}-${weight}-${subset}.woff2`;
    const targetPath = path.join(FONTS_DIR, fileName);

    const fontRes = await fetch(urlMatch[1], { headers: { 'User-Agent': UA } });
    if (!fontRes.ok) throw new Error(`Failed downloading ${fileName}`);
    const buf = Buffer.from(await fontRes.arrayBuffer());
    await fs.writeFile(targetPath, buf);
    console.log(`  saved ${fileName} (${Math.round(buf.length / 1024)} KB)`);

    cssBlocks.push(`@font-face {
  font-family: '${fam.name}';
  font-style: normal;
  font-weight: ${weight === '700' && fam.slug === 'andika' ? '600 700' : weight};
  font-display: swap;
  src: url('../assets/fonts/${fileName}') format('woff2');${rangeMatch ? `\n  unicode-range: ${rangeMatch[1]};` : ''}
}`);
  }
}

await fs.writeFile(CSS_OUT, cssBlocks.join('\n\n') + '\n', 'utf8');
console.log('Done! Local @font-face rules written to src/styles/fonts.css');
