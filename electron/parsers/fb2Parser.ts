import { XMLParser } from 'fast-xml-parser';
import iconv from 'iconv-lite';
import JSZip from 'jszip';
import path from 'node:path';
import type { Chapter, ParsedDocumentInput } from '../../src/types/models';
import { detectMainContentStart, isFrontMatterTitle } from './frontMatter';

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  preserveOrder: true,
  trimValues: false,
  textNodeName: '#text',
  parseTagValue: false,
});

const metaParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  trimValues: true,
  parseTagValue: false,
});

function detectXmlEncoding(buffer: Buffer): string {
  const head = buffer.subarray(0, 256).toString('ascii');
  const match = head.match(/encoding=["']([^"']+)["']/i);
  if (match && match[1]) {
    const enc = match[1].toLowerCase().trim();
    if (iconv.encodingExists(enc)) return enc;
  }
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    return 'utf-8';
  } catch {
    return 'windows-1251';
  }
}

type OrderedNode = Record<string, unknown>;

function collectInlineText(nodes: unknown): string {
  if (nodes == null) return '';
  if (typeof nodes === 'string') return nodes;
  if (Array.isArray(nodes)) {
    return nodes.map(collectInlineText).join('');
  }
  if (typeof nodes === 'object') {
    const obj = nodes as OrderedNode;
    if (typeof obj['#text'] === 'string') return obj['#text'];
    let out = '';
    for (const [k, v] of Object.entries(obj)) {
      if (k === ':@' || k === 'a') {
        // Внутренние сноски <a> — пропускаем номера сносок вида [1], но оставляем обычный текст
        if (k === 'a') {
          const inner = collectInlineText(v).trim();
          if (!/^\[?\d+\]?$/.test(inner)) {
            out += inner;
          }
        }
        continue;
      }
      out += collectInlineText(v);
    }
    return out;
  }
  return '';
}

