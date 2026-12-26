import type { LanguageId, SourceType } from '../types/models';

export interface Translations {
  // TitleBar
  shelf: string;
  backToShelfHint: string;
  dictionaryTitle: string;
  settingsTitle: string;
  updateTo: (v: string) => string;
  updateInstallHint: string;
  minimize: string;
  maximize: string;
  restore: string;
  exitFullscreen: string;
  close: string;
  undefinedWordsHint: (n: number) => string;

  // Library
  libraryHeading: string;
  librarySubtitle: string;
  urlPlaceholder: string;
  loadArticle: string;
  loading: string;
  openBook: string;
  fromClipboard: string;
  fromClipboardHint: string;
  pasteText: string;
  hideInput: string;
  titleOptionalPlaceholder: string;
  pasteTextareaPlaceholder: string;
  waitingForText: string;
  wordsCount: (n: number) => string;
  cancel: string;
  readBtn: string;
  onShelf: (n: number) => string;
  deleteConfirm: string;
  deleteFromShelf: string;
  dropTitle: string;
  dropSubtitle: string;
  badges: Record<SourceType, string>;
  calibrationTitle: string;
  calibrationSubtitle: string;
  calibrationBadge: string;
  calibrationStart: string;
  calibrationRecord: (wpm: number) => string;
  errOpenFile: string;
  errLoadArticle: string;
  errClipboardEmpty: string;
  errAddText: string;
  deletedFromShelf: string;
  addedFiles: (n: number) => string;

  // Reader & Stage
  wpmLabel: (wpm: number, ramp: boolean) => string;
  focusing: string;
  inDictionary: string;
  addToDictionary: string;
  addToDictionaryHint: string;
  addedToDictionaryToast: (w: string) => string;
  contextHeading: string;
  contextHint: string;
  bookmarkSaved: string;
  bookmarkRemoved: string;
  jumpToStartToast: string;
  jumpToEndToast: string;
  btnJumpStart: string;
  btnPrevSentence: string;
  btnRewindWords: (n: number) => string;
  btnPlayPause: string;
  btnForwardWords: (n: number) => string;
  btnNextSentence: string;
  btnJumpEnd: string;
  btnWpmHint: string;
  btnSlower: string;
  btnFaster: string;
  btnBookmark: string;
  btnToc: string;
  btnFullscreen: string;
  timeDone: string;
  timeLessMin: string;
  timeMin: (m: number) => string;
  timeHourMin: (h: number, m: number) => string;

  // TOC & Bookmarks Drawer
  navTitle: string;
  chaptersTab: (n: number) => string;
  bookmarksTab: (n: number) => string;
  noChapters: string;
  noBookmarksPrefix: string;
  noBookmarksSuffix: string;
  deleteBookmarkHint: string;

  // Dictionary
  categoriesLabel: string;
  newFolderHint: string;
  folderNamePlaceholder: string;
  ok: string;
  allWords: string;
  withoutDefinition: string;
  withoutFolder: string;
  deleteFolderHint: string;
  dictSubtitle: string;
  copyMd: string;
  copyMdHint: string;
  dictSearchPlaceholder: string;
  dictAddPlaceholder: string;
  add: string;
  dictEmptyAll: string;
  dictEmptyFilter: string;
  fromSource: (title: string) => string;
  createNewFolderOption: string;
  lookupBtn: string;
  lookupBtnHint: string;
  googleBtn: string;
  googleBtnHint: string;
  deleteWordHint: string;
  defPlaceholder: string;
  defLoadedToast: (src?: string) => string;
  defNotFoundToast: string;
  wordDeletedToast: string;
  folderCreatedToast: (name: string) => string;
  folderDeletedToast: string;
  copiedWordsToast: (n: number) => string;
  deleteFolderModalTitle: string;
  deleteFolderModalBody: (name: string) => string;
  deleteConfirmBtn: string;
  createFolderModalTitle: string;
  createFolderModalBody: string;
  createBtn: string;

