import type { LanguageId, ParsedDocumentInput } from '../types/models';

export function createWelcomeSampleDocument(lang: LanguageId = 'ru'): ParsedDocumentInput {
  if (lang === 'en') {
    const paragraphs = [
      'Welcome to dotReader — a minimalist reader where your gaze rests on a single red dot.',
      'During traditional reading, your eyes spend up to eighty percent of their time not on comprehension, but on tiny jumps from one word to another and searching for the next line. This technique is called RSVP — Rapid Serial Visual Presentation.',
      'Notice the highlighted letter. It sits slightly left of center and stays locked on the reticle axis. In reading psychophysiology, this spot is called the Optimal Recognition Point: your brain grasps the whole word without moving your eyes.',
      'Unlike rigid metronome demos, dotReader respects the natural rhythm of text. Smart Pacing adds brief breathers at commas, slightly longer pauses at sentences and paragraphs, and smoothly scans complex terminology, years like 1978, and quoted phrases like "Smart Pacing".',
      'If a thought slips away for a second — just press the left arrow. The text rewinds a few words back, gives a short focus pause so your eyes settle, and gently ramps back up to your reading speed.',
      'Press Space to pause, and the full current paragraph softly fades in below the stage. You always see the surrounding context, can click any word to jump straight there, or press D to save an unfamiliar word into your personal dictionary.',
      'Try adjusting the speed on the fly with Up and Down arrows, open Settings in the top-right corner to switch themes or pick Lexend for English speed reading, and drop any FB2, EPUB, PDF, TXT file or article link onto the shelf. Happy reading!',
    ];

    return {
      title: 'How to read with dotReader',
      author: 'Quick start guide',
      sourceType: 'sample',
      sourceLabel: 'Built-in guide',
      paragraphs,
      chapters: [
        { title: 'The red dot principle', startParagraphIndex: 0, startWordIndex: 0 },
        { title: 'Smart rhythm & scanning', startParagraphIndex: 3, startWordIndex: 0 },
        { title: 'Controls & tips', startParagraphIndex: 5, startWordIndex: 0 },
      ],
    };
  }

  const paragraphs = [
    'Добро пожаловать в dotReader — минималистичную читалку, в которой взгляд отдыхает на одной красной точке.',
    'При обычном чтении глаза тратят до восьмидесяти процентов времени не на понимание смысла, а на микроскопические перескоки с одного слова на другое и поиск начала следующей строки. Эта техника называется RSVP — быстрая последовательная визуальная подача.',
    'Обратите внимание на выделенную букву. Она расположена чуть левее центра и намертво закреплена на оси прицела. В психофизиологии чтения эту позицию называют точкой оптимального распознавания: мозг схватывает слово целиком, даже не сдвигая взгляд.',
    'В отличие от роликов с жёстким метрономом, dotReader бережно относится к ритму текста. Включённый «Умный ритм» автоматически делает короткую передышку на запятых, чуть длиннее — в конце предложений и абзацев, а сложные длинные слова и даты вроде 1978 года помогает прочитать плавным проходом.',
    'Если мысль на мгновение ускользнула — просто нажмите стрелку влево. Текст отмотается на несколько слов назад, даст короткую паузу, чтобы вы снова поймали фокус, и плавно разгонится обратно до выбранного темпа.',
    'А если нажать пробел и поставить чтение на паузу, под строкой мягко проявится весь текущий абзац. Вы всегда видите контекст, можете кликнуть на любое слово, чтобы продолжить прямо с него, или нажать клавишу D, чтобы сохранить незнакомое слово в личный словарь.',
    'Попробуйте прямо сейчас менять скорость стрелками вверх и вниз, откройте панель настроек справа сверху, чтобы переключить тему на «Ночь» или подобрать шрифт, и перетащите на полку любую книгу в формате FB2, EPUB, PDF или ссылку на статью. Приятного чтения!',
  ];

  return {
    title: 'Как читать с dotReader',
    author: 'Стартовое знакомство',
    sourceType: 'sample',
    sourceLabel: 'Встроенный гид',
    paragraphs,
    chapters: [
      { title: 'Принцип красной точки', startParagraphIndex: 0, startWordIndex: 0 },
      { title: 'Умный ритм и проход', startParagraphIndex: 3, startWordIndex: 0 },
      { title: 'Управление и советы', startParagraphIndex: 5, startWordIndex: 0 },
    ],
  };
}
