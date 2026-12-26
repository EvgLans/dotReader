import type { TermMode } from '../types/models';
import type { RsvpToken } from './tokenizer';

const RAMP_FACTORS = [0.64, 0.78, 0.9, 0.96];

export interface TermScanTiming {
  /** Короткая пауза после появления слова перед стартом движения точки */
  prePauseMs: number;
  /** Мягкий переход точки от оси прицела к левому краю слова */
  toStartMs: number;
  /** Плавный проход точки и светового луча слева направо по буквам */
  sweepMs: number;
  /** Плавный возврат точки от правого края обратно к оси прицела */
  returnMs: number;
  /** Пауза фиксации и импульс фокуса на оси перед продолжением потока */
  settleMs: number;
  /** Суммарная длительность показа слова */
  totalMs: number;
}

export interface ScanFilterOptions {
  scanYears: boolean;
  scanQuotes: boolean;
  scanNames: boolean;
  scanAcronyms: boolean;
}

export const DEFAULT_SCAN_FILTER: ScanFilterOptions = {
  scanYears: true,
  scanQuotes: true,
  scanNames: true,
  scanAcronyms: true,
};

export function getRampFactor(stepAfterResume: number, rampUpEnabled: boolean): number {
  if (!rampUpEnabled) return 1;
  if (stepAfterResume < 0 || stepAfterResume >= RAMP_FACTORS.length) return 1;
  return RAMP_FACTORS[stepAfterResume];
}

/**
 * Определяет, нужно ли запускать визуальный «Проход» на данном токене.
 */
export function shouldScanTerm(
  token: RsvpToken,
  termMode: TermMode,
  filter: ScanFilterOptions = DEFAULT_SCAN_FILTER,
): boolean {
  if (termMode !== 'scan') return false;

  if (token.isYear) return filter.scanYears;
  if (token.isQuoted) return filter.scanQuotes;
  if (token.isProperName) return filter.scanNames;
  if (token.isAcronym) {
    return (
      filter.scanAcronyms &&
      token.coreLength >= 3 &&
      (token.isFirstOccurrence || token.coreLength >= 4)
    );
  }

  if (token.complexity < 2 || token.coreLength < 8) return false;
  return token.isFirstOccurrence || token.coreLength >= 12;
}

/**
 * Рассчитывает длительности фаз прохода по сложному термину,
 * адаптируя их под длину слова, текущий WPM, termDelayScale и scanDurationScale.
 */
export function getTermScanTiming(
  token: RsvpToken,
  wpm: number,
  termDelayScale = 2.0,
  scanDurationScale = 1.0,
): TermScanTiming {
  const clampedDelay = Math.max(1.2, Math.min(2.5, termDelayScale));
  const clampedScan = Math.max(0.6, Math.min(2.0, scanDurationScale));
  const scaleFactor = (clampedDelay / 1.6) * clampedScan;
  const speedFactor = Math.max(0.68, Math.min(1.28, Math.sqrt(250 / Math.max(100, wpm))));

  const prePauseMs = Math.round(210 * speedFactor);
  const toStartMs = Math.round(140 * speedFactor);

  let effectiveLen = token.coreLength;
  if (token.isYear) {
    effectiveLen = 7;
  } else if (token.isAcronym) {
    effectiveLen = Math.max(6, token.coreLength * 1.5);
  } else if (token.isQuoted || token.isProperName) {
    effectiveLen = Math.max(9, Math.min(24, token.text.length));
  }

  const baseSweep = 320 + Math.min(effectiveLen, 24) * 28;
  const sweepMs = Math.round(baseSweep * speedFactor * scaleFactor);
  const returnMs = Math.round(230 * speedFactor);
  const settleMs = Math.round(310 * speedFactor);

  return {
    prePauseMs,
    toStartMs,
    sweepMs,
    returnMs,
    settleMs,
    totalMs: prePauseMs + toStartMs + sweepMs + returnMs + settleMs,
  };
}

