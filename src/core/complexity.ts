/**
 * Быстрый оффлайн-анализатор терминологической и когнитивной сложности слов.
 * Выявляет научные, философские, психологические, медицинские, технические термины,
 * аббревиатуры, года, вставки чужого алфавита, слова в кавычках, имена и редкие слова.
 */

const CYRILLIC_RE = /[а-яё]/i;
const LATIN_RE = /[a-z]/i;
const ACRONYM_RE = /^(?:[А-ЯЁ]{2,}|[A-Z]{2,})(?:[-/][А-ЯЁA-Z0-9]+)*$/;
const ALPHANUM_CODE_RE = /(?:\p{L}\d|\d\p{L})/u;
const YEAR_RE =
  /^(?:1[0-9]{3}|20[0-9]{2})(?:[-–—](?:1[0-9]{3}|20[0-9]{2}|[а-яёa-z]{1,3}))?$/i;

const COMMON_EVERYDAY_STEMS = new Set([
  'телефон',
  'фотогра',
  'электри',
  'конфет',
  'портфел',
  'кофейн',
  'официан',
  'светофо',
  'экономи',
  'экзамен',
  'экскурс',
  'информа',
  'историч',
  'практич',
  'техниче',
  'обычно',
  'совершен',
  'человеч',
  'интерес',
  'внимани',
  'пониман',
  'приложе',
  'предлож',
  'продолж',
  'начинае',
  'получае',
  'оказыва',
  'находит',
  'происхо',
  'чувству',
  'здравст',
  'пожалуй',
  'спасиб',
  'конечно',
  'вообще',
  'сегодня',
  'поэтому',
  'который',
  'которая',
  'которое',
  'которые',
  'несколь',
  'каждый',
  'собстве',
  'государ',
  'обществ',
  'различн',
  'возможн',
  'необход',
  'особенн',
]);

const RU_TERM_PREFIX_RE =
  /^(?:анти|гипер|гипо|интер|интра|контр|квази|мета|микро|макро|моно|мульти|нео|орто|пара|поли|пост|прото|псевдо|психо|нейро|социо|транс|ультра|экстра|эпи|гетеро|гомо|дихо|экзист|когнит|детерм|диалект|герменевт|онтолог|феномен|амбивал|сублим|рефлекс|парадигм|синерг|энтроп|эврист|имманент|деконстр|антропо|крипто|кибер|алгоритм|асинхрон|полиморф|инкапсул|рекурс|эмерджент|депривац|диссонанс|фрустрац|прокрастин|интроспек|абстракц|аксиомат|эмпирич|категориал|концептуал|дискурс|симулякр|солипсиз|редукц|интенцион|гештальт|катарсис|компульс|коморбид|эндоген|экзоген|гомеостаз|метаболиз|корреляц|интерпол|экстрапол|асимптот|стохаст|эвфемиз)/i;

const RU_TERM_SUFFIX_RE =
  /(?:логи[яиюей]|графи[яиюей]|метри[яиюей]|пати[яиюей]|фоби[яиюей]|фили[яиюей]|крати[яиюей]|номи[яиюей]|генез[ауео]?|морфизм|морфн|тропи[яию]|скопи[яию]|терапи[яиюей]|лизаци[яиюей]|фикаци[яиюей]|изаци[яиюей]|изм(?:а|у|е|ом|ов)?|истик[аиуео]|истичн(?:ый|ая|ое|ые|ую|ого|ому|ым|ых|ой)|истическ(?:ий|ая|ое|ие|ую|ого|ому|им|их)|эктоми[яи]|пластик[аи]|энцефал|псих[ои]|оид(?:а|у|ы|ов|ный|ная)?|ическ(?:ий|ая|ое|ие|ого|ому|им|их|ую)|абельн|ированн|циональн)$/i;

