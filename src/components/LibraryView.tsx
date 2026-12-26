import {
  ClipboardPaste,
  FileText,
  FolderOpen,
  Gauge,
  Globe,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { estimateRemainingMinutes, formatReadingTime } from '../core/pacing';
import { getT } from '../i18n/translations';
import type { DocumentMeta, LanguageId } from '../types/models';

interface LibraryViewProps {
  documents: DocumentMeta[];
  language: LanguageId;
  wpm: number;
  smartPacing: boolean;
  bestCalibrationWpm?: number;
  onOpenDocument: (id: string) => void;
  onOpenCalibration: () => void;
  onDeleteDocument: (id: string) => Promise<void>;
  onImportFilesDialog: () => Promise<void>;
  onImportFilePaths: (paths: string[]) => Promise<void>;
  onImportUrl: (url: string) => Promise<void>;
  onImportText: (text: string, title?: string) => Promise<void>;
  onQuickPasteClipboard: () => Promise<void>;
}

export function LibraryView({
  documents,
  language,
  wpm,
  smartPacing,
  bestCalibrationWpm,
  onOpenDocument,
  onOpenCalibration,
  onDeleteDocument,
  onImportFilesDialog,
  onImportFilePaths,
  onImportUrl,
  onImportText,
  onQuickPasteClipboard,
}: LibraryViewProps) {
  const t = getT(language);
  const [urlValue, setUrlValue] = useState('');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteBody, setPasteBody] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [tooltipDocId, setTooltipDocId] = useState<string | null>(null);
  const tooltipTimerRef = useRef<number | null>(null);

  const clearTooltipTimer = () => {
    if (tooltipTimerRef.current !== null) {
      window.clearTimeout(tooltipTimerRef.current);
      tooltipTimerRef.current = null;
    }
  };

  useEffect(() => clearTooltipTimer, []);

  useEffect(() => {
    let dragCounter = 0;

    const onDragEnter = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) {
        e.preventDefault();
        dragCounter++;
        setIsDragging(true);
      }
    };
    const onDragOver = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) {
        e.preventDefault();
      }
    };
    const onDragLeave = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) {
        e.preventDefault();
        dragCounter--;
        if (dragCounter <= 0) {
          dragCounter = 0;
          setIsDragging(false);
        }
      }
    };
    const onDrop = async (e: DragEvent) => {
      e.preventDefault();
      dragCounter = 0;
      setIsDragging(false);
      const files = Array.from(e.dataTransfer?.files ?? []);
      if (files.length === 0) return;

      const api = window.dotReader;
      const paths = files
        .map((f) => (api ? api.getPathForFile(f) : ''))
        .filter(Boolean);
      if (paths.length === 0) return;

      setErrorMsg(null);
      setBusyAction('files');
      try {
        await onImportFilePaths(paths);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : t.errOpenFile);
      } finally {
        setBusyAction(null);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [onImportFilePaths, t.errOpenFile]);

  const handleUrlSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = urlValue.trim();
    if (!trimmed) return;
    setErrorMsg(null);
    setBusyAction('url');
    try {
      await onImportUrl(trimmed);
      setUrlValue('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.errLoadArticle);
    } finally {
      setBusyAction(null);
    }
  };

  const handleFileClick = async () => {
    setErrorMsg(null);
    setBusyAction('files');
    try {
      await onImportFilesDialog();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.errOpenFile);
    } finally {
      setBusyAction(null);
    }
  };

  const handleClipboardClick = async () => {
    setErrorMsg(null);
    setBusyAction('clipboard');
    try {
      await onQuickPasteClipboard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.errClipboardEmpty);
    } finally {
      setBusyAction(null);
    }
  };

  const handlePasteSubmit = async () => {
    if (!pasteBody.trim()) return;
    setErrorMsg(null);
    setBusyAction('paste');
    try {
      await onImportText(pasteBody, pasteTitle.trim() || undefined);
      setPasteBody('');
      setPasteTitle('');
      setPasteOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.errAddText);
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="library">
      <div className="library__inner">
        <section className="library__hero">
          <div className="library__headline-row">
            <div>
              <h1 className="library__heading">
                <span className="library__heading-dot" />
                {t.libraryHeading}
              </h1>
              <p className="library__subtitle">{t.librarySubtitle}</p>
            </div>
          </div>

          <div className="import-card">
            <form className="url-form" onSubmit={handleUrlSubmit}>
              <Globe size={16} strokeWidth={1.7} className="url-form__icon" />
              <input
                type="text"
                className="url-form__input"
                placeholder={t.urlPlaceholder}
                value={urlValue}
                onChange={(e) => setUrlValue(e.target.value)}
                disabled={busyAction !== null}
              />
              <button
                type="submit"
                className="btn-primary"
                disabled={!urlValue.trim() || busyAction !== null}
              >
                {busyAction === 'url' ? (
                  <>
                    <Loader2 size={14} className="spin" />
                    <span>{t.loading}</span>
                  </>
                ) : (
                  <span>{t.loadArticle}</span>
                )}
              </button>
            </form>

            <div className="import-actions">
              <div className="import-actions__buttons">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleFileClick}
                  disabled={busyAction !== null}
                >
                  {busyAction === 'files' ? (
                    <Loader2 size={15} className="spin" />
                  ) : (
                    <FolderOpen size={15} strokeWidth={1.75} />
                  )}
                  <span>{t.openBook}</span>
                </button>

                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleClipboardClick}
                  disabled={busyAction !== null}
                  title={t.fromClipboardHint}
                >
                  {busyAction === 'clipboard' ? (
                    <Loader2 size={15} className="spin" />
                  ) : (
                    <ClipboardPaste size={15} strokeWidth={1.75} />
                  )}
                  <span>{t.fromClipboard}</span>
                </button>

                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setPasteOpen((v) => !v)}
                >
                  <FileText size={15} strokeWidth={1.75} />
                  <span>{pasteOpen ? t.hideInput : t.pasteText}</span>
                </button>
              </div>

              <span className="import-actions__hint">
                FB2 · FB2.ZIP · EPUB · PDF · TXT · URL
              </span>
            </div>

            {pasteOpen && (
              <div className="paste-drawer">
                <input
                  type="text"
                  className="paste-drawer__title"
                  placeholder={t.titleOptionalPlaceholder}
                  value={pasteTitle}
                  onChange={(e) => setPasteTitle(e.target.value)}
                />
                <textarea
                  className="paste-drawer__textarea"
                  placeholder={t.pasteTextareaPlaceholder}
                  value={pasteBody}
                  onChange={(e) => setPasteBody(e.target.value)}
                />
                <div className="paste-drawer__footer">
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {pasteBody.trim()
                      ? t.wordsCount(pasteBody.trim().split(/\s+/).length)
                      : t.waitingForText}
                  </span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => setPasteOpen(false)}
                    >
                      {t.cancel}
                    </button>
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={!pasteBody.trim() || busyAction !== null}
                      onClick={handlePasteSubmit}
                    >
                      {t.readBtn}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="error-banner" role="alert">
                <span>{errorMsg}</span>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ height: 24, minWidth: 24, padding: 0, color: 'inherit' }}
                  onClick={() => setErrorMsg(null)}
                >
                  <X size={14} />
                </button>
              </div>
            )}
          </div>
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="shelf-header">
            <span className="shelf-header__title">
              {t.onShelf(documents.length + 1)}
            </span>
          </div>

          <div className="shelf-grid">
            <div
              className="doc-card doc-card--game"
              role="button"
              tabIndex={0}
              onClick={onOpenCalibration}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onOpenCalibration();
              }}
            >
              <div className="doc-card__top">
                <div className="doc-card__spine doc-card__spine--game" aria-hidden="true">
                  <Gauge size={18} strokeWidth={1.7} color="var(--accent)" />
                  <span className="doc-card__spine-badge">{t.calibrationBadge}</span>
                </div>

                <div className="doc-card__info">
                  <div className="doc-card__title">{t.calibrationTitle}</div>
                  <div className="doc-card__meta">{t.calibrationSubtitle}</div>
                </div>
              </div>

              <div className="doc-card__footer">
                <div className="doc-card__stats">
                  <span>180 → 930 {t.wpmUnitFull}</span>
                  <span className="doc-card__percent">
                    {bestCalibrationWpm
                      ? t.calibrationRecord(bestCalibrationWpm)
                      : t.calibrationStart}
                  </span>
                </div>
                <div className="doc-card__bar">
                  <div
                    className="doc-card__bar-fill"
                    style={{
                      width: bestCalibrationWpm
                        ? `${Math.min(100, Math.round((bestCalibrationWpm / 930) * 100))}%`
                        : '18%',
                    }}
                  />
                </div>
              </div>
            </div>

            {documents.map((doc) => {
              const pct =
                doc.totalWords > 1
                  ? Math.min(
                      100,
                      Math.round((doc.currentWordIndex / (doc.totalWords - 1)) * 100),
                    )
                  : 0;
              const remainingWords = Math.max(
                0,
                doc.totalWords - doc.currentWordIndex,
              );
              const eta = formatReadingTime(
                estimateRemainingMinutes(remainingWords, wpm, smartPacing),
                language,
              );
              const isConfirming = confirmDeleteId === doc.id;
              const showTooltip = tooltipDocId === doc.id;

              return (
                <div
                  key={doc.id}
                  className="doc-card"
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setConfirmDeleteId(null);
                    setTooltipDocId(null);
                    onOpenDocument(doc.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onOpenDocument(doc.id);
                  }}
                  onMouseEnter={(e) => {
                    const titleEl = e.currentTarget.querySelector('.doc-card__title');
                    const isClipped =
                      titleEl !== null &&
                      (titleEl.scrollHeight > titleEl.clientHeight + 2 ||
                        doc.title.length > 34);
                    if (isClipped) {
                      clearTooltipTimer();
                      tooltipTimerRef.current = window.setTimeout(() => {
                        setTooltipDocId(doc.id);
                      }, 550);
                    }
                  }}
                  onMouseLeave={() => {
                    clearTooltipTimer();
                    if (showTooltip) setTooltipDocId(null);
                    if (isConfirming) setConfirmDeleteId(null);
                  }}
                >
                  {showTooltip && (
                    <div className="doc-tooltip" role="tooltip">
                      <div className="doc-tooltip__title">{doc.title}</div>
                      {doc.author && (
                        <div className="doc-tooltip__author">{doc.author}</div>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    className={`doc-card__delete ${
                      isConfirming ? 'doc-card__delete--confirm' : ''
                    }`}
                    title={isConfirming ? t.deleteConfirm : t.deleteFromShelf}
                    onClick={(e) => {
                      e.stopPropagation();
                      clearTooltipTimer();
                      setTooltipDocId(null);
                      if (!isConfirming) {
                        setConfirmDeleteId(doc.id);
                      } else {
                        setConfirmDeleteId(null);
                        void onDeleteDocument(doc.id);
                      }
                    }}
                  >
                    <Trash2 size={13} />
                    {isConfirming && <span>{t.deleteConfirm}</span>}
                  </button>

                  <div className="doc-card__top">
                    {doc.coverDataUrl ? (
                      <img
                        src={doc.coverDataUrl}
                        alt=""
                        className="doc-card__cover"
                      />
                    ) : (
                      <div className="doc-card__spine" aria-hidden="true">
                        <span className="doc-card__spine-dot" />
                        <span className="doc-card__spine-badge">
                          {t.badges[doc.sourceType]}
                        </span>
                      </div>
                    )}

                    <div className="doc-card__info">
                      <div className="doc-card__title">{doc.title}</div>
                      <div className="doc-card__meta">
                        {doc.author ||
                          (doc.sourceType === 'paste'
                            ? t.badges.paste
                            : doc.sourceLabel || t.badges[doc.sourceType])}
                      </div>
                    </div>
                  </div>

                  <div className="doc-card__footer">
                    <div className="doc-card__stats">
                      <span>
                        {t.wordsCount(doc.totalWords)} · {eta}
                      </span>
                      <span className="doc-card__percent">{pct}%</span>
                    </div>
                    <div className="doc-card__bar">
                      <div
                        className="doc-card__bar-fill"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {isDragging && (
        <div className="drop-overlay">
          <div className="drop-overlay__box">
            <span className="drop-overlay__dot" />
            <div style={{ fontSize: 18, fontWeight: 600 }}>{t.dropTitle}</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              {t.dropSubtitle}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
