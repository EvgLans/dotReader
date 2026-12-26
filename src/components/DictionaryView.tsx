import {
  BookA,
  Copy,
  ExternalLink,
  Folder,
  FolderPlus,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { getT } from '../i18n/translations';
import type {
  DictionaryData,
  DictionaryEntry,
  DictionaryFolder,
  LanguageId,
} from '../types/models';
import { ModalDialog } from './ModalDialog';

interface DictionaryViewProps {
  data: DictionaryData;
  language: LanguageId;
  onAddEntry: (input: {
    word: string;
    definition?: string;
    folderId?: string | null;
  }) => Promise<void>;
  onUpdateEntry: (
    id: string,
    patch: { word?: string; definition?: string; folderId?: string | null },
  ) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
  onCreateFolder: (name: string) => Promise<DictionaryData | undefined>;
  onDeleteFolder: (id: string) => Promise<void>;
  onLookupDefinition: (word: string) => Promise<{
    found: boolean;
    definition?: string;
    source?: string;
    error?: string;
  }>;
  onOpenExternal: (url: string) => void;
  onCopyMarkdown: (text: string) => void;
  onNotify: (msg: string) => void;
}

type FilterId = 'all' | 'undefined' | 'unfiled' | string;

const CREATE_NEW_SENTINEL = '__create_new__';

export function DictionaryView({
  data,
  language,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onCreateFolder,
  onDeleteFolder,
  onLookupDefinition,
  onOpenExternal,
  onCopyMarkdown,
  onNotify,
}: DictionaryViewProps) {
  const t = getT(language);
  const [activeFilter, setActiveFilter] = useState<FilterId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [newWord, setNewWord] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [addingFolder, setAddingFolder] = useState(false);
  const [lookupBusyId, setLookupBusyId] = useState<string | null>(null);
  const [editingDefs, setEditingDefs] = useState<Record<string, string>>({});

  // Модальное окно подтверждения удаления папки (п. 1)
  const [folderToDelete, setFolderToDelete] = useState<DictionaryFolder | null>(null);

  // Модальное окно создания новой папки из выпадающего списка слова (п. 2)
  const [assignFolderEntryId, setAssignFolderEntryId] = useState<string | null>(null);
  const [modalFolderName, setModalFolderName] = useState('');

  const undefinedCount = useMemo(
    () => data.entries.filter((e) => !e.definition.trim()).length,
    [data.entries],
  );

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.entries.filter((e) => {
      if (activeFilter === 'undefined' && e.definition.trim()) return false;
      if (activeFilter === 'unfiled' && e.folderId !== null) return false;
      if (
        activeFilter !== 'all' &&
        activeFilter !== 'undefined' &&
        activeFilter !== 'unfiled' &&
        e.folderId !== activeFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        e.word.toLowerCase().includes(q) ||
        e.definition.toLowerCase().includes(q) ||
        (e.context ?? '').toLowerCase().includes(q)
      );
    });
  }, [activeFilter, data.entries, searchQuery]);

  const handleCreateWord = async (e: FormEvent) => {
    e.preventDefault();
    const w = newWord.trim();
    if (!w) return;
    const folderId =
      activeFilter !== 'all' &&
      activeFilter !== 'undefined' &&
      activeFilter !== 'unfiled'
        ? activeFilter
        : null;
    await onAddEntry({ word: w, folderId });
    setNewWord('');
    onNotify(t.addedToDictionaryToast(w));
  };

  const handleCreateFolderSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const name = newFolderName.trim();
    if (!name) return;
    await onCreateFolder(name);
    setNewFolderName('');
    setAddingFolder(false);
    onNotify(t.folderCreatedToast(name));
  };

  const handleModalCreateAndAssign = async (e: FormEvent) => {
    e.preventDefault();
    const name = modalFolderName.trim();
    if (!name) return;
    const updated = await onCreateFolder(name);
    const created = updated?.folders[updated.folders.length - 1];
    if (created && assignFolderEntryId) {
      await onUpdateEntry(assignFolderEntryId, { folderId: created.id });
    }
    setModalFolderName('');
    setAssignFolderEntryId(null);
    onNotify(t.folderCreatedToast(name));
  };

  const handleLookup = async (entry: DictionaryEntry) => {
    setLookupBusyId(entry.id);
    try {
      const res = await onLookupDefinition(entry.word);
      if (res.found && res.definition) {
        await onUpdateEntry(entry.id, { definition: res.definition });
        setEditingDefs((prev) => {
          const next = { ...prev };
          delete next[entry.id];
          return next;
        });
        onNotify(t.defLoadedToast(res.source));
      } else {
        onNotify(res.error ?? t.defNotFoundToast);
      }
    } finally {
      setLookupBusyId(null);
    }
  };

  const handleGoogle = (word: string) => {
    const prefix = language === 'en' ? 'define ' : 'значение слова ';
    const query = encodeURIComponent(`${prefix}${word}`);
    onOpenExternal(`https://www.google.com/search?q=${query}`);
  };

  const handleExportMarkdown = () => {
    if (filteredEntries.length === 0) return;
    const lines = filteredEntries.map((e) => {
      const folder = data.folders.find((f) => f.id === e.folderId)?.name;
      const tag = folder ? ` *(${folder})*` : '';
      const def = e.definition.trim() ? ` — ${e.definition.trim()}` : '';
      const ctx = e.context ? `\n  > ${e.context}` : '';
      return `- **${e.word}**${tag}${def}${ctx}`;
    });
    const header = language === 'en' ? '# dotReader Dictionary' : '# Словарь dotReader';
    onCopyMarkdown(`${header}\n\n${lines.join('\n')}`);
    onNotify(t.copiedWordsToast(filteredEntries.length));
  };

  return (
    <div className="dict-layout">
      <aside className="dict-sidebar">
        <div className="dict-sidebar__head">
          <span className="settings-section__label">{t.categoriesLabel}</span>
          <button
            type="button"
            className="icon-btn"
            style={{ height: 26, minWidth: 26, padding: 0 }}
            title={t.newFolderHint}
            onClick={() => setAddingFolder((v) => !v)}
          >
            <FolderPlus size={15} strokeWidth={1.75} />
          </button>
        </div>

        {addingFolder && (
          <form className="dict-folder-form" onSubmit={handleCreateFolderSubmit}>
            <input
              type="text"
              className="dict-folder-form__input"
              placeholder={t.folderNamePlaceholder}
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              autoFocus
            />
            <button
              type="submit"
              className="btn-primary"
              style={{ height: 30, padding: '0 10px', fontSize: 12 }}
            >
              {t.ok}
            </button>
          </form>
        )}

        <nav className="dict-nav">
          <button
            type="button"
            className={`dict-nav__item ${activeFilter === 'all' ? 'dict-nav__item--active' : ''}`}
            onClick={() => setActiveFilter('all')}
          >
            <span className="dict-nav__label">
              <BookA size={14} strokeWidth={1.75} />
              <span>{t.allWords}</span>
            </span>
            <span className="dict-nav__count">{data.entries.length}</span>
          </button>

          <button
            type="button"
            className={`dict-nav__item ${
              activeFilter === 'undefined' ? 'dict-nav__item--active' : ''
            }`}
            onClick={() => setActiveFilter('undefined')}
          >
            <span className="dict-nav__label">
              <Sparkles size={14} strokeWidth={1.75} />
              <span>{t.withoutDefinition}</span>
            </span>
            <span className="dict-nav__count">{undefinedCount}</span>
          </button>

          <button
            type="button"
            className={`dict-nav__item ${
              activeFilter === 'unfiled' ? 'dict-nav__item--active' : ''
            }`}
            onClick={() => setActiveFilter('unfiled')}
          >
            <span className="dict-nav__label">
              <Folder size={14} strokeWidth={1.75} />
              <span>{t.withoutFolder}</span>
            </span>
            <span className="dict-nav__count">
              {data.entries.filter((e) => e.folderId === null).length}
            </span>
          </button>

          {data.folders.length > 0 && <div className="dict-nav__divider" />}

          {data.folders.map((folder) => {
            const count = data.entries.filter((e) => e.folderId === folder.id).length;
            return (
              <div
                key={folder.id}
                className={`dict-nav__item dict-nav__item--folder ${
                  activeFilter === folder.id ? 'dict-nav__item--active' : ''
                }`}
                role="button"
                tabIndex={0}
                onClick={() => setActiveFilter(folder.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setActiveFilter(folder.id);
                }}
              >
                <span className="dict-nav__label">
                  <Folder size={14} strokeWidth={1.75} />
                  <span
                    style={{
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {folder.name}
                  </span>
                </span>
                <span className="dict-nav__right">
                  <span className="dict-nav__count">{count}</span>
                  <button
                    type="button"
                    className="dict-nav__del"
                    title={t.deleteFolderHint}
                    onClick={(e) => {
                      e.stopPropagation();
                      setFolderToDelete(folder);
                    }}
                  >
                    <Trash2 size={12} />
                  </button>
                </span>
              </div>
            );
          })}
        </nav>
      </aside>

      <section className="dict-main">
        <div className="dict-toolbar">
          <div>
            <h1 className="library__heading" style={{ fontSize: 24 }}>
              <span className="library__heading-dot" />
              {t.dictionaryTitle}
            </h1>
            <p className="library__subtitle">{t.dictSubtitle}</p>
          </div>

          <button
            type="button"
            className="btn-secondary"
            disabled={filteredEntries.length === 0}
            onClick={handleExportMarkdown}
            title={t.copyMdHint}
          >
            <Copy size={14} strokeWidth={1.75} />
            <span>{t.copyMd}</span>
          </button>
        </div>

        <div className="dict-controls">
          <div className="dict-search">
            <Search size={15} className="url-form__icon" />
            <input
              type="text"
              className="url-form__input"
              placeholder={t.dictSearchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <form className="dict-add-form" onSubmit={handleCreateWord}>
            <input
              type="text"
              className="url-form__input"
              placeholder={t.dictAddPlaceholder}
              value={newWord}
              onChange={(e) => setNewWord(e.target.value)}
            />
            <button
              type="submit"
              className="btn-primary"
              style={{ height: 32, padding: '0 12px', fontSize: 12.5 }}
              disabled={!newWord.trim()}
            >
              <Plus size={14} />
              <span>{t.add}</span>
            </button>
          </form>
        </div>

        {filteredEntries.length === 0 ? (
          <div className="dict-empty">
            <BookA size={28} strokeWidth={1.3} style={{ opacity: 0.45 }} />
            <div>{data.entries.length === 0 ? t.dictEmptyAll : t.dictEmptyFilter}</div>
          </div>
        ) : (
          <div className="dict-list">
            {filteredEntries.map((entry) => {
              const currentDef =
                editingDefs[entry.id] !== undefined
                  ? editingDefs[entry.id]
                  : entry.definition;
              const isLookingUp = lookupBusyId === entry.id;

              return (
                <article key={entry.id} className="dict-card">
                  <div className="dict-card__top">
                    <div className="dict-card__word-group">
                      <h3 className="dict-card__word">{entry.word}</h3>
                      {entry.sourceTitle && (
                        <span className="dict-card__source">
                          {t.fromSource(entry.sourceTitle)}
                        </span>
                      )}
                    </div>

                    <div className="dict-card__actions">
                      <select
                        className="dict-folder-select"
                        aria-label={t.categoriesLabel}
                        value={entry.folderId ?? ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === CREATE_NEW_SENTINEL) {
                            setAssignFolderEntryId(entry.id);
                            setModalFolderName('');
                            return;
                          }
                          void onUpdateEntry(entry.id, {
                            folderId: val || null,
                          });
                        }}
                      >
                        <option value="">{t.withoutFolder}</option>
                        {data.folders.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                        <option value={CREATE_NEW_SENTINEL}>
                          {t.createNewFolderOption}
                        </option>
                      </select>

                      <button
                        type="button"
                        className="btn-secondary dict-mini-btn"
                        disabled={isLookingUp}
                        onClick={() => void handleLookup(entry)}
                        title={t.lookupBtnHint}
                      >
                        {isLookingUp ? (
                          <Loader2 size={13} className="spin" />
                        ) : (
                          <Sparkles size={13} strokeWidth={1.75} />
                        )}
                        <span>{t.lookupBtn}</span>
                      </button>

                      <button
                        type="button"
                        className="btn-secondary dict-mini-btn"
                        onClick={() => handleGoogle(entry.word)}
                        title={t.googleBtnHint}
                      >
                        <ExternalLink size={13} strokeWidth={1.75} />
                        <span>{t.googleBtn}</span>
                      </button>

                      <button
                        type="button"
                        className="icon-btn"
                        style={{ height: 28, minWidth: 28, padding: 0 }}
                        title={t.deleteWordHint}
                        onClick={() => void onDeleteEntry(entry.id)}
                      >
                        <Trash2 size={14} strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>

                  {entry.context && (
                    <div className="dict-card__context">«{entry.context}»</div>
                  )}

                  <textarea
                    className="dict-card__def"
                    rows={currentDef.length > 120 ? 3 : 2}
                    placeholder={t.defPlaceholder}
                    value={currentDef}
                    onChange={(e) =>
                      setEditingDefs((prev) => ({ ...prev, [entry.id]: e.target.value }))
                    }
                    onBlur={() => {
                      if (
                        editingDefs[entry.id] !== undefined &&
                        editingDefs[entry.id] !== entry.definition
                      ) {
                        void onUpdateEntry(entry.id, {
                          definition: editingDefs[entry.id],
                        });
                      }
                    }}
                  />
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Модалка подтверждения удаления папки */}
      <ModalDialog
        open={folderToDelete !== null}
        title={t.deleteFolderModalTitle}
        onClose={() => setFolderToDelete(null)}
        footer={
          <>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setFolderToDelete(null)}
            >
              {t.cancel}
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={async () => {
                if (!folderToDelete) return;
                const id = folderToDelete.id;
                setFolderToDelete(null);
                if (activeFilter === id) setActiveFilter('all');
                await onDeleteFolder(id);
              }}
            >
              {t.deleteConfirmBtn}
            </button>
          </>
        }
      >
        <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.6, color: 'var(--text-secondary)' }}>
          {folderToDelete ? t.deleteFolderModalBody(folderToDelete.name) : ''}
        </p>
      </ModalDialog>

      {/* Модалка быстрого создания новой папки из выпадающего списка слова */}
      <ModalDialog
        open={assignFolderEntryId !== null}
        title={t.createFolderModalTitle}
        onClose={() => setAssignFolderEntryId(null)}
      >
        <form
          onSubmit={handleModalCreateAndAssign}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            {t.createFolderModalBody}
          </p>
          <input
            type="text"
            className="paste-drawer__title"
            placeholder={t.folderNamePlaceholder}
            value={modalFolderName}
            onChange={(e) => setModalFolderName(e.target.value)}
            autoFocus
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setAssignFolderEntryId(null)}
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={!modalFolderName.trim()}
            >
              {t.createBtn}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
