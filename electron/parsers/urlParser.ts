import { Readability } from '@mozilla/readability';
import iconv from 'iconv-lite';
import { parseHTML } from 'linkedom';
import type { Chapter, ParsedDocumentInput } from '../../src/types/models';

function decodeHtmlBuffer(buffer: Buffer, contentType: string | null): string {
  const ctMatch = contentType?.match(/charset=([^\s;]+)/i);
  if (ctMatch && ctMatch[1]) {
    const enc = ctMatch[1].replace(/["']/g, '').toLowerCase();
    if (iconv.encodingExists(enc)) {
      return iconv.decode(buffer, enc);
    }
  }

  const head = buffer.subarray(0, 2048).toString('ascii');
  const metaMatch =
    head.match(/<meta[^>]+charset=["']?([a-zA-Z0-9_-]+)/i) ||
    head.match(/charset=([a-zA-Z0-9_-]+)/i);
  if (metaMatch && metaMatch[1]) {
    const enc = metaMatch[1].toLowerCase();
    if (iconv.encodingExists(enc)) {
      return iconv.decode(buffer, enc);
    }
  }

  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return iconv.decode(buffer, 'windows-1251');
  }
}

export function extractArticleFromHtml(
  html: string,
  urlString: string,
): ParsedDocumentInput {
  let hostLabel = urlString;
  try {
    const parsedUrl = new URL(urlString);
    hostLabel = parsedUrl.hostname.replace(/^www\./, '');
  } catch {
    // ignore
  }

  const wrapped = /<html/i.test(html) ? html : `<!doctype html><html><body>${html}</body></html>`;
  const { document } = parseHTML(wrapped);

  const reader = new Readability(document as unknown as Document);
  const article = reader.parse();

  const title =
    article?.title?.trim() ||
    document.querySelector('title')?.textContent?.trim() ||
    hostLabel;
  const author = article?.byline?.trim() || article?.siteName?.trim() || hostLabel;

  const paragraphs: string[] = [];
  const chapters: Chapter[] = [];

  if (article?.content) {
    const { document: contentDoc } = parseHTML(
      `<!doctype html><html><body>${article.content}</body></html>`,
    );
    const elements = contentDoc.body.querySelectorAll(
      'h1, h2, h3, h4, p, li, blockquote, pre',
    );
    elements.forEach((el: Element) => {
      const tag = el.tagName.toLowerCase();
      if (tag === 'blockquote' && el.querySelector('p')) return;
      if (tag === 'li' && el.querySelector('p')) return;

      const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (!text) return;

      if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
        chapters.push({
          title: text,
          startParagraphIndex: paragraphs.length,
          startWordIndex: 0,
        });
      }
      paragraphs.push(text);
    });
  }

  // Fallback на plain textContent если Readability вернул пустые теги
  if (paragraphs.length === 0 && article?.textContent) {
    const fallback = article.textContent
      .split(/\n+/)
      .map((s) => s.replace(/\s+/g, ' ').trim())
      .filter((s) => s.length > 0);
    paragraphs.push(...fallback);
  }

  if (paragraphs.length === 0) {
    throw new Error(
      'Не удалось извлечь текст статьи со страницы. Возможно, сайт требует авторизацию или рендерит контент только через JS.',
    );
  }

  return {
    title,
    author,
    sourceType: 'url',
    sourceLabel: hostLabel,
    paragraphs,
    chapters,
  };
}

export async function fetchAndParseUrl(rawUrl: string): Promise<ParsedDocumentInput> {
  const trimmed = rawUrl.trim();
  const normalizedUrl = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(normalizedUrl);
  } catch {
    throw new Error('Некорректный адрес ссылки.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Поддерживаются только ссылки http:// и https://');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(parsed.toString(), {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7',
      },
    });

    if (!response.ok) {
      throw new Error(`Сайт вернул ошибку HTTP ${response.status}`);
    }

    const arrayBuf = await response.arrayBuffer();
    const html = decodeHtmlBuffer(
      Buffer.from(arrayBuf),
      response.headers.get('content-type'),
    );

    return extractArticleFromHtml(html, response.url || parsed.toString());
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Превышено время ожидания ответа от сайта (15 сек).');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
