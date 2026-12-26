import path from 'node:path';
import type { Chapter, ParsedDocumentInput } from '../../src/types/models';
import { detectMainContentStart } from './frontMatter';

interface PdfTextItem {
  str: string;
  hasEOL?: boolean;
  transform?: number[];
}

/**
 * Склеивает переносы слов в конце строк PDF ("кни-\nга" -> "книга")
 * и формирует чистые абзацы.
 */
function buildParagraphsFromLines(lines: string[]): string[] {
  const paragraphs: string[] = [];
  let current = '';

  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+/g, ' ').trim();
    if (!line) {
      if (current) {
        paragraphs.push(current.trim());
        current = '';
      }
      continue;
    }

    // Пропускаем одиночные номера страниц
    if (/^\d{1,4}$/.test(line) && !current) {
      continue;
    }

    if (!current) {
      current = line;
    } else if (/[а-яёa-z]-$/i.test(current) && /^[а-яёa-z]/i.test(line)) {
      // Склейка переноса
      current = current.slice(0, -1) + line;
    } else {
      current += ` ${line}`;
    }

    // Если строка заканчивается на знак конца предложения и выглядит короткой, можно мягко закрыть абзац
    if (/[.!?…»"]$/.test(line) && line.length < 52) {
      paragraphs.push(current.trim());
      current = '';
    }
  }

  if (current.trim()) {
    paragraphs.push(current.trim());
  }
  return paragraphs;
}

export async function parsePdfBuffer(
  buffer: Buffer,
  filePath: string,
): Promise<ParsedDocumentInput> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    disableFontFace: true,
    isEvalSupported: false,
    verbosity: 0,
  });

  const pdf = await loadingTask.promise;
  let title = path.basename(filePath, path.extname(filePath));
  let author: string | undefined;

  try {
    const meta = await pdf.getMetadata();
    const info = (meta?.info ?? {}) as Record<string, unknown>;
    if (typeof info.Title === 'string' && info.Title.trim().length > 1) {
      title = info.Title.trim();
    }
    if (typeof info.Author === 'string' && info.Author.trim().length > 1) {
      author = info.Author.trim();
    }
  } catch {
    // Используем имя файла
  }

  const paragraphs: string[] = [];
  const chapters: Chapter[] = [];
  const pageParagraphStart: number[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    pageParagraphStart[pageNum] = paragraphs.length;
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    const lines: string[] = [];
    let currentLine = '';
    let lastY: number | null = null;

    for (const rawItem of content.items) {
      const item = rawItem as PdfTextItem;
      if (typeof item.str !== 'string') continue;

      const y = Array.isArray(item.transform) ? item.transform[5] : null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 6) {
        lines.push(currentLine);
        // Большой вертикальный разрыв — признак нового абзаца
        if (Math.abs(y - lastY) > 18) {
          lines.push('');
        }
        currentLine = '';
      }

      currentLine += item.str;
      if (item.hasEOL) {
        lines.push(currentLine);
        currentLine = '';
      }
      if (y !== null) lastY = y;
    }

    if (currentLine.trim()) {
      lines.push(currentLine);
    }

    const pageParagraphs = buildParagraphsFromLines(lines);
    if (pageParagraphs.length > 0) {
      paragraphs.push(...pageParagraphs);
    }
  }

  // Пробуем достать встроенное оглавление PDF (outline)
  try {
    const outline = await pdf.getOutline();
    if (Array.isArray(outline) && outline.length > 0) {
      for (const entry of outline) {
        const entryTitle = entry.title?.trim();
        if (!entryTitle) continue;
        let pageIdx: number | null = null;
        if (typeof entry.dest === 'string') {
          const dest = await pdf.getDestination(entry.dest);
          if (Array.isArray(dest) && dest[0]) {
            pageIdx = await pdf.getPageIndex(dest[0]);
          }
        } else if (Array.isArray(entry.dest) && entry.dest[0]) {
          pageIdx = await pdf.getPageIndex(entry.dest[0]);
        }
        if (pageIdx !== null) {
          const pStart = pageParagraphStart[pageIdx + 1] ?? 0;
          chapters.push({
            title: entryTitle,
            startParagraphIndex: pStart,
            startWordIndex: 0,
          });
        }
      }
    }
  } catch {
    // Оглавление необязательно
  }

  // Если оглавления нет, а страниц много — делаем мягкие маркеры каждые 10 страниц
  if (chapters.length === 0 && pdf.numPages >= 15) {
    for (let p = 1; p <= pdf.numPages; p += 10) {
      chapters.push({
        title: `Страница ${p}`,
        startParagraphIndex: pageParagraphStart[p] ?? 0,
        startWordIndex: 0,
      });
    }
  }

  await pdf.destroy();

  if (paragraphs.length === 0) {
    throw new Error(
      'В этом PDF не найден текстовый слой (возможно, это скан в виде картинок).',
    );
  }

  const initialParagraphIndex = detectMainContentStart(paragraphs, chapters);

  return {
    title,
    author,
    sourceType: 'pdf',
    sourceLabel: path.basename(filePath),
    paragraphs,
    chapters,
    initialParagraphIndex,
  };
}
