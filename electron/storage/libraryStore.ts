import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createWelcomeSampleDocument } from '../../src/core/sampleDoc';
import { countWordsInParagraphs, tokenizeDocument } from '../../src/core/tokenizer';
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type Bookmark,
  type DictionaryData,
  type DictionaryEntry,
  type DocumentContent,
  type DocumentMeta,
  type FontFamilyId,
  type FullDocument,
  type ParsedDocumentInput,
} from '../../src/types/models';

const LEGACY_FONT_MAP: Record<string, FontFamilyId> = {
  serif: 'literata',
  sans: 'plex',
  mono: 'jetbrains',
};

export class LibraryStore {
  private readonly baseDir: string;
  private readonly docsDir: string;
  private readonly indexPath: string;
  private readonly settingsPath: string;
  private readonly dictionaryPath: string;
  private initialized = false;
  private docs: DocumentMeta[] = [];
  private settings: AppSettings = { ...DEFAULT_SETTINGS };
  private dictionary: DictionaryData = { folders: [], entries: [] };

  constructor(userDataDir: string) {
    this.baseDir = path.join(userDataDir, 'library');
    this.docsDir = path.join(this.baseDir, 'docs');
    this.indexPath = path.join(this.baseDir, 'index.json');
    this.settingsPath = path.join(this.baseDir, 'settings.json');
    this.dictionaryPath = path.join(this.baseDir, 'dictionary.json');
  }

  private async writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
    const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    await fs.rename(tmpPath, filePath);
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    await fs.mkdir(this.docsDir, { recursive: true });

    // Настройки (с мягкой миграцией старых полей)
    try {
      const rawSettings = await fs.readFile(this.settingsPath, 'utf8');
      const parsed = JSON.parse(rawSettings) as Partial<AppSettings> & {
        slowDownOnTerms?: boolean;
        fontFamily?: string;
      };
      if (!parsed.termMode && typeof parsed.slowDownOnTerms === 'boolean') {
        parsed.termMode = parsed.slowDownOnTerms ? 'scan' : 'off';
      }
      delete parsed.slowDownOnTerms;

      if (parsed.fontFamily && parsed.fontFamily in LEGACY_FONT_MAP) {
        parsed.fontFamily = LEGACY_FONT_MAP[parsed.fontFamily];
      }
      this.settings = { ...DEFAULT_SETTINGS, ...(parsed as Partial<AppSettings>) };
    } catch {
      this.settings = { ...DEFAULT_SETTINGS };
      await this.writeJsonAtomic(this.settingsPath, this.settings);
    }

    // Словарь
    try {
      const rawDict = await fs.readFile(this.dictionaryPath, 'utf8');
      const parsed = JSON.parse(rawDict) as Partial<DictionaryData>;
      this.dictionary = {
        folders: Array.isArray(parsed.folders) ? parsed.folders : [],
        entries: Array.isArray(parsed.entries) ? parsed.entries : [],
      };
    } catch {
      this.dictionary = {
        folders: [
          { id: 'folder-terms', name: 'Термины', createdAt: Date.now() },
          { id: 'folder-philosophy', name: 'Философия и психология', createdAt: Date.now() + 1 },
        ],
        entries: [],
      };
      await this.writeJsonAtomic(this.dictionaryPath, this.dictionary);
    }

    // Индекс документов
    let indexExisted = false;
    try {
      const rawIndex = await fs.readFile(this.indexPath, 'utf8');
      const parsed = JSON.parse(rawIndex);
      if (Array.isArray(parsed)) {
        this.docs = parsed as DocumentMeta[];
        indexExisted = true;
      }
    } catch {
      this.docs = [];
    }

    this.initialized = true;

