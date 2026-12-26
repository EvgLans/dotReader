export interface OrpParts {
  before: string;
  orp: string;
  after: string;
  orpIndex: number;
  coreLength: number;
}

const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;

/**
 * Вычисляет Optimal Recognition Point (ORP) по классической схеме
 * с левым смещением, игнорируя внешние кавычки и знаки препинания.
 */
export function computeOrp(word: string): OrpParts {
  const chars = Array.from(word);
  if (chars.length === 0) {
    return { before: '', orp: '', after: '', orpIndex: 0, coreLength: 0 };
  }

  let firstIdx = -1;
  let lastIdx = -1;
  for (let i = 0; i < chars.length; i++) {
    if (LETTER_OR_DIGIT.test(chars[i])) {
      if (firstIdx === -1) firstIdx = i;
      lastIdx = i;
    }
  }

  // Если слово состоит только из знаков (например, "—" или "...")
  if (firstIdx === -1) {
    const mid = Math.floor(chars.length / 2);
    return {
      before: chars.slice(0, mid).join(''),
      orp: chars[mid] ?? '',
      after: chars.slice(mid + 1).join(''),
      orpIndex: mid,
      coreLength: chars.length,
    };
  }

  const coreLength = lastIdx - firstIdx + 1;
  let offset: number;
  if (coreLength <= 1) {
    offset = 0;
  } else if (coreLength <= 5) {
    offset = 1;
  } else if (coreLength <= 9) {
    offset = 2;
  } else if (coreLength <= 13) {
    offset = 3;
  } else {
    offset = 4;
  }

  let orpIndex = Math.min(firstIdx + offset, lastIdx);

  // Если попали на внутренний дефис/апостроф — сдвигаемся к ближайшей букве
  if (!LETTER_OR_DIGIT.test(chars[orpIndex])) {
    if (orpIndex + 1 <= lastIdx && LETTER_OR_DIGIT.test(chars[orpIndex + 1])) {
      orpIndex += 1;
    } else if (orpIndex - 1 >= firstIdx && LETTER_OR_DIGIT.test(chars[orpIndex - 1])) {
      orpIndex -= 1;
    }
  }

  return {
    before: chars.slice(0, orpIndex).join(''),
    orp: chars[orpIndex] ?? '',
    after: chars.slice(orpIndex + 1).join(''),
    orpIndex,
    coreLength,
  };
}