const EN_TERM_PREFIX_RE =
  /^(?:neuro|psycho|meta|pseudo|quasi|epistem|ontolog|phenomen|paradigm|heurist|dialect|ambival|transcend|determin|cognit|sublim|synerg|entrop|async|polymorph|encapsul|hyper|hypo|intra|inter|proto|hetero|homo|deconstr|anthropo|crypto|algorithm|emergen|dissonan|frustrat|procrastin|introspec|axiom|empiric|hermeneut|solips|reduct|intentional|gestalt|cathars|compuls|comorbid|homeostas|correlat|stochast)/i;

const EN_TERM_SUFFIX_RE =
  /(?:ology|ography|metry|pathy|phobia|cracy|nomy|genesis|morphism|therapy|ization|ification|ism|istic|tomy|scopy|centric|dynamic|kinetic|metric|morphic|tropic|lysis|stasis|gnosis)$/i;

const RU_HEAVY_CLUSTER_RE =
  /(?:нсц|ктр|нгв|пст|мбл|нкт|мпт|ркт|фтр|хтр|вств|здн|нтств|рств|кспл|нстр)/i;

export interface ComplexityOptions {
  complexWordMinLength: number;
  complexWordLevel: 1 | 2;
}

export const DEFAULT_COMPLEXITY_OPTIONS: ComplexityOptions = {
  complexWordMinLength: 14,
  complexWordLevel: 2,
};

export function stripEdgePunctuation(word: string): string {
  return word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
}

export function getRoughStem(cleanWord: string): string {
  const lower = cleanWord.toLowerCase().replace(/ё/g, 'е');
  return lower.length <= 7 ? lower : lower.slice(0, 7);
}

export interface DocumentLexiconStats {
  dominantScript: 'cyrillic' | 'latin' | 'mixed';
  stemCounts: Map<string, number>;
  totalLongWords: number;
}

export function buildDocumentLexiconStats(rawWords: string[]): DocumentLexiconStats {
  let cyrCount = 0;
  let latCount = 0;
  let totalLongWords = 0;
  const stemCounts = new Map<string, number>();

  for (const w of rawWords) {
    const clean = stripEdgePunctuation(w);
    if (!clean) continue;

    if (CYRILLIC_RE.test(clean)) cyrCount++;
    else if (LATIN_RE.test(clean)) latCount++;

    if (clean.length >= 7) {
      totalLongWords++;
      const stem = getRoughStem(clean);
      stemCounts.set(stem, (stemCounts.get(stem) ?? 0) + 1);
    }
  }

  let dominantScript: 'cyrillic' | 'latin' | 'mixed' = 'mixed';
  const totalScript = cyrCount + latCount;
  if (totalScript > 0) {
    if (cyrCount / totalScript >= 0.72) dominantScript = 'cyrillic';
    else if (latCount / totalScript >= 0.72) dominantScript = 'latin';
  }

  return { dominantScript, stemCounts, totalLongWords };
}

export interface WordComplexityResult {
  complexity: 0 | 1 | 2;
  isFirstOccurrence: boolean;
  isAcronym: boolean;
  isYear: boolean;
}

