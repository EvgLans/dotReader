import JSZip from 'jszip';
import iconv from 'iconv-lite';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { computeOrp } from '../src/core/orp';
import {
  estimateRemainingMinutes,
  findForwardSentenceTarget,
  findRewindTarget,
  getRampFactor,
  getTermScanTiming,
  getTokenDurationMs,
  shouldScanTerm,
} from '../src/core/pacing';
import { tokenizeDocument } from '../src/core/tokenizer';
import { parseEpubBuffer } from '../electron/parsers/epubParser';
import { parseFb2Buffer } from '../electron/parsers/fb2Parser';
import { detectMainContentStart } from '../electron/parsers/frontMatter';
import { parseTxtBuffer } from '../electron/parsers/txtParser';
import { extractArticleFromHtml } from '../electron/parsers/urlParser';
import { LibraryStore } from '../electron/storage/libraryStore';

describe('ORP calculation', () => {
  it('matches classic left-biased ORP indices across Russian word lengths', () => {
    expect(computeOrp('И')).toMatchObject({ before: '', orp: 'И', after: '', orpIndex: 0 });
    expect(computeOrp('было')).toMatchObject({ before: 'б', orp: 'ы', after: 'ло', orpIndex: 1 });
    expect(computeOrp('учебник')).toMatchObject({ before: 'уч', orp: 'е', after: 'бник', orpIndex: 2 });
    expect(computeOrp('превращается')).toMatchObject({
      before: 'пре',
      orp: 'в',
      after: 'ращается',
      orpIndex: 3,
    });
  });

  it('ignores leading/trailing quotes and punctuation when choosing the ORP letter', () => {
    const res = computeOrp('«привет,»');
    // "привет" = 6 букв -> offset 2 -> буква "и"
    expect(res.orp).toBe('и');
    expect(res.before).toBe('«пр');
    expect(res.after).toBe('вет,»');
  });

  it('avoids highlighting internal hyphen', () => {
    const res = computeOrp('из-за');
    expect(res.orp).not.toBe('-');
  });
});