  // Settings
  secLanguage: string;
  secAppearance: string;
  themePaper: string;
  themeNight: string;
  themeSnow: string;
  secReticle: string;
  reticleDotTicks: string;
  reticleDot: string;
  reticleTicks: string;
  reticleMinimal: string;
  secTypography: string;
  fontSubLiterata: string;
  fontSubPlex: string;
  fontSubAndika: string;
  fontSubJetbrains: string;
  fontSubLexend: string;
  wordSize: string;
  secRhythm: string;
  readingSpeed: string;
  wpmUnitFull: string;
  smartPacingTitle: string;
  smartPacingDesc: string;
  complexTermsTitle: string;
  termModeOff: string;
  termModeOffDesc: string;
  termModeSlow: string;
  termModeSlowDesc: string;
  termModeScan: string;
  termModeScanDesc: string;
  termDelayLabel: string;
  advancedScanTitle: string;
  scanDurationLabel: string;
  complexMinLenLabel: string;
  lettersUnit: (n: number) => string;
  complexLevelLabel: string;
  complexLevel1: string;
  complexLevel2: string;
  scanYearsLabel: string;
  scanQuotesLabel: string;
  scanNamesLabel: string;
  scanAcronymsLabel: string;
  rampResumeTitle: string;
  rampResumeDesc: string;
  contextOnPauseTitle: string;
  contextOnPauseDesc: string;
  rewindStepLabel: string;
  wordsShort: (n: number) => string;
  rewindPauseLabel: string;
  msUnit: string;
  secTraining: string;
  trainingTitle: string;
  trainingDesc: (n: number) => string;
  targetSpeedLabel: string;
  stepAddLabel: string;
  secUpdates: string;
  updateDevMsg: string;
  updateCheckingMsg: string;
  updateAvailableMsg: (v?: string) => string;
  updateDownloadingMsg: (v: string | undefined, p: number) => string;
  updateDownloadedMsg: (v?: string) => string;
  updateLatestMsg: string;
  updateErrorFallback: string;
  updateIdleMsg: string;
  restartBtn: string;
  checkBtn: string;
  checkOnStartup: string;
  secHotkeys: string;
  hkPlayPause: string;
  hkRewind: string;
  hkSentence: string;
  hkStartEnd: string;
  hkSpeed: string;
  hkDict: string;
  hkBookmark: string;
  hkToc: string;
  hkFullscreen: string;
  resetDefaultsBtn: string;
  resetModalTitle: string;
  resetModalBody: string;
  resetConfirmBtn: string;
  resetDoneToast: string;
  reopenOnboardingBtn: string;

  // Calibration Game
  calibStageIntro: string;
  calibStageRunning: string;
  calibIntroDesc: (min: number, max: number) => string;
  calibStartBtn: string;
  calibNewRecord: string;
  calibResultBadge: string;
  calibLimitUnit: string;
  calibExplanation: string;
  calibRecSpeed: string;
  calibRecPause: string;
  calibBestRecord: string;
  calibApplyBtn: (wpm: number) => string;
  calibRetryBtn: string;
  calibShelfBtn: string;
  calibAppliedToast: (wpm: number, pauseMs: number) => string;

  // Onboarding (4-step setup wizard)
  onbStepOf: (step: number, total: number) => string;
  onbHintAlwaysEditable: string;
  onbSkip: string;
  onbBack: string;
  onbNext: string;
  onbFinish: string;
  onbStep1Title: string;
  onbStep1Sub: string;
  onbStep2Title: string;
  onbStep2Sub: string;
  onbStep3Title: string;
  onbStep3Sub: string;
  onbStep4Title: string;
  onbStep4Sub: string;
  onbReplayDemo: string;
  onbFinalTitle: string;
  onbFinalSub: string;
  onbRunCalibration: string;
  onbOpenGuide: string;
  onbGoToShelf: string;
  onbPreviewWord: string;
  onbComplexDemoWord: string;
}

