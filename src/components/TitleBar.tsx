import {
  ArrowLeft,
  ArrowUpCircle,
  BookA,
  Copy,
  Minimize2,
  Minus,
  SlidersHorizontal,
  Square,
  X,
} from 'lucide-react';
import { getT } from '../i18n/translations';
import type { LanguageId, UpdaterState } from '../types/models';

interface TitleBarProps {
  mode: 'library' | 'reader' | 'dictionary' | 'calibration';
  language: LanguageId;
  docTitle?: string;
  dimmed: boolean;
  isMaximized: boolean;
  isFullscreen: boolean;
  settingsOpen: boolean;
  dictBadgeCount: number;
  updater: UpdaterState;
  onBackToLibrary: () => void;
  onOpenDictionary: () => void;
  onToggleSettings: () => void;
  onInstallUpdate: () => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onToggleFullscreen: () => void;
  onClose: () => void;
}

export function TitleBar({
  mode,
  language,
  docTitle,
  dimmed,
  isMaximized,
  isFullscreen,
  settingsOpen,
  dictBadgeCount,
  updater,
  onBackToLibrary,
  onOpenDictionary,
  onToggleSettings,
  onInstallUpdate,
  onMinimize,
  onToggleMaximize,
  onToggleFullscreen,
  onClose,
}: TitleBarProps) {
  const showBack = mode !== 'library';
  const t = getT(language);

  return (
    <header
      className={[
        'titlebar',
        mode === 'library' || mode === 'dictionary' ? 'titlebar--bordered' : '',
        dimmed ? 'titlebar--dimmed' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="titlebar__left">
        {showBack ? (
          <button
            type="button"
            className="icon-btn no-drag"
            onClick={onBackToLibrary}
            title={t.backToShelfHint}
          >
            <ArrowLeft size={16} strokeWidth={1.75} />
            <span>{t.shelf}</span>
          </button>
        ) : (
          <div className="brand no-drag">
            <span>dot</span>
            <span className="brand__dot" />
            <span className="brand__reader">Reader</span>
          </div>
        )}
      </div>

      <div className="titlebar__center">
        {mode === 'reader' && docTitle ? (
          <span className="titlebar__doc-title" title={docTitle}>
            {docTitle}
          </span>
        ) : mode === 'calibration' ? (
          <span className="titlebar__doc-title">{t.calibrationTitle}</span>
        ) : null}
      </div>

      <div className="titlebar__right">
        {updater.status === 'downloaded' && updater.availableVersion ? (
          <button
            type="button"
            className="update-pill no-drag"
            onClick={onInstallUpdate}
            title={t.updateInstallHint}
          >
            <span className="update-pill__dot" />
            <ArrowUpCircle size={13} strokeWidth={2} />
            <span>{t.updateTo(updater.availableVersion)}</span>
          </button>
        ) : null}

        <button
          type="button"
          className={`icon-btn no-drag ${mode === 'dictionary' ? 'icon-btn--active' : ''}`}
          onClick={mode === 'dictionary' ? onBackToLibrary : onOpenDictionary}
          title={t.dictionaryTitle}
        >
          <BookA size={16} strokeWidth={1.75} />
          {dictBadgeCount > 0 && (
            <span className="icon-btn__badge" title={t.undefinedWordsHint(dictBadgeCount)}>
              {dictBadgeCount}
            </span>
          )}
        </button>

        <button
          type="button"
          className={`icon-btn no-drag ${settingsOpen ? 'icon-btn--active' : ''}`}
          onClick={onToggleSettings}
          title={t.settingsTitle}
        >
          <SlidersHorizontal size={16} strokeWidth={1.75} />
        </button>

        <div className="win-controls no-drag">
          <button
            type="button"
            className="win-btn"
            onClick={onMinimize}
            aria-label={t.minimize}
            title={t.minimize}
          >
            <Minus size={14} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            className="win-btn"
            onClick={isFullscreen ? onToggleFullscreen : onToggleMaximize}
            aria-label={isFullscreen ? t.exitFullscreen : isMaximized ? t.restore : t.maximize}
            title={isFullscreen ? t.exitFullscreen : isMaximized ? t.restore : t.maximize}
          >
            {isFullscreen ? (
              <Minimize2 size={13} strokeWidth={1.75} />
            ) : isMaximized ? (
              <Copy size={12} strokeWidth={1.75} />
            ) : (
              <Square size={12} strokeWidth={1.75} />
            )}
          </button>
          <button
            type="button"
            className="win-btn win-btn--close"
            onClick={onClose}
            aria-label={t.close}
            title={t.close}
          >
            <X size={14} strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </header>
  );
}