describe('Tokenizer & Smart Pacing', () => {
  const sampleParagraphs = [
    'Первое предложение, с запятой. Второе длинное предложение достопримечательность!',
    'Новый абзац начинается здесь.',
  ];

  it('tracks sentences, paragraphs and chapters accurately', () => {
    const { tokens, paragraphRanges } = tokenizeDocument(sampleParagraphs, [
      { title: 'Начало', startParagraphIndex: 0, startWordIndex: 0 },
      { title: 'Часть 2', startParagraphIndex: 1, startWordIndex: 0 },
    ]);

    expect(tokens.length).toBe(12);
    expect(paragraphRanges[0]).toEqual({ start: 0, end: 8 });
    expect(paragraphRanges[1]).toEqual({ start: 8, end: 12 });

    // Второе предложение начинается с индекса 4 ("Второе")
    expect(tokens[4].text).toBe('Второе');
    expect(tokens[4].sentenceStartIndex).toBe(4);
    expect(tokens[7].isSentenceEnd).toBe(true);
    expect(tokens[7].isParagraphEnd).toBe(true);
    expect(tokens[8].chapterIndex).toBe(1);
  });

  it('slows down on punctuation and long words when smartPacing is enabled', () => {
    const { tokens } = tokenizeDocument(sampleParagraphs, []);
    const plain = getTokenDurationMs(tokens[0], 300, true); // "Первое"
    const comma = getTokenDurationMs(tokens[1], 300, true); // "предложение,"
    const period = getTokenDurationMs(tokens[3], 300, true); // "запятой."
    const paraEnd = getTokenDurationMs(tokens[7], 300, true); // "достопримечательность!"

    expect(comma).toBeGreaterThan(plain);
    expect(period).toBeGreaterThan(comma);
    expect(paraEnd).toBeGreaterThan(period);

    // При отключённом умном ритме и терминах — ровный метроном
    expect(getTokenDurationMs(tokens[0], 300, false, 1, 'off')).toBe(200);
    expect(getTokenDurationMs(tokens[7], 300, false, 1, 'off')).toBe(200);
  });

  it('detects philosophical, psychological, IT terms, acronyms and foreign words and slows down', () => {
    const paragraphs = [
      'Обычный человек утром пьет кофе и читает минималистичную статью на телефоне.',
      'В феноменологии понятие Dasein описывает экзистенциальную амбивалентность и сублимацию в рамках КПТ и нейропластичности.',
      'Повторное упоминание слова амбивалентность даёт чуть более мягкую задержку, чем первое.',
    ];
    const { tokens } = tokenizeDocument(paragraphs, []);
    const byWord = (w: string) => tokens.find((t) => t.text.startsWith(w))!;

    // Обычные слова не помечаются как сложные термины
    expect(byWord('Обычный').complexity).toBe(0);
    expect(byWord('телефоне').complexity).toBe(0);

    // Длинные (14+ букв) слова тоже считаются сложными и получают «Проход»
    expect(byWord('минималистичную').complexity).toBe(2);
    expect(shouldScanTerm(byWord('минималистичную'), 'scan')).toBe(true);

    // Философские / психологические / медицинские термины, латиница и аббревиатуры ловятся
    expect(byWord('феноменологии').complexity).toBe(2);
    expect(byWord('экзистенциальную').complexity).toBe(2);
    expect(byWord('амбивалентность').complexity).toBe(2);
    expect(byWord('нейропластичности').complexity).toBe(2);
    expect(byWord('Dasein').complexity).toBeGreaterThanOrEqual(1);
    expect(byWord('КПТ').complexity).toBe(2);
    expect(byWord('КПТ').isAcronym).toBe(true);
    expect(shouldScanTerm(byWord('КПТ'), 'scan')).toBe(true);

    // Время показа термина заметно выше обычного слова, и при первом появлении больше, чем при повторном
    const normalMs = getTokenDurationMs(byWord('Обычный'), 250, true, 1, 'slow', 2.0);
    const allAmbiv = tokens.filter((t) => t.text.startsWith('амбивалентность'));
    expect(allAmbiv.length).toBe(2);
    const firstTermMs = getTokenDurationMs(allAmbiv[0], 250, true, 1, 'slow', 2.0);
    const secondTermMs = getTokenDurationMs(allAmbiv[1], 250, true, 1, 'slow', 2.0);
    const strongerScaleMs = getTokenDurationMs(allAmbiv[0], 250, true, 1, 'slow', 2.4);

    expect(firstTermMs).toBeGreaterThan(normalMs * 1.6);
    expect(firstTermMs).toBeGreaterThan(secondTermMs);
    expect(secondTermMs).toBeGreaterThan(normalMs * 1.3);
    expect(strongerScaleMs).toBeGreaterThan(firstTermMs);

    // Режим «Проход» (scan): включается на сложных терминах, не включается на обычных словах
    expect(shouldScanTerm(byWord('Обычный'), 'scan')).toBe(false);
    expect(shouldScanTerm(byWord('феноменологии'), 'scan')).toBe(true);
    expect(shouldScanTerm(byWord('феноменологии'), 'slow')).toBe(false);

    const scanNormal = getTermScanTiming(byWord('феноменологии'), 250, 2.0, 1.0);
    const scanSlower = getTermScanTiming(byWord('феноменологии'), 250, 2.4, 1.0);
    const scanLongerSweep = getTermScanTiming(byWord('феноменологии'), 250, 2.0, 1.5);
    expect(scanNormal.prePauseMs).toBeGreaterThanOrEqual(150);
    expect(scanNormal.settleMs).toBeGreaterThanOrEqual(240);
    expect(scanNormal.totalMs).toBe(
      scanNormal.prePauseMs +
        scanNormal.toStartMs +
        scanNormal.sweepMs +
        scanNormal.returnMs +
        scanNormal.settleMs,
    );
    expect(scanSlower.sweepMs).toBeGreaterThan(scanNormal.sweepMs);
    expect(scanLongerSweep.sweepMs).toBeGreaterThan(scanNormal.sweepMs);
  });

  it('groups names, quoted phrases and flags years for scan mode, respecting custom complexity threshold', () => {
    const paragraphs = [
      'В 1978 году Зигмунд Фрейд и Ф. М. Достоевский обсуждали «Умный ритм» и "инсайт", а также слово из двенадцати букв — рассуждение.',
    ];
    const { tokens } = tokenizeDocument(paragraphs, [], {
      complexWordMinLength: 11,
      complexWordLevel: 2,
      groupQuotes: true,
      groupNames: true,
    });

    const yearTok = tokens.find((t) => t.text === '1978');
    expect(yearTok?.isYear).toBe(true);
    expect(shouldScanTerm(yearTok!, 'scan')).toBe(true);

    const nameTok = tokens.find((t) => t.text === 'Зигмунд Фрейд');
    expect(nameTok?.isProperName).toBe(true);
    expect(shouldScanTerm(nameTok!, 'scan')).toBe(true);

    const initTok = tokens.find((t) => t.text === 'Ф. М. Достоевский');
    expect(initTok?.isProperName).toBe(true);
    expect(shouldScanTerm(initTok!, 'scan')).toBe(true);

    const phraseTok = tokens.find((t) => t.text === '«Умный ритм»');
    expect(phraseTok?.isQuoted).toBe(true);
    expect(shouldScanTerm(phraseTok!, 'scan')).toBe(true);

    const singleQuoteTok = tokens.find((t) => t.text.startsWith('"инсайт"'));
    expect(singleQuoteTok?.isQuoted).toBe(true);
    expect(shouldScanTerm(singleQuoteTok!, 'scan')).toBe(true);

    // С порогом 11 букв и уровнем 2 слово "рассуждение." (11 букв) становится complexity=2
    const longTok = tokens.find((t) => t.text.startsWith('рассуждение'));
    expect(longTok?.complexity).toBe(2);

    // А если уровень 1 — остаётся умеренным (1)
    const { tokens: level1Tokens } = tokenizeDocument(['Обычное рассуждение.'], [], {
      complexWordMinLength: 11,
      complexWordLevel: 1,
      groupQuotes: true,
      groupNames: true,
    });
    expect(level1Tokens[1].complexity).toBe(1);
  });

  it('skips book front-matter and table of contents automatically', () => {
    const paragraphs = [
      'Содержание',
      'Глава 1. Начало 5',
      'Глава 2. Путь 18',
      'Глава 3. Финал 40',
      'Настоящий текст книги начинается с этого длинного абзаца, который рассказывает о событиях первой главы.',
      'Второй абзац основного повествования.',
      'Третий абзац.',
      'Четвёртый абзац.',
      'Пятый абзац.',
    ];
    const startIdx = detectMainContentStart(paragraphs, []);
    expect(startIdx).toBe(4);
  });

  it('rewinds by words and sentences cleanly', () => {
    const { tokens } = tokenizeDocument(sampleParagraphs, []);
    expect(findRewindTarget(tokens, 6, 'words', 5)).toBe(1);
    // С индекса 6 ("предложение") внутри второго предложения -> к началу второго (4)
    expect(findRewindTarget(tokens, 6, 'sentence', 5)).toBe(4);
    // С начала второго предложения (4) -> к началу первого (0)
    expect(findRewindTarget(tokens, 4, 'sentence', 5)).toBe(0);
    // Вперёд по предложению с индекса 1 -> к индексу 4
    expect(findForwardSentenceTarget(tokens, 1)).toBe(4);

    expect(getRampFactor(0, true)).toBeLessThan(1);
    expect(getRampFactor(10, true)).toBe(1);
    expect(estimateRemainingMinutes(300, 300, false)).toBeCloseTo(1, 2);
  });
});

