export type SourceType = 'sample' | 'paste' | 'url' | 'fb2' | 'epub' | 'txt' | 'pdf';

export type ThemeId = 'paper' | 'night' | 'snow';

export type LanguageId = 'ru' | 'en';

export type FontFamilyId = 'literata' | 'plex' | 'andika' | 'jetbrains' | 'lexend';

export type ReticleStyle = 'dot' | 'ticks' | 'dot-ticks' | 'minimal';

export type TermMode = 'off' | 'slow' | 'scan';

export interface Bookmark {
  id: string;
  wordIndex: number;
  label: string;
  excerpt: string;
  createdAt: number;
}

export interface Chapter {
  title: string;
  startParagraphIndex: number;
  startWordIndex: number;
}

export interface DocumentMeta {
  id: string;
  title: string;
  author?: string;
  sourceType: SourceType;
  sourceLabel?: string;
  totalWords: number;
  currentWordIndex: number;
  chapterCount: number;
  addedAt: number;
  lastReadAt: number;
  coverDataUrl?: string;
  bookmarks: Bookmark[];
}

export interface DocumentContent {
  id: string;
  paragraphs: string[];
  chapters: Chapter[];
}

export interface FullDocument {
  meta: DocumentMeta;
  content: DocumentContent;
}

export interface ParsedDocumentInput {
  title: string;
  author?: string;
  sourceType: SourceType;
  sourceLabel?: string;
  paragraphs: string[];
  chapters: Chapter[];
  coverDataUrl?: string;
  /** Если книга начинается с титула/содержания — индекс абзаца, с которого начинается основной текст */
  initialParagraphIndex?: number;
}

export interface DictionaryFolder {
  id: string;
  name: string;
  createdAt: number;
}

export interface DictionaryEntry {
  id: string;
  word: string;
  definition: string;
  context?: string;
  sourceTitle?: string;
  folderId: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface DictionaryData {
  folders: DictionaryFolder[];
  entries: DictionaryEntry[];
}

export interface AppSettings {
  language: LanguageId;
  onboardingCompleted: boolean;
  wpm: number;
  smartPacing: boolean;
  termMode: TermMode;
  termDelayScale: number;
  /** Множитель длительности самого скольжения в режиме «Проход» (0.6..2.0) */
  scanDurationScale: number;
  /** Минимальная длина слова (в буквах), при которой оно считается сложным (10..18) */
  complexWordMinLength: number;
  /** Уровень сложности, присваиваемый длинным словам (1 = замедление, 2 = замедление + проход) */
  complexWordLevel: 1 | 2;
  /** Делать проход по годам (например, 1978) */
  scanYears: boolean;
  /** Делать проход по словам и коротким фразам в кавычках */
  scanQuotes: boolean;
  /** Объединять имена и фамилии на одной строке и делать проход */
  scanNames: boolean;
  /** Делать проход по аббревиатурам (RSVP, КПТ) */
  scanAcronyms: boolean;
  rewindStep: number;
  rewindPauseMs: number;
  rampUpOnResume: boolean;
  trainingRampEnabled: boolean;
  trainingTargetWpm: number;
  trainingStepWords: number;
  trainingStepWpm: number;
  theme: ThemeId;
  fontFamily: FontFamilyId;
  fontSize: number;
  reticleStyle: ReticleStyle;
  showContextOnPause: boolean;
  autoCheckUpdates: boolean;
  /** Лучший результат калибровочной мини-игры (предел WPM) */
  bestCalibrationWpm?: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'ru',
  onboardingCompleted: false,
  wpm: 250,
  smartPacing: true,
  termMode: 'scan',
  termDelayScale: 2.0,
  scanDurationScale: 1.0,
  complexWordMinLength: 14,
  complexWordLevel: 2,
  scanYears: true,
  scanQuotes: true,
  scanNames: true,
  scanAcronyms: true,
  rewindStep: 5,
  rewindPauseMs: 450,
  rampUpOnResume: true,
  trainingRampEnabled: false,
  trainingTargetWpm: 550,
  trainingStepWords: 100,
  trainingStepWpm: 25,
  theme: 'paper',
  fontFamily: 'literata',
  fontSize: 56,
  reticleStyle: 'dot-ticks',
  showContextOnPause: true,
  autoCheckUpdates: true,
};

export type UpdaterStatusKind =
  | 'idle'
  | 'dev'
  | 'checking'
  | 'available'
  | 'downloading'
  | 'downloaded'
  | 'not-available'
  | 'error';

export interface UpdaterState {
  status: UpdaterStatusKind;
  currentVersion: string;
  availableVersion?: string;
  progress?: number;
  releaseNotes?: string;
  error?: string;
  checkedAt?: number;
}

export interface DefinitionLookupResult {
  found: boolean;
  definition?: string;
  source?: string;
  error?: string;
}

export interface DotReaderApi {
  // Library & Documents
  listDocuments: () => Promise<DocumentMeta[]>;
  getDocument: (id: string) => Promise<FullDocument | null>;
  deleteDocument: (id: string) => Promise<void>;
  updateProgress: (id: string, wordIndex: number) => Promise<void>;
  toggleBookmark: (
    id: string,
    wordIndex: number,
    excerpt: string,
    label?: string,
  ) => Promise<Bookmark[]>;
  deleteBookmark: (id: string, bookmarkId: string) => Promise<Bookmark[]>;

  // Dictionary
  getDictionary: () => Promise<DictionaryData>;
  addDictionaryEntry: (input: {
    word: string;
    context?: string;
    sourceTitle?: string;
    folderId?: string | null;
    definition?: string;
  }) => Promise<DictionaryData>;
  updateDictionaryEntry: (
    id: string,
    patch: { word?: string; definition?: string; folderId?: string | null },
  ) => Promise<DictionaryData>;
  deleteDictionaryEntry: (id: string) => Promise<DictionaryData>;
  createDictionaryFolder: (name: string) => Promise<DictionaryData>;
  renameDictionaryFolder: (id: string, name: string) => Promise<DictionaryData>;
  deleteDictionaryFolder: (id: string) => Promise<DictionaryData>;
  lookupWordDefinition: (word: string) => Promise<DefinitionLookupResult>;
  openExternalUrl: (url: string) => Promise<void>;
  writeClipboardText: (text: string) => Promise<void>;

  // Importers
  importFileDialog: () => Promise<DocumentMeta[]>;
  importFilePaths: (filePaths: string[]) => Promise<DocumentMeta[]>;
  getPathForFile: (file: File) => string;
  importUrl: (url: string) => Promise<DocumentMeta>;
  importText: (text: string, title?: string) => Promise<DocumentMeta>;
  readClipboardText: () => Promise<string>;

  // Settings
  getSettings: () => Promise<AppSettings>;
  saveSettings: (patch: Partial<AppSettings>) => Promise<AppSettings>;

  // Window controls
  minimizeWindow: () => Promise<void>;
  toggleMaximizeWindow: () => Promise<boolean>;
  closeWindow: () => Promise<void>;
  isWindowMaximized: () => Promise<boolean>;
  toggleFullscreen: () => Promise<boolean>;
  onWindowStateChange: (
    cb: (state: { maximized: boolean; fullscreen: boolean }) => void,
  ) => () => void;

  // Auto-updater
  getUpdaterState: () => Promise<UpdaterState>;
  checkForUpdates: () => Promise<UpdaterState>;
  installUpdateNow: () => Promise<void>;
  onUpdaterState: (cb: (state: UpdaterState) => void) => () => void;
}

declare global {
  interface Window {
    dotReader?: DotReaderApi;
  }
}
