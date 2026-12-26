import iconv from 'iconv-lite';
import path from 'node:path';
import type { Chapter, ParsedDocumentInput } from '../../src/types/models';
import { detectMainContentStart } from './frontMatter';

const CHAPTER_HEADING_RE =
  /^(#{1,3}\s+.+|(?:глава|часть|раздел|книга|эпилог|пролог|chapter|part|prologue|epilogue)(?:\s|$|[.:—–-]).{0,80})$/i;

/**
 * Автоопределение кодировки текстового буфера (UTF-8 / UTF-16 / windows-1251).
 */
export function decodeTextBuffer(buffer: Buffer): string {
  // BOM checks
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return buffer.slice(3).toString('utf8');
  }
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return iconv.decode(buffer.slice(2), 'utf16-le');
  }
  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    return iconv.decode(buffer.slice(2), 'utf16-be');
  }

  // Пробуем строгий UTF-8 декодер — если нет невалидных последовательностей, это UTF-8
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    return decoder.decode(buffer);
  } catch {
    // Чаще всего кириллические TXT в Windows сохранены в windows-1251
    return iconv.decode(buffer, 'win1251');
  }
}

export function parsePlainText(
  rawText: string,
  opts: {
    title?: string;
    author?: string;
    sourceType: 'txt' | 'paste';
    sourceLabel?: string;
  },
): ParsedDocumentInput {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) {
    throw new Error('Текст пуст — нечего добавить в библиотеку.');
  }

  // Разбиваем по пустым строкам; если пустых строк нет — по одиночным переводам строк
  const hasDoubleNewline = /\n\s*\n/.test(normalized);
  const rawBlocks = hasDoubleNewline
    ? normalized.split(/\n\s*\n+/)
    : normalized.split(/\n+/);

  const paragraphs: string[] = [];
  const chapters: Chapter[] = [];

  for (const block of rawBlocks) {
    const cleaned = block
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleaned) continue;

    // Если строка выглядит как заголовок главы (и достаточно короткая)
    if (cleaned.length <= 100 && CHAPTER_HEADING_RE.test(cleaned)) {
      const cleanTitle = cleaned.replace(/^#{1,3}\s+/, '').trim();
      chapters.push({
        title: cleanTitle,
        startParagraphIndex: paragraphs.length,
        startWordIndex: 0,
      });
      paragraphs.push(cleanTitle);
    } else {
      paragraphs.push(cleaned);
    }
  }

  if (paragraphs.length === 0) {
    throw new Error('Не удалось извлечь текст.');
  }

  // Автозаголовок из первых слов, если не передан
  let title = opts.title?.trim();
  if (!title) {
    const firstWords = paragraphs[0].split(/\s+/).slice(0, 7).join(' ');
    title = firstWords.length > 56 ? `${firstWords.slice(0, 53)}…` : firstWords;
  }

  const initialParagraphIndex =
    opts.sourceType === 'txt' ? detectMainContentStart(paragraphs, chapters) : 0;

  return {
    title,
    author: opts.author,
    sourceType: opts.sourceType,
    sourceLabel: opts.sourceLabel,
    paragraphs,
    chapters,
    initialParagraphIndex,
  };
}

export function parseTxtBuffer(buffer: Buffer, filePath: string): ParsedDocumentInput {
  const text = decodeTextBuffer(buffer);
  const fileName = path.basename(filePath);
  const titleFromFile = path.basename(filePath, path.extname(filePath));
  return parsePlainText(text, {
    title: titleFromFile,
    sourceType: 'txt',
    sourceLabel: fileName,
  });
}
