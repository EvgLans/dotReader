import type { Chapter } from '../types/models';
import {
  buildDocumentLexiconStats,
  DEFAULT_COMPLEXITY_OPTIONS,
  evaluateWordComplexity,
  type ComplexityOptions,
} from './complexity';
import { computeOrp } from './orp';

export interface RsvpToken {
  index: number;
  text: string;
  before: string;
  orp: string;
  after: string;
  orpIndex: number;
  coreLength: number;
  paragraphIndex: number;
  chapterIndex: number;
  sentenceStartIndex: number;
  isSentenceEnd: boolean;
  isClausePause: boolean;
  isParagraphEnd: boolean;
  complexity: 0 | 1 | 2;
  isFirstOccurrence: boolean;
  isAcronym: boolean;
  isYear: boolean;
  isQuoted: boolean;
  isProperName: boolean;
}

export interface TokenizeOptions extends ComplexityOptions {
  groupQuotes: boolean;
  groupNames: boolean;
}

export const DEFAULT_TOKENIZE_OPTIONS: TokenizeOptions = {
  ...DEFAULT_COMPLEXITY_OPTIONS,
  groupQuotes: true,
  groupNames: true,
};

export interface TokenizedDocument {
  tokens: RsvpToken[];
  paragraphRanges: Array<{ start: number; end: number }>;
  resolvedChapters: Chapter[];
}

