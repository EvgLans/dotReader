import type { Chapter } from '../../src/types/models';

const FRONT_MATTER_TITLE_RE =
  /^(?:содержание|оглавление|table\s+of\s+contents|contents|обложка|cover|титул(?:ьный\s+лист)?|title\s*page|выходные\s+данные|аннотация|annotation|copyright|от\s+издателя|благодарности|acknowledgments?)$/i;

const TOC_FILE_HREF_RE =
  /(?:^|\/)(?:toc|nav|contents|cover|titlepage|title|copyright|colophon|halftitle)[\w.-]*\.x?html?$/i;

const TOC_LINE_RE =
  /^(?:(?:глава|часть|раздел|книга|chapter|part|section)\b|\d+[.)]\s+.+|\S.{2,70}\.{2,}\s*\d+$|\S.{2,70}\s+\d{1,4}$)/i;

export function isFrontMatterTitle(title: string): boolean {
  return FRONT_MATTER_TITLE_RE.test(title.trim());
}

export function isTocHref(href: string): boolean {
  return TOC_FILE_HREF_RE.test(href.trim());
}

/**
 * Определяет индекс первого абзаца реального текста книги,
 * пропуская содержание/оглавление и титульные страницы в начале файла.
 */
export function detectMainContentStart(
  paragraphs: string[],
  chapters: Chapter[],
): number {
  if (paragraphs.length < 8) return 0;
  const maxScanParagraph = Math.min(paragraphs.length - 1, Math.max(12, Math.floor(paragraphs.length * 0.22)));

  // 1. Если среди первых глав есть явное «Содержание / Оглавление / Обложка» — прыгаем на следующую главу после него
  if (chapters.length >= 2) {
    let sawFrontMatter = false;
    for (const ch of chapters) {
      if (ch.startParagraphIndex > maxScanParagraph) break;
      if (isFrontMatterTitle(ch.title)) {
        sawFrontMatter = true;
      } else if (sawFrontMatter && ch.startParagraphIndex > 0) {
        return ch.startParagraphIndex;
      }
    }
  }

  // 2. Ищем блок-заголовок «Содержание» / «Оглавление» в первых абзацах (например, в PDF или TXT)
  for (let i = 0; i < Math.min(18, paragraphs.length); i++) {
    const line = paragraphs[i].trim();
    if (/^(?:содержание|оглавление|table\s+of\s+contents|contents)$/i.test(line)) {
      // Пропускаем все короткие строки оглавления сразу после заголовка
      let j = i + 1;
      let skipped = 0;
      while (j < maxScanParagraph) {
        const cur = paragraphs[j].trim();
        const looksLikeTocEntry =
          cur.length <= 95 && (TOC_LINE_RE.test(cur) || cur.split(/\s+/).length <= 10);
        if (!looksLikeTocEntry) break;
        j++;
        skipped++;
      }
      if (skipped >= 2 && j < paragraphs.length) {
        return j;
      }
    }
  }

  return 0;
}