    if (!indexExisted) {
      await this.addDocument(createWelcomeSampleDocument());
    }
  }

  async listDocuments(): Promise<DocumentMeta[]> {
    await this.init();
    return [...this.docs].sort((a, b) => b.lastReadAt - a.lastReadAt);
  }

  async addDocument(input: ParsedDocumentInput): Promise<DocumentMeta> {
    await this.init();
    const id = crypto.randomUUID();
    const now = Date.now();

    const { resolvedChapters, paragraphRanges } = tokenizeDocument(
      input.paragraphs,
      input.chapters,
    );
    const totalWords = countWordsInParagraphs(input.paragraphs);

    // Если парсер определил начало основного текста (пропуск титула/содержания), ставим стартовую позицию туда
    let startWordIndex = 0;
    if (
      typeof input.initialParagraphIndex === 'number' &&
      input.initialParagraphIndex > 0 &&
      input.initialParagraphIndex < paragraphRanges.length
    ) {
      startWordIndex = paragraphRanges[input.initialParagraphIndex]?.start ?? 0;
    }

    const meta: DocumentMeta = {
      id,
      title: input.title.trim() || 'Без названия',
      author: input.author?.trim() || undefined,
      sourceType: input.sourceType,
      sourceLabel: input.sourceLabel,
      totalWords,
      currentWordIndex: startWordIndex,
      chapterCount: resolvedChapters.length,
      addedAt: now,
      lastReadAt: now,
      coverDataUrl: input.coverDataUrl,
      bookmarks: [],
    };

    const content: DocumentContent = {
      id,
      paragraphs: input.paragraphs,
      chapters: resolvedChapters,
    };

    await this.writeJsonAtomic(path.join(this.docsDir, `${id}.json`), content);
    this.docs.unshift(meta);
    await this.writeJsonAtomic(this.indexPath, this.docs);
    return meta;
  }

  async getDocument(id: string): Promise<FullDocument | null> {
    await this.init();
    const meta = this.docs.find((d) => d.id === id);
    if (!meta) return null;

    try {
      const raw = await fs.readFile(path.join(this.docsDir, `${id}.json`), 'utf8');
      const content = JSON.parse(raw) as DocumentContent;
      return { meta, content };
    } catch {
      return null;
    }
  }

  async deleteDocument(id: string): Promise<void> {
    await this.init();
    this.docs = this.docs.filter((d) => d.id !== id);
    await this.writeJsonAtomic(this.indexPath, this.docs);
    try {
      await fs.unlink(path.join(this.docsDir, `${id}.json`));
    } catch {
      // уже удалён
    }
  }

  async updateProgress(id: string, wordIndex: number): Promise<void> {
    await this.init();
    const doc = this.docs.find((d) => d.id === id);
    if (!doc) return;
    const clamped = Math.max(0, Math.min(Math.floor(wordIndex), Math.max(0, doc.totalWords - 1)));
    doc.currentWordIndex = clamped;
    doc.lastReadAt = Date.now();
    await this.writeJsonAtomic(this.indexPath, this.docs);
  }

  async toggleBookmark(
    id: string,
    wordIndex: number,
    excerpt: string,
    label?: string,
  ): Promise<Bookmark[]> {
    await this.init();
    const doc = this.docs.find((d) => d.id === id);
    if (!doc) return [];

    const existingIdx = doc.bookmarks.findIndex(
      (b) => Math.abs(b.wordIndex - wordIndex) <= 3,
    );
    if (existingIdx !== -1) {
      doc.bookmarks.splice(existingIdx, 1);
    } else {
      doc.bookmarks.push({
        id: crypto.randomUUID(),
        wordIndex,
        label: label?.trim() || `Слово #${wordIndex + 1}`,
        excerpt: excerpt.trim().slice(0, 140),
        createdAt: Date.now(),
      });
      doc.bookmarks.sort((a, b) => a.wordIndex - b.wordIndex);
    }

    await this.writeJsonAtomic(this.indexPath, this.docs);
    return [...doc.bookmarks];
  }

  async deleteBookmark(id: string, bookmarkId: string): Promise<Bookmark[]> {
    await this.init();
    const doc = this.docs.find((d) => d.id === id);
    if (!doc) return [];
    doc.bookmarks = doc.bookmarks.filter((b) => b.id !== bookmarkId);
    await this.writeJsonAtomic(this.indexPath, this.docs);
    return [...doc.bookmarks];
  }

  // ===== Dictionary =====
  async getDictionary(): Promise<DictionaryData> {
    await this.init();
    return {
      folders: [...this.dictionary.folders],
      entries: [...this.dictionary.entries].sort((a, b) => b.createdAt - a.createdAt),
    };
  }

  async addDictionaryEntry(input: {
    word: string;
    context?: string;
    sourceTitle?: string;
    folderId?: string | null;
    definition?: string;
  }): Promise<DictionaryData> {
    await this.init();
    const cleanedWord = input.word
      .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
      .trim();
    if (!cleanedWord) return this.getDictionary();

    const lower = cleanedWord.toLowerCase();
    const existing = this.dictionary.entries.find(
      (e) => e.word.toLowerCase() === lower,
    );
    const now = Date.now();

    if (existing) {
      if (input.definition && !existing.definition) {
        existing.definition = input.definition.trim();
      }
      if (input.folderId !== undefined) {
        existing.folderId = input.folderId;
      }
      if (input.context && !existing.context) {
        existing.context = input.context.trim().slice(0, 260);
      }
      existing.updatedAt = now;
    } else {
      const entry: DictionaryEntry = {
        id: crypto.randomUUID(),
        word: cleanedWord,
        definition: input.definition?.trim() ?? '',
        context: input.context?.trim().slice(0, 260),
        sourceTitle: input.sourceTitle?.trim(),
        folderId: input.folderId ?? null,
        createdAt: now,
        updatedAt: now,
      };
      this.dictionary.entries.unshift(entry);
    }

    await this.writeJsonAtomic(this.dictionaryPath, this.dictionary);
    return this.getDictionary();
  }

  async updateDictionaryEntry(
    id: string,
    patch: { word?: string; definition?: string; folderId?: string | null },
  ): Promise<DictionaryData> {
    await this.init();
    const entry = this.dictionary.entries.find((e) => e.id === id);
    if (!entry) return this.getDictionary();
    if (patch.word !== undefined && patch.word.trim()) {
      entry.word = patch.word.trim();
    }
    if (patch.definition !== undefined) {
      entry.definition = patch.definition;
    }
    if (patch.folderId !== undefined) {
      entry.folderId = patch.folderId;
    }
    entry.updatedAt = Date.now();
    await this.writeJsonAtomic(this.dictionaryPath, this.dictionary);
    return this.getDictionary();
  }

  async deleteDictionaryEntry(id: string): Promise<DictionaryData> {
    await this.init();
    this.dictionary.entries = this.dictionary.entries.filter((e) => e.id !== id);
    await this.writeJsonAtomic(this.dictionaryPath, this.dictionary);
    return this.getDictionary();
  }

  async createDictionaryFolder(name: string): Promise<DictionaryData> {
    await this.init();
    const trimmed = name.trim();
    if (!trimmed) return this.getDictionary();
    this.dictionary.folders.push({
      id: crypto.randomUUID(),
      name: trimmed.slice(0, 48),
      createdAt: Date.now(),
    });
    await this.writeJsonAtomic(this.dictionaryPath, this.dictionary);
    return this.getDictionary();
  }

  async renameDictionaryFolder(id: string, name: string): Promise<DictionaryData> {
    await this.init();
    const folder = this.dictionary.folders.find((f) => f.id === id);
    if (folder && name.trim()) {
      folder.name = name.trim().slice(0, 48);
      await this.writeJsonAtomic(this.dictionaryPath, this.dictionary);
    }
    return this.getDictionary();
  }

  async deleteDictionaryFolder(id: string): Promise<DictionaryData> {
    await this.init();
    this.dictionary.folders = this.dictionary.folders.filter((f) => f.id !== id);
    // Слова из удалённой папки не теряются — переносятся в «Без папки»
    for (const entry of this.dictionary.entries) {
      if (entry.folderId === id) entry.folderId = null;
    }
    await this.writeJsonAtomic(this.dictionaryPath, this.dictionary);
    return this.getDictionary();
  }

  // ===== Settings =====
  async getSettings(): Promise<AppSettings> {
    await this.init();
    return { ...this.settings };
  }

  async saveSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
    await this.init();
    const prevLang = this.settings.language;
    this.settings = { ...this.settings, ...patch };
    await this.writeJsonAtomic(this.settingsPath, this.settings);

    // Если сменился язык интерфейса — синхронизируем текст встроенного гида
    if (patch.language && patch.language !== prevLang) {
      const sampleMeta = this.docs.find((d) => d.sourceType === 'sample');
      if (sampleMeta) {
        const fresh = createWelcomeSampleDocument(patch.language);
        const { resolvedChapters } = tokenizeDocument(fresh.paragraphs, fresh.chapters);
        const totalWords = countWordsInParagraphs(fresh.paragraphs);
        sampleMeta.title = fresh.title;
        sampleMeta.author = fresh.author;
        sampleMeta.sourceLabel = fresh.sourceLabel;
        sampleMeta.totalWords = totalWords;
        sampleMeta.chapterCount = resolvedChapters.length;
        if (sampleMeta.currentWordIndex >= totalWords) {
          sampleMeta.currentWordIndex = 0;
        }
        await this.writeJsonAtomic(path.join(this.docsDir, `${sampleMeta.id}.json`), {
          id: sampleMeta.id,
          paragraphs: fresh.paragraphs,
          chapters: resolvedChapters,
        });
        await this.writeJsonAtomic(this.indexPath, this.docs);
      }
      // Обновляем дефолтные папки словаря, если пользователь их не переименовывал
      const defaultFolderNames: Record<string, { ru: string; en: string }> = {
        'folder-terms': { ru: 'Термины', en: 'Terminology' },
        'folder-philosophy': {
          ru: 'Философия и психология',
          en: 'Philosophy & Psychology',
        },
      };
      let dictChanged = false;
      for (const f of this.dictionary.folders) {
        const def = defaultFolderNames[f.id];
        if (def && (f.name === def.ru || f.name === def.en)) {
          f.name = def[patch.language];
          dictChanged = true;
        }
      }
      if (dictChanged) {
        await this.writeJsonAtomic(this.dictionaryPath, this.dictionary);
      }
    }

    return { ...this.settings };
  }
}