function cleanLine(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

function walkFb2Nodes(
  nodes: OrderedNode[],
  paragraphs: string[],
  chapters: Chapter[],
  depth = 0,
): void {
  for (const node of nodes) {
    for (const [tag, value] of Object.entries(node)) {
      if (tag === ':@' || tag === '#text') continue;
      const children = Array.isArray(value) ? (value as OrderedNode[]) : [];

      if (tag === 'section') {
        // Извлекаем заголовок секции, если есть дочерний <title>
        let sectionTitle = '';
        for (const child of children) {
          if (child.title) {
            const titleLines: string[] = [];
            const titleChildren = Array.isArray(child.title)
              ? (child.title as OrderedNode[])
              : [];
            for (const tc of titleChildren) {
              const t = cleanLine(collectInlineText(tc));
              if (t) titleLines.push(t);
            }
            sectionTitle = titleLines.join(' — ');
            break;
          }
        }

        if (sectionTitle && depth <= 2) {
          chapters.push({
            title: sectionTitle,
            startParagraphIndex: paragraphs.length,
            startWordIndex: 0,
          });
        }

        walkFb2Nodes(children, paragraphs, chapters, depth + 1);
      } else if (tag === 'title') {
        const lines: string[] = [];
        for (const child of children) {
          const line = cleanLine(collectInlineText(child));
          if (line) lines.push(line);
        }
        const joined = lines.join(' — ');
        if (joined) paragraphs.push(joined);
      } else if (tag === 'p' || tag === 'subtitle' || tag === 'v' || tag === 'text-author') {
        const text = cleanLine(collectInlineText(children));
        if (text) paragraphs.push(text);
      } else if (
        tag === 'epigraph' ||
        tag === 'cite' ||
        tag === 'poem' ||
        tag === 'stanza' ||
        tag === 'body'
      ) {
        walkFb2Nodes(children, paragraphs, chapters, depth);
      }
    }
  }
}

function asArray<T>(val: T | T[] | undefined): T[] {
  if (val === undefined || val === null) return [];
  return Array.isArray(val) ? val : [val];
}

function extractTextField(val: unknown): string {
  if (typeof val === 'string') return val.trim();
  if (val && typeof val === 'object' && '#text' in (val as Record<string, unknown>)) {
    return String((val as Record<string, unknown>)['#text'] ?? '').trim();
  }
  return '';
}

export async function parseFb2Buffer(
  buffer: Buffer,
  filePath: string,
): Promise<ParsedDocumentInput> {
  let xmlBuffer = buffer;

  // Поддержка .fb2.zip
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.zip') || (buffer[0] === 0x50 && buffer[1] === 0x4b)) {
    const zip = await JSZip.loadAsync(buffer);
    const fb2Entry = Object.values(zip.files).find(
      (f) => !f.dir && f.name.toLowerCase().endsWith('.fb2'),
    );
    if (!fb2Entry) {
      throw new Error('В ZIP-архиве не найден файл .fb2');
    }
    xmlBuffer = Buffer.from(await fb2Entry.async('uint8array'));
  }

  const encoding = detectXmlEncoding(xmlBuffer);
  const xmlText = iconv.decode(xmlBuffer, encoding);

  // 1. Метаданные и обложка (обычный парсер)
  const parsedMeta = metaParser.parse(xmlText);
  const fb = parsedMeta?.FictionBook ?? {};
  const titleInfo = fb?.description?.['title-info'] ?? {};

  const bookTitle =
    extractTextField(titleInfo['book-title']) ||
    path.basename(filePath).replace(/\.fb2(\.zip)?$/i, '');

  const authors = asArray(titleInfo.author)
    .map((a: Record<string, unknown>) =>
      [
        extractTextField(a['first-name']),
        extractTextField(a['middle-name']),
        extractTextField(a['last-name']),
      ]
        .filter(Boolean)
        .join(' '),
    )
    .filter(Boolean);

  // Обложка
  let coverDataUrl: string | undefined;
  const coverRef = titleInfo.coverpage?.image?.['@_l:href'] ??
    titleInfo.coverpage?.image?.['@_xlink:href'] ??
    titleInfo.coverpage?.image?.['@_href'];

  if (typeof coverRef === 'string') {
    const coverId = coverRef.replace(/^#/, '');
    const binaries = asArray(fb.binary);
    const coverBin = binaries.find(
      (b: Record<string, unknown>) => b['@_id'] === coverId,
    ) as Record<string, unknown> | undefined;
    if (coverBin) {
      const contentType = String(coverBin['@_content-type'] ?? 'image/jpeg');
      const base64 = String(coverBin['#text'] ?? '').replace(/\s+/g, '');
      if (base64.length > 0 && base64.length < 4_000_000) {
        coverDataUrl = `data:${contentType};base64,${base64}`;
      }
    }
  }

  // 2. Тело книги (с сохранением порядка элементов)
  const ordered = xmlParser.parse(xmlText) as OrderedNode[];
  const paragraphs: string[] = [];
  const chapters: Chapter[] = [];

  for (const root of ordered) {
    if (!root.FictionBook || !Array.isArray(root.FictionBook)) continue;
    for (const child of root.FictionBook as OrderedNode[]) {
      if (!child.body) continue;
      // Пропускаем body с name="notes" (сноски)
      const attrs = (child[':@'] as Record<string, string> | undefined) ?? {};
      if (attrs['@_name'] === 'notes' || attrs['@_name'] === 'comments') {
        continue;
      }
      walkFb2Nodes(child.body as OrderedNode[], paragraphs, chapters, 0);
    }
  }

  if (paragraphs.length === 0) {
    throw new Error('В файле FB2 не найдено текстового содержимого.');
  }

  const initialParagraphIndex = detectMainContentStart(paragraphs, chapters);

  return {
    title: bookTitle,
    author: authors.join(', ') || undefined,
    sourceType: 'fb2',
    sourceLabel: path.basename(filePath),
    paragraphs,
    chapters: chapters.filter((ch) => !isFrontMatterTitle(ch.title)),
    coverDataUrl,
    initialParagraphIndex,
  };
}