const SENTENCE_END_RE = /[.!?…][»"'”’)\]]*$/;
const CLAUSE_PAUSE_RE = /[,;:—–][»"'”’)\]]*$/;
const STANDALONE_DASH_RE = /^[—–-]+$/;

const OPEN_QUOTE_RE = /^[«"“„]/;
const CLOSE_QUOTE_RE = /[»"”][.,!?;:)\]]*$/;
const INITIAL_RE = /^[А-ЯЁA-Z]\.$/;
const CAPITALIZED_WORD_RE = /^[А-ЯЁA-Z][а-яёa-z]{1,}(?:-[А-ЯЁA-Z][а-яёa-z]{1,})?[.,!?;:»"”)\]]*$/;
const HAS_TRAIL_PUNCT_RE = /[.,!?;:—–]$/;

// Частые слова начала предложений, которые не являются именами
const NON_NAME_STARTERS = new Set([
  'в', 'во', 'на', 'но', 'и', 'а', 'к', 'ко', 'с', 'со', 'о', 'об', 'от', 'до', 'из', 'за',
  'по', 'у', 'при', 'про', 'для', 'без', 'под', 'над', 'перед', 'через', 'между', 'среди',
  'после', 'около', 'он', 'она', 'оно', 'они', 'мы', 'вы', 'я', 'ты', 'их', 'его', 'её', 'ее',
  'это', 'эта', 'этот', 'эти', 'тот', 'та', 'то', 'те', 'весь', 'вся', 'всё', 'все',
  'как', 'что', 'где', 'куда', 'откуда', 'когда', 'если', 'хотя', 'чтобы', 'потому', 'поэтому',
  'однако', 'затем', 'потом', 'даже', 'только', 'лишь', 'ведь', 'увы', 'итак', 'вообще',
  'конечно', 'наконец', 'впрочем', 'например', 'однажды', 'сегодня', 'вчера', 'завтра',
  'здесь', 'там', 'тогда', 'теперь', 'сейчас', 'почти', 'очень', 'самый', 'какой', 'который',
  'некоторые', 'многие', 'люди', 'время', 'жизнь', 'мир', 'дело', 'слово', 'глава', 'часть',
  'раздел', 'книга', 'статья', 'абзац', 'текст', 'добро', 'принцип', 'умный', 'режим',
  'the', 'a', 'an', 'in', 'on', 'at', 'of', 'to', 'for', 'with', 'from', 'by', 'and', 'but',
  'or', 'if', 'when', 'while', 'after', 'before', 'during', 'since', 'although', 'however',
  'then', 'there', 'here', 'this', 'that', 'these', 'those', 'he', 'she', 'they', 'we', 'it',
  'some', 'many', 'most', 'every', 'all', 'both', 'one', 'two', 'first', 'second', 'chapter',
  'part', 'book', 'section',
]);

interface GroupedPiece {
  text: string;
  isQuoted: boolean;
  isProperName: boolean;
}

function splitLongCompoundWord(raw: string): string[] {
  if (raw.length < 16 || !raw.includes('-')) return [raw];
  const parts = raw.split('-');
  if (parts.length < 2 || parts.some((p) => p.length === 0)) return [raw];

  const out: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const isLast = i === parts.length - 1;
    out.push(isLast ? parts[i] : `${parts[i]}-`);
  }
  return out;
}

function cleanWordLower(w: string): string {
  return w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLowerCase();
}

/**
 * Разворачивает абзац в поток слов, аккуратно группируя:
 * - слова и короткие фразы в кавычках («Умный ритм», "чёрный лебедь", 1–3 слова до 28 символов)
 * - имена и фамилии (Ф. М. Достоевский, Зигмунд Фрейд, Карл Юнг)
 */
function buildParagraphPieces(rawParagraph: string, opts: TokenizeOptions): GroupedPiece[] {
  const rawWords = rawParagraph.split(/\s+/).filter(Boolean);
  const pieces: GroupedPiece[] = [];
  let i = 0;

  while (i < rawWords.length) {
    const w = rawWords[i];

    // 1. Слова и короткие словосочетания в кавычках ("...", «...», “...”, „...”)
    if (opts.groupQuotes && OPEN_QUOTE_RE.test(w)) {
      // Случай А: одиночное слово уже закрывает кавычку («гештальт», "инсайт",)
      if (CLOSE_QUOTE_RE.test(w) && w.length >= 3) {
        pieces.push({ text: w, isQuoted: true, isProperName: false });
        i += 1;
        continue;
      }

      // Случай Б: короткое словосочетание в кавычках (2–3 слова, суммарно ≤ 28 символов)
      let closeIdx = -1;
      let combinedLen = w.length;
      for (let j = i + 1; j < Math.min(rawWords.length, i + 3); j++) {
        combinedLen += 1 + rawWords[j].length;
        if (combinedLen > 28) break;
        if (CLOSE_QUOTE_RE.test(rawWords[j])) {
          closeIdx = j;
          break;
        }
      }

      if (closeIdx !== -1) {
        const phrase = rawWords.slice(i, closeIdx + 1).join(' ');
        pieces.push({ text: phrase, isQuoted: true, isProperName: false });
        i = closeIdx + 1;
        continue;
      }
    }

    // 2. Инициалы + Фамилия (А. Пушкин, Ф. М. Достоевский, J. R. Tolkien)
    if (opts.groupNames && INITIAL_RE.test(w)) {
      let endIdx = i;
      while (endIdx + 1 < rawWords.length && INITIAL_RE.test(rawWords[endIdx + 1])) {
        endIdx++;
      }
      if (
        endIdx + 1 < rawWords.length &&
        CAPITALIZED_WORD_RE.test(rawWords[endIdx + 1])
      ) {
        const candidate = rawWords.slice(i, endIdx + 2).join(' ');
        if (candidate.length <= 28) {
          pieces.push({ text: candidate, isQuoted: false, isProperName: true });
          i = endIdx + 2;
          continue;
        }
      }
    }

    // 3. Имя + Фамилия (два слова с заглавной буквы подряд без пунктуации между ними)
    if (
      opts.groupNames &&
      i + 1 < rawWords.length &&
      CAPITALIZED_WORD_RE.test(w) &&
      !HAS_TRAIL_PUNCT_RE.test(w) &&
      CAPITALIZED_WORD_RE.test(rawWords[i + 1])
    ) {
      const w1Clean = cleanWordLower(w);
      const w2Clean = cleanWordLower(rawWords[i + 1]);
      if (
        !NON_NAME_STARTERS.has(w1Clean) &&
        !NON_NAME_STARTERS.has(w2Clean) &&
        w1Clean.length >= 2 &&
        w2Clean.length >= 2
      ) {
        const candidate = `${w} ${rawWords[i + 1]}`;
        if (candidate.length <= 26) {
          pieces.push({ text: candidate, isQuoted: false, isProperName: true });
          i += 2;
          continue;
        }
      }
    }

    // Обычное слово (с разбиением сверхдлинных составных через дефис)
    const split = splitLongCompoundWord(w);
    for (const s of split) {
      pieces.push({ text: s, isQuoted: false, isProperName: false });
    }
    i += 1;
  }

  return pieces;
}

export function tokenizeDocument(
  paragraphs: string[],
  chapters: Chapter[],
  options?: Partial<TokenizeOptions>,
): TokenizedDocument {
  const opts: TokenizeOptions = { ...DEFAULT_TOKENIZE_OPTIONS, ...options };

  const expandedByParagraph: GroupedPiece[][] = [];
  const allExpandedWords: string[] = [];

  for (const p of paragraphs) {
    const trimmed = p.trim();
    if (!trimmed) {
      expandedByParagraph.push([]);
      continue;
    }
    const pieces = buildParagraphPieces(trimmed, opts);
    expandedByParagraph.push(pieces);
    for (const piece of pieces) {
      allExpandedWords.push(piece.text);
    }
  }

  const lexiconStats = buildDocumentLexiconStats(allExpandedWords);
  const seenStems = new Set<string>();

  const tokens: RsvpToken[] = [];
  const paragraphRanges: Array<{ start: number; end: number }> = [];

  const sortedChapters = [...chapters].sort(
    (a, b) => a.startParagraphIndex - b.startParagraphIndex,
  );

  let currentChapterIdx = 0;
  let currentSentenceStart = 0;

  for (let pIdx = 0; pIdx < expandedByParagraph.length; pIdx++) {
    while (
      currentChapterIdx + 1 < sortedChapters.length &&
      pIdx >= sortedChapters[currentChapterIdx + 1].startParagraphIndex
    ) {
      currentChapterIdx++;
    }

    const expandedWords = expandedByParagraph[pIdx];
    const startIdx = tokens.length;

    if (expandedWords.length === 0) {
      paragraphRanges.push({ start: startIdx, end: startIdx });
      continue;
    }

    currentSentenceStart = tokens.length;

    for (let wIdx = 0; wIdx < expandedWords.length; wIdx++) {
      const piece = expandedWords[wIdx];
      const text = piece.text;
      const orpParts = computeOrp(text);
      const { complexity, isFirstOccurrence, isAcronym, isYear } =
        evaluateWordComplexity(text, lexiconStats, seenStems, opts, {
          isQuoted: piece.isQuoted,
          isProperName: piece.isProperName,
        });
      const isLastInParagraph = wIdx === expandedWords.length - 1;
      const isSentenceEnd = SENTENCE_END_RE.test(text);
      const isClausePause =
        !isSentenceEnd && (CLAUSE_PAUSE_RE.test(text) || STANDALONE_DASH_RE.test(text));

      const tokenIndex = tokens.length;
      tokens.push({
        index: tokenIndex,
        text,
        before: orpParts.before,
        orp: orpParts.orp,
        after: orpParts.after,
        orpIndex: orpParts.orpIndex,
        coreLength: orpParts.coreLength,
        paragraphIndex: pIdx,
        chapterIndex: sortedChapters.length > 0 ? currentChapterIdx : 0,
        sentenceStartIndex: currentSentenceStart,
        isSentenceEnd,
        isClausePause,
        isParagraphEnd: isLastInParagraph,
        complexity,
        isFirstOccurrence,
        isAcronym,
        isYear,
        isQuoted: piece.isQuoted,
        isProperName: piece.isProperName,
      });

      if (isSentenceEnd) {
        currentSentenceStart = tokenIndex + 1;
      }
    }

    paragraphRanges.push({ start: startIdx, end: tokens.length });
  }

  const resolvedChapters: Chapter[] = sortedChapters.map((ch) => {
    const pIdx = Math.min(
      Math.max(0, ch.startParagraphIndex),
      Math.max(0, paragraphRanges.length - 1),
    );
    const startWordIndex = paragraphRanges[pIdx]?.start ?? 0;
    return {
      ...ch,
      startWordIndex,
    };
  });

  return { tokens, paragraphRanges, resolvedChapters };
}

export function countWordsInParagraphs(paragraphs: string[]): number {
  let count = 0;
  for (const p of paragraphs) {
    const trimmed = p.trim();
    if (!trimmed) continue;
    count += buildParagraphPieces(trimmed, DEFAULT_TOKENIZE_OPTIONS).length;
  }
  return count;
}