describe('Parsers (TXT, FB2, EPUB, URL)', () => {
  it('decodes windows-1251 TXT buffers with chapter detection', () => {
    const text = 'Глава 1\r\n\r\nПривет, мир! Это тест кодировки.\r\n\r\nВторой абзац текста.';
    const buf = iconv.encode(text, 'win1251');
    const doc = parseTxtBuffer(buf, 'C:\\books\\sample.txt');

    expect(doc.title).toBe('sample');
    expect(doc.chapters.length).toBe(1);
    expect(doc.chapters[0].title).toBe('Глава 1');
    expect(doc.paragraphs).toContain('Привет, мир! Это тест кодировки.');
  });

  it('parses FB2 in windows-1251 and inside .fb2.zip', async () => {
    const fb2Xml = `<?xml version="1.0" encoding="windows-1251"?>
<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0">
  <description>
    <title-info>
      <author><first-name>Лев</first-name><last-name>Толстой</last-name></author>
      <book-title>Тестовая книга</book-title>
    </title-info>
  </description>
  <body>
    <section>
      <title><p>Глава первая</p></title>
      <p>Первый абзац книги на русском языке.</p>
      <p>Второй абзац со <strong>выделением</strong> текста.</p>
    </section>
  </body>
</FictionBook>`;
    const encoded = iconv.encode(fb2Xml, 'windows-1251');
    const direct = await parseFb2Buffer(encoded, 'test.fb2');
    expect(direct.title).toBe('Тестовая книга');
    expect(direct.author).toBe('Лев Толстой');
    expect(direct.chapters[0]?.title).toBe('Глава первая');
    expect(direct.paragraphs.some((p) => p.includes('выделением'))).toBe(true);

    const zip = new JSZip();
    zip.file('book.fb2', encoded);
    const zipBuf = await zip.generateAsync({ type: 'nodebuffer' });
    const fromZip = await parseFb2Buffer(zipBuf, 'test.fb2.zip');
    expect(fromZip.title).toBe('Тестовая книга');
    expect(fromZip.paragraphs.length).toBe(direct.paragraphs.length);
  });

  it('parses EPUB archive with metadata and chapters', async () => {
    const zip = new JSZip();
    zip.file(
      'META-INF/container.xml',
      `<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
        <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
      </container>`,
    );
    zip.file(
      'OEBPS/content.opf',
      `<?xml version="1.0" encoding="utf-8"?>
      <package xmlns="http://www.idpf.org/2007/opf" version="2.0">
        <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
          <dc:title>Космическая одиссея</dc:title>
          <dc:creator>Артур Кларк</dc:creator>
        </metadata>
        <manifest>
          <item id="ch1" href="ch1.xhtml" media-type="application/xhtml+xml"/>
        </manifest>
        <spine>
          <itemref idref="ch1"/>
        </spine>
      </package>`,
    );
    zip.file(
      'OEBPS/ch1.xhtml',
      `<html xmlns="http://www.w3.org/1999/xhtml"><body>
        <h1>Пролог</h1>
        <p>Засуха продолжалась уже десять миллионов лет.</p>
      </body></html>`,
    );

    const epubBuf = await zip.generateAsync({ type: 'nodebuffer' });
    const parsed = await parseEpubBuffer(epubBuf, 'odyssey.epub');
    expect(parsed.title).toBe('Космическая одиссея');
    expect(parsed.author).toBe('Артур Кларк');
    expect(parsed.chapters[0]?.title).toBe('Пролог');
    expect(parsed.paragraphs.some((p) => p.includes('Засуха'))).toBe(true);
  });

  it('extracts clean article content from HTML via Readability', () => {
    const html = `<!doctype html><html><head><title>Статья о скорочтении</title></head>
      <body>
        <header><nav>Меню Главная Контакты</nav></header>
        <article>
          <h1>Как ускорить чтение без потери смысла</h1>
          <p>Быстрое последовательное предъявление слов помогает убрать лишние движения глаз во время чтения длинных текстов и статей.</p>
          <p>Когда опорная буква закреплена в одной точке экрана, мозг тратит меньше ресурсов на навигацию по строкам и больше — на смысл.</p>
          <p>Регулярная практика по десять минут в день позволяет комфортно повысить темп чтения до четырёхсот слов в минуту.</p>
        </article>
        <footer>© 2026 Все права защищены</footer>
      </body></html>`;
    const doc = extractArticleFromHtml(html, 'https://example.org/speed-reading');
    expect(doc.sourceType).toBe('url');
    expect(doc.sourceLabel).toBe('example.org');
    expect(doc.paragraphs.some((p) => p.includes('опорная буква'))).toBe(true);
  });
});

