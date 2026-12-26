import { XMLParser } from 'fast-xml-parser';
import JSZip from 'jszip';
import { parseHTML } from 'linkedom';
import path from 'node:path';
import type { Chapter, ParsedDocumentInput } from '../../src/types/models';
import { detectMainContentStart, isFrontMatterTitle, isTocHref } from './frontMatter';

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  trimValues: true,
  parseTagValue: false,
});

function asArray<T>(val: T | T[] | undefined): T[] {
  if (val === undefined || val === null) return [];
  return Array.isArray(val) ? val : [val];
}

function textVal(val: unknown): string {
  if (typeof val === 'string') return val.trim();
  if (val && typeof val === 'object' && '#text' in (val as Record<string, unknown>)) {
    return String((val as Record<string, unknown>)['#text'] ?? '').trim();
  }
  return '';
}

function resolveZipPath(baseDir: string, relPath: string): string {
  const cleanRel = decodeURIComponent(relPath.split('#')[0]);
  if (!baseDir || baseDir === '.') return cleanRel.replace(/^\/+/, '');
  return path.posix.normalize(path.posix.join(baseDir, cleanRel)).replace(/^\/+/, '');
}

function extractParagraphsFromXhtml(html: string): {
  heading?: string;
  paragraphs: string[];
} {
  const wrapped = /<html/i.test(html) ? html : `<html><body>${html}</body></html>`;
  const { document } = parseHTML(wrapped);

  // Удаляем скрипты, стили, навигацию
  document.querySelectorAll('script, style, nav, svg').forEach((el: Element) => el.remove());

  const body = document.body ?? document.documentElement;
  if (!body) return { paragraphs: [] };

  let heading: string | undefined;
  const paragraphs: string[] = [];

  const blocks = body.querySelectorAll('h1, h2, h3, h4, p, li, blockquote, div.p');
  if (blocks.length > 0) {
    blocks.forEach((el: Element) => {
      // Избегаем дублей, если внутри элемента есть вложенные <p>
      if (el.tagName.toLowerCase() === 'blockquote' && el.querySelector('p')) {
        return;
      }
      const txt = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (!txt) return;

      const tag = el.tagName.toLowerCase();
      if (!heading && (tag === 'h1' || tag === 'h2' || tag === 'h3')) {
        heading = txt;
      }
      paragraphs.push(txt);
    });
  } else {
    const fallback = (body.textContent ?? '')
      .split(/\n+/)
      .map((s: string) => s.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    paragraphs.push(...fallback);
  }

  return { heading, paragraphs };
}

export async function parseEpubBuffer(
  buffer: Buffer,
  filePath: string,
): Promise<ParsedDocumentInput> {
  const zip = await JSZip.loadAsync(buffer);

  // 1. Находим путь к OPF через META-INF/container.xml
  const containerEntry = zip.file('META-INF/container.xml');
  if (!containerEntry) {
    throw new Error('Некорректный EPUB: отсутствует META-INF/container.xml');
  }
  const containerXml = await containerEntry.async('text');
  const container = xmlParser.parse(containerXml);
  const rootfiles = asArray(container?.container?.rootfiles?.rootfile);
  const opfPath = String(rootfiles[0]?.['@_full-path'] ?? '');
  if (!opfPath) {
    throw new Error('Некорректный EPUB: не найден путь к OPF-манифесту');
  }

  const opfEntry = zip.file(opfPath);
  if (!opfEntry) {
    throw new Error(`Не найден манифест EPUB: ${opfPath}`);
  }
  const opfDir = path.posix.dirname(opfPath);
  const opf = xmlParser.parse(await opfEntry.async('text'));
  const pkg = opf?.package ?? {};
  const metadata = pkg.metadata ?? {};

  const title =
    textVal(asArray(metadata['dc:title'] ?? metadata.title)[0]) ||
    path.basename(filePath, path.extname(filePath));
  const author = asArray(metadata['dc:creator'] ?? metadata.creator)
    .map(textVal)
    .filter(Boolean)
    .join(', ') || undefined;

  // 2. Карта manifest (id -> { href, mediaType, properties })
  const manifestItems = asArray(pkg.manifest?.item) as Array<Record<string, string>>;
  const manifestById = new Map<
    string,
    { href: string; mediaType: string; properties: string }
  >();
  for (const item of manifestItems) {
    if (item['@_id'] && item['@_href']) {
      manifestById.set(item['@_id'], {
        href: item['@_href'],
        mediaType: item['@_media-type'] ?? '',
        properties: item['@_properties'] ?? '',
      });
    }
  }

  // 3. Обложка (EPUB 3 properties="cover-image" или EPUB 2 <meta name="cover">)
  let coverDataUrl: string | undefined;
  let coverItem = manifestItems.find((i) =>
    (i['@_properties'] ?? '').includes('cover-image'),
  );
  if (!coverItem) {
    const metas = asArray(metadata.meta) as Array<Record<string, string>>;
    const coverMeta = metas.find((m) => m['@_name'] === 'cover');
    if (coverMeta?.['@_content']) {
      const id = coverMeta['@_content'];
      coverItem = manifestItems.find((i) => i['@_id'] === id);
    }
  }
  if (coverItem?.['@_href']) {
    const coverZipPath = resolveZipPath(opfDir, coverItem['@_href']);
    const coverEntry = zip.file(coverZipPath);
    if (coverEntry) {
      const bytes = await coverEntry.async('uint8array');
      if (bytes.length > 0 && bytes.length < 4_000_000) {
        const mime = coverItem['@_media-type'] || 'image/jpeg';
        coverDataUrl = `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`;
      }
    }
  }

  // 4. Пробуем собрать заголовки глав из NCX (EPUB 2) или nav (EPUB 3)
  const tocTitlesByPath = new Map<string, string>();
  const ncxId = pkg.spine?.['@_toc'];
  const ncxItem = ncxId ? manifestById.get(ncxId) : undefined;
  if (ncxItem) {
    const ncxPath = resolveZipPath(opfDir, ncxItem.href);
    const ncxEntry = zip.file(ncxPath);
    if (ncxEntry) {
      try {
        const ncx = xmlParser.parse(await ncxEntry.async('text'));
        const ncxDir = path.posix.dirname(ncxPath);
        const visitNavPoints = (pts: unknown) => {
          for (const rawPt of asArray(pts)) {
            if (!rawPt || typeof rawPt !== 'object') continue;
            const pt = rawPt as Record<string, unknown>;
            const label = textVal((pt.navLabel as Record<string, unknown>)?.text);
            const src = String((pt.content as Record<string, string>)?.['@_src'] ?? '');
            if (label && src) {
              const target = resolveZipPath(ncxDir, src);
              if (!tocTitlesByPath.has(target)) {
                tocTitlesByPath.set(target, label);
              }
            }
            if (pt.navPoint) visitNavPoints(pt.navPoint);
          }
        };
        visitNavPoints(ncx?.ncx?.navMap?.navPoint);
      } catch {
        // Игнорируем битый NCX
      }
    }
  }

  // 5. Обходим spine по порядку чтения
  const spineRefs = asArray(pkg.spine?.itemref) as Array<Record<string, string>>;
  const paragraphs: string[] = [];
  const chapters: Chapter[] = [];

  for (const ref of spineRefs) {
    const idref = ref['@_idref'];
    if (!idref) continue;
    const item = manifestById.get(idref);
    if (!item) continue;
    const isHtml =
      item.mediaType.includes('html') ||
      /\.(x?html?|htm)$/i.test(item.href);
    if (!isHtml) continue;

    const fullPath = resolveZipPath(opfDir, item.href);
    // Пропускаем служебные страницы оглавления/обложки в EPUB (у нас своё выдвижное оглавление)
    if (
      item.properties.includes('nav') ||
      isTocHref(item.href) ||
      isFrontMatterTitle(tocTitlesByPath.get(fullPath) ?? '')
    ) {
      continue;
    }

    const entry = zip.file(fullPath);
    if (!entry) continue;

    const html = await entry.async('text');
    const extracted = extractParagraphsFromXhtml(html);
    if (extracted.paragraphs.length === 0) continue;

    const chapterTitle = tocTitlesByPath.get(fullPath) || extracted.heading;
    if (chapterTitle && isFrontMatterTitle(chapterTitle) && paragraphs.length < 10) {
      continue;
    }
    if (chapterTitle) {
      chapters.push({
        title: chapterTitle,
        startParagraphIndex: paragraphs.length,
        startWordIndex: 0,
      });
    }

    paragraphs.push(...extracted.paragraphs);
  }

  if (paragraphs.length === 0) {
    throw new Error('В файле EPUB не найдено текстового содержимого.');
  }

  const initialParagraphIndex = detectMainContentStart(paragraphs, chapters);

  return {
    title,
    author,
    sourceType: 'epub',
    sourceLabel: path.basename(filePath),
    paragraphs,
    chapters,
    coverDataUrl,
    initialParagraphIndex,
  };
}