export function evaluateWordComplexity(
  rawWord: string,
  stats: DocumentLexiconStats,
  seenStems: Set<string>,
  opts: ComplexityOptions = DEFAULT_COMPLEXITY_OPTIONS,
  flags?: { isQuoted?: boolean; isProperName?: boolean },
): WordComplexityResult {
  const clean = stripEdgePunctuation(rawWord);
  if (!clean) {
    return { complexity: 0, isFirstOccurrence: false, isAcronym: false, isYear: false };
  }

  const isYear = YEAR_RE.test(clean);
  const isAcronym =
    !isYear &&
    !flags?.isProperName &&
    ACRONYM_RE.test(clean) &&
    clean.length >= 2 &&
    clean.length <= 10;

  if (isYear) {
    const stem = `yr:${clean}`;
    const isFirstOccurrence = !seenStems.has(stem);
    seenStems.add(stem);
    return { complexity: 2, isFirstOccurrence, isAcronym: false, isYear: true };
  }

  if (flags?.isQuoted || flags?.isProperName) {
    const stem = `grp:${clean.toLowerCase()}`;
    const isFirstOccurrence = !seenStems.has(stem);
    seenStems.add(stem);
    return { complexity: 2, isFirstOccurrence, isAcronym: false, isYear: false };
  }

  if (!isAcronym && clean.length <= 2) {
    return { complexity: 0, isFirstOccurrence: false, isAcronym: false, isYear: false };
  }

  const stem = isAcronym
    ? `acr:${clean.toLowerCase()}`
    : clean.length >= 7
      ? getRoughStem(clean)
      : '';
  const isFirstOccurrence = stem ? !seenStems.has(stem) : false;
  if (stem) seenStems.add(stem);

  if (!isAcronym && stem && COMMON_EVERYDAY_STEMS.has(stem)) {
    return { complexity: 0, isFirstOccurrence, isAcronym: false, isYear: false };
  }

  let score = 0;

  // 1. Аббревиатуры (КПТ, ЦНС, RSVP, EBITDA, HTTP)
  if (isAcronym) {
    score += 2.2;
  } else if (ALPHANUM_CODE_RE.test(clean)) {
    score += 1.2;
  }

  // 2. Вставка чужого алфавита
  const hasCyr = CYRILLIC_RE.test(clean);
  const hasLat = LATIN_RE.test(clean);
  if (
    (stats.dominantScript === 'cyrillic' && hasLat && !hasCyr && clean.length >= 3) ||
    (stats.dominantScript === 'latin' && hasCyr && !hasLat && clean.length >= 3) ||
    (hasCyr && hasLat)
  ) {
    score += 1.4;
  }

  // 3. Морфология научных / философских / психологических / IT терминов
  if (hasCyr) {
    if (clean.length >= 6 && RU_TERM_PREFIX_RE.test(clean)) {
      score += 1.7;
    }
    if (clean.length >= 7 && RU_TERM_SUFFIX_RE.test(clean)) {
      score += 1.3;
    }
    if (clean.length >= 8 && /[фэ]/i.test(clean)) {
      score += 0.9;
    }
    if (clean.length >= 9 && RU_HEAVY_CLUSTER_RE.test(clean)) {
      score += 0.7;
    }
  } else if (hasLat) {
    if (clean.length >= 6 && EN_TERM_PREFIX_RE.test(clean)) {
      score += 1.7;
    }
    if (clean.length >= 8 && EN_TERM_SUFFIX_RE.test(clean)) {
      score += 1.3;
    }
  }

  // 4. Сложные дефисные составные термины
  if (clean.includes('-') && clean.length >= 10) {
    score += 1.0;
  }

  // 5. Настраиваемый порог длины сложного слова + присваиваемый уровень сложности
  const minLen = Math.max(8, Math.min(20, opts.complexWordMinLength));
  if (clean.length >= minLen) {
    const freq = stem ? (stats.stemCounts.get(stem) ?? 1) : 1;
    if (opts.complexWordLevel === 2) {
      score += freq <= 3 ? 2.0 : 1.3;
    } else {
      score += 1.1;
    }
  } else if (clean.length >= minLen - 2 && clean.length >= 10) {
    const freq = stem ? (stats.stemCounts.get(stem) ?? 1) : 1;
    if (freq <= 2) {
      score += 0.95;
    }
  }

  // 6. Контекстная адаптация для частых повторов
  if (score >= 1 && stem && !isFirstOccurrence) {
    const freq = stats.stemCounts.get(stem) ?? 1;
    if (freq >= 6) {
      score *= 0.75;
    }
  }

  let complexity: 0 | 1 | 2 = 0;
  if (score >= 1.85) {
    complexity = 2;
  } else if (score >= 0.95) {
    complexity = 1;
  }

  return { complexity, isFirstOccurrence, isAcronym, isYear: false };
}
