import type { DefinitionLookupResult } from '../src/types/models';

const CYRILLIC_RE = /[а-яё]/i;

function trimToSentences(text: string, maxChars = 360): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxChars) return cleaned;
  const cut = cleaned.slice(0, maxChars);
  const lastPeriod = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  if (lastPeriod > 90) {
    return cut.slice(0, lastPeriod + 1).trim();
  }
  return `${cut.trim()}…`;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 8000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'dotReader/1.0 (Desktop RSVP Reader)',
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function lookupWikipediaSummary(
  lang: 'ru' | 'en',
  term: string,
): Promise<{ definition: string; source: string } | null> {
  const encoded = encodeURIComponent(term);
  const data = (await fetchJsonWithTimeout(
    `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encoded}`,
  )) as { type?: string; extract?: string } | null;

  if (data && data.type === 'standard' && data.extract && data.extract.trim().length > 20) {
    return {
      definition: trimToSentences(data.extract),
      source: lang === 'ru' ? 'Википедия' : 'Wikipedia',
    };
  }
  return null;
}

async function lookupWiktionaryRu(
  word: string,
): Promise<{ definition: string; source: string } | null> {
  // Ищем подходящую словарную статью (это также помогает найти начальную форму слова)
  const searchData = (await fetchJsonWithTimeout(
    `https://ru.wiktionary.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(word)}&srlimit=1&format=json`,
  )) as { query?: { search?: Array<{ title: string }> } } | null;

  const title = searchData?.query?.search?.[0]?.title;
  if (!title) return null;

  // Сначала пробуем получить чистое энциклопедическое определение по найденной лемме
  const wikiByLemma = await lookupWikipediaSummary('ru', title);
  if (wikiByLemma) return wikiByLemma;

  // Иначе вытаскиваем текст из Викисловаря и находим секцию «Значение»
  const pageData = (await fetchJsonWithTimeout(
    `https://ru.wiktionary.org/w/api.php?action=query&prop=extracts&explaintext=1&titles=${encodeURIComponent(title)}&format=json&redirects=1`,
  )) as { query?: { pages?: Record<string, { extract?: string }> } } | null;

  const pages = pageData?.query?.pages;
  const extract = pages ? Object.values(pages)[0]?.extract : undefined;
  if (!extract) return null;

  const match = extract.match(/====\s*Значение\s*====\s*\n+([\s\S]{15,600})/);
  if (match && match[1]) {
    const firstMeaning = match[1]
      .split(/\n==/)[0]
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('◆'))
      .slice(0, 2)
      .join(' ');
    if (firstMeaning.length > 10) {
      return {
        definition: trimToSentences(firstMeaning),
        source: 'Викисловарь',
      };
    }
  }
  return null;
}

async function lookupEnglishDict(
  word: string,
): Promise<{ definition: string; source: string } | null> {
  const data = (await fetchJsonWithTimeout(
    `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word.toLowerCase())}`,
  )) as Array<{
    meanings?: Array<{ definitions?: Array<{ definition?: string }> }>;
  }> | null;

  const def = data?.[0]?.meanings?.[0]?.definitions?.[0]?.definition;
  if (def && def.trim().length > 5) {
    return {
      definition: trimToSentences(def),
      source: 'Dictionary API',
    };
  }
  return null;
}

export async function lookupWordDefinitionOnline(
  rawWord: string,
): Promise<DefinitionLookupResult> {
  const cleaned = rawWord
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    .trim();
  if (!cleaned) {
    return { found: false, error: 'Пустое слово для поиска.' };
  }

  const isRussian = CYRILLIC_RE.test(cleaned);

  if (isRussian) {
    const directWiki = await lookupWikipediaSummary('ru', cleaned);
    if (directWiki) return { found: true, ...directWiki };

    const fromWikt = await lookupWiktionaryRu(cleaned);
    if (fromWikt) return { found: true, ...fromWikt };

    // Поиск по Википедии (часто находит нужную статью, даже если слово было в косвенном падеже)
    const wikiSearch = (await fetchJsonWithTimeout(
      `https://ru.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(cleaned)}&limit=1&format=json`,
    )) as [string, string[]] | null;
    const hitTitle = wikiSearch?.[1]?.[0];
    if (hitTitle) {
      const hitWiki = await lookupWikipediaSummary('ru', hitTitle);
      if (hitWiki) return { found: true, ...hitWiki };
    }
  } else {
    const enDict = await lookupEnglishDict(cleaned);
    if (enDict) return { found: true, ...enDict };

    const enWiki = await lookupWikipediaSummary('en', cleaned);
    if (enWiki) return { found: true, ...enWiki };

    const ruWiki = await lookupWikipediaSummary('ru', cleaned);
    if (ruWiki) return { found: true, ...ruWiki };
  }

  return {
    found: false,
    error: 'Автоопределение не найдено — попробуйте открыть поиск в Google.',
  };
}