export function getTokenDurationMs(
  token: RsvpToken,
  wpm: number,
  smartPacing: boolean,
  rampFactor = 1,
  termMode: TermMode = 'slow',
  termDelayScale = 2.0,
): number {
  const effectiveWpm = Math.max(60, wpm * rampFactor);
  const baseMs = 60000 / effectiveWpm;
  const clampedScale = Math.max(1.2, Math.min(2.5, termDelayScale));

  let termMult = 1;
  if (termMode !== 'off' && token.complexity > 0) {
    const extra = clampedScale - 1;
    if (token.complexity === 2) {
      termMult = token.isFirstOccurrence ? 1 + extra : 1 + extra * 0.72;
    } else {
      termMult = token.isFirstOccurrence ? 1 + extra * 0.55 : 1 + extra * 0.35;
    }
  }

  if (!smartPacing) {
    return Math.round(baseMs * termMult);
  }

  let punctMult = 1;
  if (token.isParagraphEnd) {
    punctMult = 2.4;
  } else if (token.isSentenceEnd) {
    punctMult = 2.0;
  } else if (token.isClausePause) {
    punctMult = 1.42;
  }

  let lengthMult = 1;
  if (token.coreLength >= 13) {
    lengthMult = 1.28;
  } else if (token.coreLength >= 9) {
    lengthMult = 1.14;
  } else if (token.coreLength <= 2 && punctMult === 1 && termMult === 1) {
    lengthMult = 0.94;
  }

  const wordMult = Math.max(lengthMult, termMult);
  const combined =
    punctMult > 1 && wordMult > 1
      ? punctMult * (1 + (wordMult - 1) * 0.48)
      : Math.max(punctMult, wordMult);

  return Math.round(baseMs * combined);
}

export function findRewindTarget(
  tokens: RsvpToken[],
  currentIndex: number,
  mode: 'words' | 'sentence',
  step: number,
): number {
  if (tokens.length === 0) return 0;
  const clamped = Math.max(0, Math.min(currentIndex, tokens.length - 1));

  if (mode === 'words') {
    return Math.max(0, clamped - Math.max(1, step));
  }

  const currentSentenceStart = tokens[clamped].sentenceStartIndex;
  if (clamped - currentSentenceStart >= 2) {
    return currentSentenceStart;
  }
  const prevIdx = Math.max(0, currentSentenceStart - 1);
  return tokens[prevIdx].sentenceStartIndex;
}

export function findForwardSentenceTarget(
  tokens: RsvpToken[],
  currentIndex: number,
): number {
  if (tokens.length === 0) return 0;
  const clamped = Math.max(0, Math.min(currentIndex, tokens.length - 1));
  const currentSentenceStart = tokens[clamped].sentenceStartIndex;

  for (let i = clamped + 1; i < tokens.length; i++) {
    if (tokens[i].sentenceStartIndex > currentSentenceStart) {
      return tokens[i].sentenceStartIndex;
    }
  }
  return tokens.length - 1;
}

export function estimateRemainingMinutes(
  remainingWords: number,
  wpm: number,
  smartPacing: boolean,
): number {
  if (remainingWords <= 0) return 0;
  const effectiveWpm = smartPacing ? wpm * 0.86 : wpm;
  return remainingWords / Math.max(60, effectiveWpm);
}

export function formatReadingTime(minutes: number, lang: 'ru' | 'en' = 'ru'): string {
  if (minutes <= 0) return lang === 'en' ? 'done' : 'готово';
  if (minutes < 1) return lang === 'en' ? '< 1 min' : '< 1 мин';
  const totalMin = Math.round(minutes);
  if (totalMin < 60) return lang === 'en' ? `${totalMin} min` : `${totalMin} мин`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (lang === 'en') return m === 0 ? `${h} h` : `${h} h ${m} m`;
  return m === 0 ? `${h} ч` : `${h} ч ${m} мин`;
}