const ru: Translations = {
  shelf: 'Полка',
  backToShelfHint: 'Вернуться на полку (Esc)',
  dictionaryTitle: 'Личный словарь',
  settingsTitle: 'Настройки',
  updateTo: (v) => `Обновить до v${v}`,
  updateInstallHint: 'Перезапустить приложение для установки обновления',
  minimize: 'Свернуть',
  maximize: 'Развернуть',
  restore: 'Восстановить',
  exitFullscreen: 'Выйти из полноэкранного режима (F11)',
  close: 'Закрыть',
  undefinedWordsHint: (n) => `Слов без определения: ${n}`,

  libraryHeading: 'Библиотека',
  librarySubtitle: 'Вставьте ссылку, текст из буфера или перетащите книгу прямо сюда',
  urlPlaceholder: 'Вставьте ссылку на статью (например, habr.com/...)',
  loadArticle: 'Загрузить статью',
  loading: 'Загрузка…',
  openBook: 'Открыть книгу',
  fromClipboard: 'Из буфера обмена',
  fromClipboardHint: 'Автоматически распознаёт ссылку или текст в буфере и сразу открывает читалку',
  pasteText: 'Вставить текст',
  hideInput: 'Скрыть ввод',
  titleOptionalPlaceholder: 'Название (необязательно — определится автоматически)',
  pasteTextareaPlaceholder: 'Вставьте любой текст, конспект или главу книги…',
  waitingForText: 'Ожидание текста',
  wordsCount: (n) => `${n.toLocaleString('ru-RU')} слов`,
  cancel: 'Отмена',
  readBtn: 'Читать',
  onShelf: (n) => `На полке · ${n}`,
  deleteConfirm: 'Удалить?',
  deleteFromShelf: 'Удалить с полки',
  dropTitle: 'Отпустите, чтобы добавить в dotReader',
  dropSubtitle: 'Поддерживаются FB2, FB2.ZIP, EPUB, PDF, TXT и Markdown',
  badges: {
    sample: 'ГИД',
    paste: 'ТЕКСТ',
    url: 'URL',
    fb2: 'FB2',
    epub: 'EPUB',
    txt: 'TXT',
    pdf: 'PDF',
  },
  calibrationTitle: 'Тест скорости и калибровка',
  calibrationSubtitle: 'Калибровка темпа · мини-игра',
  calibrationBadge: 'ТЕСТ',
  calibrationStart: 'Начать',
  calibrationRecord: (wpm) => `Рекорд: ${wpm}`,
  errOpenFile: 'Не удалось открыть файл',
  errLoadArticle: 'Не удалось загрузить статью',
  errClipboardEmpty: 'В буфере обмена нет текста',
  errAddText: 'Не удалось добавить текст',
  deletedFromShelf: 'Удалено с полки',
  addedFiles: (n) => `Добавлено файлов: ${n}`,

  wpmLabel: (wpm, ramp) => `${wpm} слов/мин${ramp ? ' · разгон' : ''}`,
  focusing: 'фокус…',
  inDictionary: 'В словаре',
  addToDictionary: 'В словарь',
  addToDictionaryHint: 'Добавить текущее слово в личный словарь (D)',
  addedToDictionaryToast: (w) => `«${w}» добавлено в словарь`,
  contextHeading: 'Контекст абзаца',
  contextHint: 'Нажмите на слово, чтобы перейти',
  bookmarkSaved: 'Закладка сохранена',
  bookmarkRemoved: 'Закладка удалена',
  jumpToStartToast: 'В начало текста',
  jumpToEndToast: 'В конец текста',
  btnJumpStart: 'В самое начало (Home)',
  btnPrevSentence: 'Начало предложения (Shift + ←)',
  btnRewindWords: (n) => `Назад на ${n} слов (←)`,
  btnPlayPause: 'Пауза / Старт (Space)',
  btnForwardWords: (n) => `Вперёд на ${n} слов (→)`,
  btnNextSentence: 'Следующее предложение (Shift + →)',
  btnJumpEnd: 'В самый конец (End)',
  btnWpmHint: 'Скорость чтения (↑ / ↓)',
  btnSlower: 'Медленнее',
  btnFaster: 'Быстрее',
  btnBookmark: 'Закладка (B)',
  btnToc: 'Оглавление и закладки (T)',
  btnFullscreen: 'Полноэкранный режим (F)',
  timeDone: 'готово',
  timeLessMin: '< 1 мин',
  timeMin: (m) => `${m} мин`,
  timeHourMin: (h, m) => (m === 0 ? `${h} ч` : `${h} ч ${m} мин`),

  navTitle: 'Навигация',
  chaptersTab: (n) => `Главы (${n})`,
  bookmarksTab: (n) => `Закладки (${n})`,
  noChapters: 'В этом тексте нет разбивки на главы.',
  noBookmarksPrefix: 'Закладок пока нет. Нажмите',
  noBookmarksSuffix: 'во время чтения, чтобы отметить место.',
  deleteBookmarkHint: 'Удалить закладку',

  categoriesLabel: 'Категории',
  newFolderHint: 'Новая папка',
  folderNamePlaceholder: 'Название папки…',
  ok: 'Ок',
  allWords: 'Все слова',
  withoutDefinition: 'Без определения',
  withoutFolder: 'Без папки',
  deleteFolderHint: 'Удалить папку',
  dictSubtitle: 'Добавляйте непонятные слова на паузе клавишей D — здесь можно быстро подтянуть определение',
  copyMd: 'Копировать MD',
  copyMdHint: 'Скопировать текущий список в Markdown',
  dictSearchPlaceholder: 'Поиск по словам, определениям и контексту…',
  dictAddPlaceholder: 'Добавить слово вручную…',
  add: 'Добавить',
  dictEmptyAll: 'Словарь пока пуст. Во время чтения нажмите паузу и кнопку «В словарь» (или клавишу D).',
  dictEmptyFilter: 'По выбранному фильтру слов не найдено.',
  fromSource: (title) => `из «${title}»`,
  createNewFolderOption: '+ Создать новую папку…',
  lookupBtn: 'Определение',
  lookupBtnHint: 'Найти определение онлайн (Википедия / Викисловарь) и подставить сюда',
  googleBtn: 'Google',
  googleBtnHint: 'Открыть поиск значения в Google',
  deleteWordHint: 'Удалить слово',
  defPlaceholder: 'Нажмите «Определение», чтобы подставить значение автоматически, или впишите своё…',
  defLoadedToast: (src) => `Определение подгружено (${src ?? 'онлайн'})`,
  defNotFoundToast: 'Определение не найдено — попробуйте Google',
  wordDeletedToast: 'Слово удалено',
  folderCreatedToast: (name) => `Папка «${name}» создана`,
  folderDeletedToast: 'Папка удалена',
  copiedWordsToast: (n) => `Скопировано слов: ${n}`,
  deleteFolderModalTitle: 'Удалить папку?',
  deleteFolderModalBody: (name) =>
    `Вы действительно хотите удалить папку «${name}»? Слова внутри неё не пропадут и перенесутся в раздел «Без папки».`,
  deleteConfirmBtn: 'Удалить',
  createFolderModalTitle: 'Новая папка в словаре',
  createFolderModalBody: 'Введите название категории — слово будет сразу перенесено в неё.',
  createBtn: 'Создать',

  secLanguage: 'Язык интерфейса',
  secAppearance: 'Оформление',
  themePaper: 'Бумага',
  themeNight: 'Ночь',
  themeSnow: 'Свет',
  secReticle: 'Фокус-прицел',
  reticleDotTicks: 'Точка и риски',
  reticleDot: 'Только точка',
  reticleTicks: 'Только риски',
  reticleMinimal: 'Чистый',
  secTypography: 'Типографика для RSVP',
  fontSubLiterata: 'Книжный',
  fontSubPlex: 'Для скорости',
  fontSubAndika: 'Макс. чёткость',
  fontSubJetbrains: 'Ровный ритм',
  fontSubLexend: 'EN · скорость',
  wordSize: 'Размер слова',
  secRhythm: 'Ритм и перемотка',
  readingSpeed: 'Скорость чтения',
  wpmUnitFull: 'слов/мин',
  smartPacingTitle: 'Умный ритм',
  smartPacingDesc: 'Микропаузы на запятых, точках, абзацах и длинных словах',
  complexTermsTitle: 'Сложные слова и термины',
  termModeOff: 'Выкл',
  termModeOffDesc: 'Сложные слова читаются в общем ритме без дополнительной паузы.',
  termModeSlow: 'Замедление',
  termModeSlowDesc: 'Даёт больше времени на термины, аббревиатуры, года, кавычки и имена.',
  termModeScan: 'Проход',
  termModeScanDesc: 'На сложных словах точка плавно ведёт взгляд слева направо и возвращает фокус в центр.',
  termDelayLabel: 'Запас времени на терминах',
  advancedScanTitle: 'Расширенные настройки прохода',
  scanDurationLabel: 'Длительность самого прохода',
  complexMinLenLabel: 'Сложное слово — от скольких букв',
  lettersUnit: (n) => `${n} букв`,
  complexLevelLabel: 'Уровень сложности длинных слов',
  complexLevel1: 'Умеренный (пауза)',
  complexLevel2: 'Высокий (проход)',
  scanYearsLabel: 'Года (например, 1978)',
  scanQuotesLabel: 'Слова и фразы в кавычках',
  scanNamesLabel: 'Имена и фамилии вместе',
  scanAcronymsLabel: 'Аббревиатуры (RSVP, КПТ)',
  rampResumeTitle: 'Плавный разгон после паузы',
  rampResumeDesc: 'Первые 4 слова идут мягче, чтобы глаза поймали темп',
  contextOnPauseTitle: 'Контекст абзаца на паузе',
  contextOnPauseDesc: 'Показывает текущий абзац с кликабельными словами',
  rewindStepLabel: 'Шаг перемотки стрелками ← / →',
  wordsShort: (n) => `${n} слов`,
  rewindPauseLabel: 'Пауза фокусировки при отмотке',
  msUnit: 'мс',
  secTraining: 'Тренировка скорости',
  trainingTitle: 'Режим «Разгон»',
  trainingDesc: (n) => `Постепенно ускоряет темп каждые ${n} слов`,
  targetSpeedLabel: 'Целевая скорость',
  stepAddLabel: 'Прибавлять по',
  secUpdates: 'Обновления (GitHub)',
  updateDevMsg: 'Автообновление через GitHub Releases активно в установленной версии приложения.',
  updateCheckingMsg: 'Проверка наличия новых версий на GitHub…',
  updateAvailableMsg: (v) => `Найдена версия v${v ?? ''}. Загрузка обновления в фоне…`,
  updateDownloadingMsg: (v, p) => `Скачивание v${v ?? ''} — ${p}%`,
  updateDownloadedMsg: (v) => `Версия v${v ?? ''} скачана и готова к установке.`,
  updateLatestMsg: 'Установлена последняя актуальная версия.',
  updateErrorFallback: 'Не удалось связаться с GitHub Releases.',
  updateIdleMsg: 'Обновления автоматически проверяются при запуске.',
  restartBtn: 'Перезапустить',
  checkBtn: 'Проверить',
  checkOnStartup: 'Проверять при запуске',
  secHotkeys: 'Клавиши в читалке',
  hkPlayPause: 'Пауза / старт',
  hkRewind: 'Отмотать назад / вперёд',
  hkSentence: 'Предыдущее / следующее предложение',
  hkStartEnd: 'В самое начало / в конец',
  hkSpeed: 'Скорость ±25 слов/мин',
  hkDict: 'Добавить слово в словарь',
  hkBookmark: 'Поставить закладку',
  hkToc: 'Оглавление и закладки',
  hkFullscreen: 'Полноэкранный режим',
  resetDefaultsBtn: 'Вернуть настройки по умолчанию',
  resetModalTitle: 'Сбросить настройки?',
  resetModalBody:
    'Все параметры чтения, оформления и прохода вернутся к оптимальным значениям по умолчанию. Ваша библиотека и словарь останутся нетронутыми.',
  resetConfirmBtn: 'Сбросить',
  resetDoneToast: 'Настройки возвращены по умолчанию',
  reopenOnboardingBtn: 'Открыть мастер настройки',

  calibStageIntro: 'КАЛИБРОВКА СКОРОСТИ',
  calibStageRunning: 'НАЖМИТЕ ПРОБЕЛ, КОГДА СТАНЕТ ТЯЖЕЛО',
  calibIntroDesc: (min, max) =>
    `Забег начинается со спокойных ${min} слов/мин и плавно разгоняется до ${max}. Удерживайте взгляд на красной точке и нажмите Space в тот момент, когда смысл начнёт ускользать — программа рассчитает оптимальный темп.`,
  calibStartBtn: 'Начать забег (Space)',
  calibNewRecord: 'Новый рекорд!',
  calibResultBadge: 'Результат калибровки',
  calibLimitUnit: 'слов/мин — ваш предел',
  calibExplanation:
    'На предельной скорости можно держаться полминуты, а для комфортного чтения книг оптимально около 75% от порога — тогда текст читается быстро и без усталости.',
  calibRecSpeed: 'Рекомендуемый темп',
  calibRecPause: 'Пауза фокусировки',
  calibBestRecord: 'Лучший рекорд',
  calibApplyBtn: (wpm) => `Применить (${wpm} сл/м)`,
  calibRetryBtn: 'Ещё раз',
  calibShelfBtn: 'На полку',
  calibAppliedToast: (wpm, pauseMs) => `Применено: ${wpm} слов/мин · пауза ${pauseMs} мс`,

  onbStepOf: (step, total) => `Шаг ${step} из ${total}`,
  onbHintAlwaysEditable: 'Любой параметр можно изменить в любой момент в настройках',
  onbSkip: 'Пропустить',
  onbBack: 'Назад',
  onbNext: 'Далее',
  onbFinish: 'Готово',
  onbStep1Title: 'Выберите оформление',
  onbStep1Sub: 'Тёплая бумага для дневного чтения, глубокий графит для вечера или чистый белый фон.',
  onbStep2Title: 'Настройте фокус-прицел',
  onbStep2Sub: 'Красная точка и риски удерживают взгляд на опорной букве — выберите самый комфортный вид.',
  onbStep3Title: 'Подберите шрифт и размер',
  onbStep3Sub: 'Оптимальные шрифты для RSVP с открытыми формами букв, чтобы текст не сливался на скорости.',
  onbStep4Title: 'Как читать сложные слова?',
  onbStep4Sub:
    'Сравните вживую: мягкое замедление или плавный проход красной точкой слева направо с возвратом фокуса.',
  onbReplayDemo: 'Показать ещё раз',
  onbFinalTitle: 'Всё готово к чтению',
  onbFinalSub:
    'Пройдите короткий тест скорости, чтобы откалибровать комфортный темп, или откройте встроенный гид.',
  onbRunCalibration: 'Пройти тест скорости',
  onbOpenGuide: 'Прочитать гид',
  onbGoToShelf: 'Перейти на полку',
  onbPreviewWord: 'фокусировка',
  onbComplexDemoWord: 'трансцендентальный',
};

