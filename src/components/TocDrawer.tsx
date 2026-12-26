import { Bookmark as BookmarkIcon, BookOpen, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { getT } from '../i18n/translations';
import type { Bookmark, Chapter, LanguageId } from '../types/models';

interface TocDrawerProps {
  open: boolean;
  language: LanguageId;
  chapters: Chapter[];
  currentChapterIndex: number;
  bookmarks: Bookmark[];
  totalWords: number;
  onJumpToWord: (wordIndex: number) => void;
  onDeleteBookmark: (bookmarkId: string) => void;
  onClose: () => void;
}

export function TocDrawer({
  open,
  language,
  chapters,
  currentChapterIndex,
  bookmarks,
  totalWords,
  onJumpToWord,
  onDeleteBookmark,
  onClose,
}: TocDrawerProps) {
  const [tab, setTab] = useState<'chapters' | 'bookmarks'>('chapters');
  const t = getT(language);

  if (!open) return null;

  return (
    <div className="sheet-backdrop sheet-backdrop--left" onClick={onClose}>
      <aside
        className="sheet sheet--left"
        onClick={(e) => e.stopPropagation()}
        aria-label={t.navTitle}
      >
        <div className="sheet__header">
          <h2 className="sheet__title">
            <span className="sheet__title-dot" />
            {t.navTitle}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t.close}>
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '14px 22px 0' }}>
          <div className="segmented">
            <button
              type="button"
              className={`segmented__btn ${tab === 'chapters' ? 'segmented__btn--active' : ''}`}
              onClick={() => setTab('chapters')}
            >
              {t.chaptersTab(chapters.length)}
            </button>
            <button
              type="button"
              className={`segmented__btn ${tab === 'bookmarks' ? 'segmented__btn--active' : ''}`}
              onClick={() => setTab('bookmarks')}
            >
              {t.bookmarksTab(bookmarks.length)}
            </button>
          </div>
        </div>

        <div className="sheet__body">
          {tab === 'chapters' ? (
            chapters.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  color: 'var(--text-muted)',
                  padding: '32px 12px',
                  fontSize: 13,
                }}
              >
                <BookOpen size={24} strokeWidth={1.4} style={{ marginBottom: 10, opacity: 0.6 }} />
                <div>{t.noChapters}</div>
              </div>
            ) : (
              <div className="toc-list">
                {chapters.map((ch, idx) => {
                  const pct =
                    totalWords > 0
                      ? Math.round((ch.startWordIndex / totalWords) * 100)
                      : 0;
                  return (
                    <button
                      key={`${ch.title}-${idx}`}
                      type="button"
                      className={`toc-item ${
                        idx === currentChapterIndex ? 'toc-item--active' : ''
                      }`}
                      onClick={() => {
                        onJumpToWord(ch.startWordIndex);
                        onClose();
                      }}
                    >
                      <span
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {ch.title}
                      </span>
                      <span style={{ fontSize: 11.5, opacity: 0.7, flexShrink: 0 }}>
                        {pct}%
                      </span>
                    </button>
                  );
                })}
              </div>
            )
          ) : bookmarks.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                color: 'var(--text-muted)',
                padding: '32px 12px',
                fontSize: 13,
              }}
            >
              <BookmarkIcon
                size={24}
                strokeWidth={1.4}
                style={{ marginBottom: 10, opacity: 0.6 }}
              />
              <div>
                {t.noBookmarksPrefix} <span className="kbd">B</span> {t.noBookmarksSuffix}
              </div>
            </div>
          ) : (
            <div className="toc-list" style={{ gap: 8 }}>
              {bookmarks.map((bm) => {
                const pct =
                  totalWords > 0 ? Math.round((bm.wordIndex / totalWords) * 100) : 0;
                return (
                  <div
                    key={bm.id}
                    className="bookmark-item"
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      onJumpToWord(bm.wordIndex);
                      onClose();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        onJumpToWord(bm.wordIndex);
                        onClose();
                      }
                    }}
                  >
                    <div className="bookmark-item__excerpt">«{bm.excerpt}»</div>
                    <div className="bookmark-item__meta">
                      <span>
                        {bm.label} · {pct}%
                      </span>
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ height: 24, minWidth: 24, padding: 0 }}
                        title={t.deleteBookmarkHint}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteBookmark(bm.id);
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