describe('LibraryStore persistence', () => {
  it('seeds welcome sample, saves progress, bookmarks and settings', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dotreader-test-'));
    try {
      const store = new LibraryStore(tmpDir);
      const list = await store.listDocuments();
      expect(list.length).toBe(1);
      expect(list[0].sourceType).toBe('sample');

      const docId = list[0].id;
      await store.updateProgress(docId, 25);
      const bms = await store.toggleBookmark(docId, 25, 'Фрагмент текста', 'Важное');
      expect(bms.length).toBe(1);

      await store.saveSettings({ wpm: 425, theme: 'night' });

      // Проверяем словарь и папки
      let dict = await store.createDictionaryFolder('Философия');
      const customFolder = dict.folders.find((f) => f.name === 'Философия')!;
      dict = await store.addDictionaryEntry({
        word: '«интенциональность»,',
        context: 'Понятие интенциональности в феноменологии.',
        sourceTitle: 'Тест',
        folderId: customFolder.id,
      });
      expect(dict.entries.length).toBe(1);
      expect(dict.entries[0].word).toBe('интенциональность');

      dict = await store.updateDictionaryEntry(dict.entries[0].id, {
        definition: 'Направленность сознания на объект.',
      });
      expect(dict.entries[0].definition).toContain('Направленность');

      // Повторное чтение новым инстансом проверяет сохранение на диске
      const store2 = new LibraryStore(tmpDir);
      const loaded = await store2.getDocument(docId);
      expect(loaded?.meta.currentWordIndex).toBe(25);
      expect(loaded?.meta.bookmarks.length).toBe(1);

      const settings = await store2.getSettings();
      expect(settings.wpm).toBe(425);
      expect(settings.theme).toBe('night');

      const dict2 = await store2.getDictionary();
      expect(dict2.entries.length).toBe(1);
      expect(dict2.entries[0].definition).toContain('Направленность');
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });
});