const en: Translations = {
  shelf: 'Shelf',
  backToShelfHint: 'Back to shelf (Esc)',
  dictionaryTitle: 'Personal dictionary',
  settingsTitle: 'Settings',
  updateTo: (v) => `Update to v${v}`,
  updateInstallHint: 'Restart the app to install the update',
  minimize: 'Minimize',
  maximize: 'Maximize',
  restore: 'Restore',
  exitFullscreen: 'Exit fullscreen (F11)',
  close: 'Close',
  undefinedWordsHint: (n) => `Words without definition: ${n}`,

  libraryHeading: 'Library',
  librarySubtitle: 'Paste an article link, clipboard text, or drop a book right here',
  urlPlaceholder: 'Paste an article URL (e.g. medium.com/...)',
  loadArticle: 'Load article',
  loading: 'Loading…',
  openBook: 'Open book',
  fromClipboard: 'From clipboard',
  fromClipboardHint: 'Automatically detects a URL or text in the clipboard and opens the reader',
  pasteText: 'Paste text',
  hideInput: 'Hide input',
  titleOptionalPlaceholder: 'Title (optional — detected automatically)',
  pasteTextareaPlaceholder: 'Paste any text, notes, or book chapter…',
  waitingForText: 'Waiting for text',
  wordsCount: (n) => `${n.toLocaleString('en-US')} words`,
  cancel: 'Cancel',
  readBtn: 'Read',
  onShelf: (n) => `On shelf · ${n}`,
  deleteConfirm: 'Delete?',
  deleteFromShelf: 'Remove from shelf',
  dropTitle: 'Drop files to add to dotReader',
  dropSubtitle: 'Supports FB2, FB2.ZIP, EPUB, PDF, TXT and Markdown',
  badges: {
    sample: 'GUIDE',
    paste: 'TEXT',
    url: 'URL',
    fb2: 'FB2',
    epub: 'EPUB',
    txt: 'TXT',
    pdf: 'PDF',
  },
  calibrationTitle: 'Speed test & calibration',
  calibrationSubtitle: 'Pace calibration · mini-game',
  calibrationBadge: 'TEST',
  calibrationStart: 'Start',
  calibrationRecord: (wpm) => `Best: ${wpm}`,
  errOpenFile: 'Failed to open file',
  errLoadArticle: 'Failed to load article',
  errClipboardEmpty: 'Clipboard is empty',
  errAddText: 'Failed to add text',
  deletedFromShelf: 'Removed from shelf',
  addedFiles: (n) => `Added files: ${n}`,

  wpmLabel: (wpm, ramp) => `${wpm} WPM${ramp ? ' · ramp' : ''}`,
  focusing: 'focus…',
  inDictionary: 'Saved',
  addToDictionary: 'Save word',
  addToDictionaryHint: 'Save current word to personal dictionary (D)',
  addedToDictionaryToast: (w) => `“${w}” added to dictionary`,
  contextHeading: 'Paragraph context',
  contextHint: 'Click any word to jump there',
  bookmarkSaved: 'Bookmark saved',
  bookmarkRemoved: 'Bookmark removed',
  jumpToStartToast: 'Jumped to start',
  jumpToEndToast: 'Jumped to end',
  btnJumpStart: 'Jump to start (Home)',
  btnPrevSentence: 'Start of sentence (Shift + ←)',
  btnRewindWords: (n) => `Back ${n} words (←)`,
  btnPlayPause: 'Play / Pause (Space)',
  btnForwardWords: (n) => `Forward ${n} words (→)`,
  btnNextSentence: 'Next sentence (Shift + →)',
  btnJumpEnd: 'Jump to end (End)',
  btnWpmHint: 'Reading speed (↑ / ↓)',
  btnSlower: 'Slower',
  btnFaster: 'Faster',
  btnBookmark: 'Bookmark (B)',
  btnToc: 'Contents & bookmarks (T)',
  btnFullscreen: 'Fullscreen mode (F)',
  timeDone: 'done',
  timeLessMin: '< 1 min',
  timeMin: (m) => `${m} min`,
  timeHourMin: (h, m) => (m === 0 ? `${h} h` : `${h} h ${m} m`),

  navTitle: 'Navigation',
  chaptersTab: (n) => `Chapters (${n})`,
  bookmarksTab: (n) => `Bookmarks (${n})`,
  noChapters: 'This document has no chapters.',
  noBookmarksPrefix: 'No bookmarks yet. Press',
  noBookmarksSuffix: 'while reading to mark your spot.',
  deleteBookmarkHint: 'Delete bookmark',

  categoriesLabel: 'Categories',
  newFolderHint: 'New folder',
  folderNamePlaceholder: 'Folder name…',
  ok: 'OK',
  allWords: 'All words',
  withoutDefinition: 'No definition',
  withoutFolder: 'Unfiled',
  deleteFolderHint: 'Delete folder',
  dictSubtitle: 'Press D while paused to save unfamiliar words — fetch definitions right here',
  copyMd: 'Copy MD',
  copyMdHint: 'Copy current list as Markdown',
  dictSearchPlaceholder: 'Search words, definitions, and context…',
  dictAddPlaceholder: 'Add a word manually…',
  add: 'Add',
  dictEmptyAll: 'Your dictionary is empty. Pause while reading and click “Save word” (or press D).',
  dictEmptyFilter: 'No words match the selected filter.',
  fromSource: (title) => `from “${title}”`,
  createNewFolderOption: '+ Create new folder…',
  lookupBtn: 'Define',
  lookupBtnHint: 'Look up definition online (Wikipedia / Dictionary) and insert it here',
  googleBtn: 'Google',
  googleBtnHint: 'Search meaning on Google',
  deleteWordHint: 'Delete word',
  defPlaceholder: 'Click “Define” to fetch automatically, or type your own note…',
  defLoadedToast: (src) => `Definition loaded (${src ?? 'online'})`,
  defNotFoundToast: 'Definition not found — try Google',
  wordDeletedToast: 'Word deleted',
  folderCreatedToast: (name) => `Folder “${name}” created`,
  folderDeletedToast: 'Folder deleted',
  copiedWordsToast: (n) => `Copied words: ${n}`,
  deleteFolderModalTitle: 'Delete folder?',
  deleteFolderModalBody: (name) =>
    `Are you sure you want to delete the folder “${name}”? Words inside will be kept under “Unfiled”.`,
  deleteConfirmBtn: 'Delete',
  createFolderModalTitle: 'New dictionary folder',
  createFolderModalBody: 'Enter a category name — the word will be moved there right away.',
  createBtn: 'Create',

  secLanguage: 'Interface language',
  secAppearance: 'Appearance',
  themePaper: 'Paper',
  themeNight: 'Night',
  themeSnow: 'Light',
  secReticle: 'Focus reticle',
  reticleDotTicks: 'Dot & ticks',
  reticleDot: 'Dot only',
  reticleTicks: 'Ticks only',
  reticleMinimal: 'Minimal',
  secTypography: 'RSVP typography',
  fontSubLiterata: 'Book serif',
  fontSubPlex: 'Clean speed',
  fontSubAndika: 'Max clarity',
  fontSubJetbrains: 'Steady mono',
  fontSubLexend: 'Best for EN',
  wordSize: 'Word size',
  secRhythm: 'Rhythm & rewind',
  readingSpeed: 'Reading speed',
  wpmUnitFull: 'WPM',
  smartPacingTitle: 'Smart pacing',
  smartPacingDesc: 'Micro-pauses at commas, periods, paragraphs, and long words',
  complexTermsTitle: 'Complex words & terms',
  termModeOff: 'Off',
  termModeOffDesc: 'Complex words follow the regular rhythm with no extra pause.',
  termModeSlow: 'Slowdown',
  termModeSlowDesc: 'Gives extra time on terminology, acronyms, years, quotes, and names.',
  termModeScan: 'Scan',
  termModeScanDesc: 'The red dot smoothly guides your gaze left-to-right across complex words and returns to center.',
  termDelayLabel: 'Extra time on complex words',
  advancedScanTitle: 'Advanced scan settings',
  scanDurationLabel: 'Scan sweep duration',
  complexMinLenLabel: 'Complex word minimum length',
  lettersUnit: (n) => `${n} chars`,
  complexLevelLabel: 'Long word complexity level',
  complexLevel1: 'Moderate (pause)',
  complexLevel2: 'High (scan)',
  scanYearsLabel: 'Years (e.g. 1978)',
  scanQuotesLabel: 'Quoted words & phrases',
  scanNamesLabel: 'First & last names together',
  scanAcronymsLabel: 'Acronyms (RSVP, API)',
  rampResumeTitle: 'Smooth ramp-up after pause',
  rampResumeDesc: 'First 4 words start gently so your eyes catch the pace',
  contextOnPauseTitle: 'Paragraph context on pause',
  contextOnPauseDesc: 'Reveals the current paragraph with clickable words',
  rewindStepLabel: 'Arrow rewind step (← / →)',
  wordsShort: (n) => `${n} words`,
  rewindPauseLabel: 'Focus pause after rewind',
  msUnit: 'ms',
  secTraining: 'Speed training',
  trainingTitle: 'Ramp mode',
  trainingDesc: (n) => `Gradually increases speed every ${n} words`,
  targetSpeedLabel: 'Target speed',
  stepAddLabel: 'Increase by',
  secUpdates: 'Updates (GitHub)',
  updateDevMsg: 'Automatic GitHub Releases updates are active in the installed release build.',
  updateCheckingMsg: 'Checking GitHub for new releases…',
  updateAvailableMsg: (v) => `Version v${v ?? ''} found. Downloading in background…`,
  updateDownloadingMsg: (v, p) => `Downloading v${v ?? ''} — ${p}%`,
  updateDownloadedMsg: (v) => `Version v${v ?? ''} is ready to install.`,
  updateLatestMsg: 'You are on the latest version.',
  updateErrorFallback: 'Could not reach GitHub Releases.',
  updateIdleMsg: 'Updates are checked automatically on startup.',
  restartBtn: 'Restart',
  checkBtn: 'Check',
  checkOnStartup: 'Check on startup',
  secHotkeys: 'Reader shortcuts',
  hkPlayPause: 'Play / Pause',
  hkRewind: 'Rewind / Forward',
  hkSentence: 'Previous / Next sentence',
  hkStartEnd: 'Jump to start / end',
  hkSpeed: 'Speed ±25 WPM',
  hkDict: 'Save word to dictionary',
  hkBookmark: 'Toggle bookmark',
  hkToc: 'Contents & bookmarks',
  hkFullscreen: 'Fullscreen mode',
  resetDefaultsBtn: 'Reset to default settings',
  resetModalTitle: 'Reset settings?',
  resetModalBody:
    'All reading, appearance, and scan settings will return to their optimal defaults. Your library and dictionary will not be affected.',
  resetConfirmBtn: 'Reset',
  resetDoneToast: 'Settings restored to defaults',
  reopenOnboardingBtn: 'Open setup wizard',

  calibStageIntro: 'SPEED CALIBRATION',
  calibStageRunning: 'PRESS SPACE WHEN IT GETS TOO FAST',
  calibIntroDesc: (min, max) =>
    `Starts at a calm ${min} WPM and smoothly accelerates up to ${max} WPM. Keep your eyes on the red dot and press Space the moment comprehension starts slipping — we will calculate your ideal reading pace.`,
  calibStartBtn: 'Start run (Space)',
  calibNewRecord: 'New record!',
  calibResultBadge: 'Calibration result',
  calibLimitUnit: 'WPM — your ceiling',
  calibExplanation:
    'Peak speed is great for a short sprint, while comfortable book reading works best around 75% of your limit — fast, smooth, and fatigue-free.',
  calibRecSpeed: 'Recommended pace',
  calibRecPause: 'Focus pause',
  calibBestRecord: 'Personal best',
  calibApplyBtn: (wpm) => `Apply (${wpm} WPM)`,
  calibRetryBtn: 'Try again',
  calibShelfBtn: 'Back to shelf',
  calibAppliedToast: (wpm, pauseMs) => `Applied: ${wpm} WPM · pause ${pauseMs} ms`,

  onbStepOf: (step, total) => `Step ${step} of ${total}`,
  onbHintAlwaysEditable: 'Every option can be changed anytime in Settings',
  onbSkip: 'Skip',
  onbBack: 'Back',
  onbNext: 'Next',
  onbFinish: 'Finish',
  onbStep1Title: 'Choose your appearance',
  onbStep1Sub: 'Warm archival paper for daytime, deep graphite for night, or crisp light.',
  onbStep2Title: 'Pick a focus reticle',
  onbStep2Sub: 'The red dot and ticks keep your eyes locked on the anchor letter.',
  onbStep3Title: 'Select font and size',
  onbStep3Sub: 'RSVP-tuned typefaces with open counters prevent visual crowding at high speeds.',
  onbStep4Title: 'How to handle complex words?',
  onbStep4Sub:
    'Compare live: gentle slowdown vs. smooth left-to-right red dot scan with focus return.',
  onbReplayDemo: 'Replay preview',
  onbFinalTitle: 'All set to read',
  onbFinalSub:
    'Take a quick speed calibration test to find your comfortable pace, or jump into the built-in guide.',
  onbRunCalibration: 'Take speed test',
  onbOpenGuide: 'Read the guide',
  onbGoToShelf: 'Go to shelf',
  onbPreviewWord: 'comprehension',
  onbComplexDemoWord: 'phenomenology',
};

export const TRANSLATIONS: Record<LanguageId, Translations> = { ru, en };

export function getT(lang: LanguageId): Translations {
  return TRANSLATIONS[lang] ?? ru;
}
