import {
  ArrowLeftToLine,
  ArrowRightToLine,
  Bookmark as BookmarkIcon,
  List,
  Maximize2,
  Minimize2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  estimateRemainingMinutes,
  findForwardSentenceTarget,
  findRewindTarget,
  formatReadingTime,
  getRampFactor,
  getTermScanTiming,
  getTokenDurationMs,
  shouldScanTerm,
} from '../core/pacing';
import { tokenizeDocument } from '../core/tokenizer';
import { getT } from '../i18n/translations';
import type { AppSettings, Bookmark, FullDocument } from '../types/models';
import { ContextOverlay } from './ContextOverlay';
import { RsvpStage, type ActiveTermScan } from './RsvpStage';
import { TocDrawer } from './TocDrawer';

interface ReaderViewProps {
  doc: FullDocument;
  settings: AppSettings;
  isFullscreen: boolean;
  dictionaryWords: Set<string>;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onSaveProgress: (wordIndex: number) => void;
  onToggleBookmark: (
    wordIndex: number,
    excerpt: string,
    label?: string,
  ) => Promise<Bookmark[]>;
  onDeleteBookmark: (bookmarkId: string) => Promise<Bookmark[]>;
  onAddWordToDictionary: (word: string, context: string, sourceTitle: string) => Promise<void>;
  onToggleFullscreen: () => void;
  onPlayingChange: (playing: boolean) => void;
  onBackToLibrary: () => void;
  onNotify: (msg: string) => void;
}

export function ReaderView({
  doc,
  settings,
  isFullscreen,
  dictionaryWords,
  onUpdateSettings,
  onSaveProgress,
  onToggleBookmark,
  onDeleteBookmark,
  onAddWordToDictionary,
  onToggleFullscreen,
  onPlayingChange,
  onBackToLibrary,
  onNotify,
}: ReaderViewProps) {
  const t = getT(settings.language);
  const tokenized = useMemo(
    () =>
      tokenizeDocument(doc.content.paragraphs, doc.content.chapters, {
        complexWordMinLength: settings.complexWordMinLength,
        complexWordLevel: settings.complexWordLevel,
        groupQuotes: settings.scanQuotes,
        groupNames: settings.scanNames,
      }),
    [
      doc.content.paragraphs,
      doc.content.chapters,
      settings.complexWordMinLength,
      settings.complexWordLevel,
      settings.scanQuotes,
      settings.scanNames,
    ],
  );
  const { tokens, paragraphRanges, resolvedChapters } = tokenized;
  const totalWords = tokens.length;

  const initialIdx = Math.min(
    Math.max(0, doc.meta.currentWordIndex),
    Math.max(0, totalWords - 1),
  );

  const [wordIndex, setWordIndex] = useState(initialIdx);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isFocusing, setIsFocusing] = useState(false);
  const [activeScan, setActiveScan] = useState<ActiveTermScan | null>(null);
  const [tocOpen, setTocOpen] = useState(false);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(doc.meta.bookmarks);

  const wordIndexRef = useRef(wordIndex);
  wordIndexRef.current = wordIndex;

  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const tickTimerRef = useRef<number | null>(null);
  const focusTimerRef = useRef<number | null>(null);
  const rampStepRef = useRef(0);
  const trainingWordsSinceStepRef = useRef(0);
  const lastSavedIdxRef = useRef(initialIdx);
  const scrubberRef = useRef<HTMLDivElement | null>(null);
  const isScrubbingRef = useRef(false);

  const clearTimers = useCallback(() => {
    if (tickTimerRef.current !== null) {
      window.clearTimeout(tickTimerRef.current);
      tickTimerRef.current = null;
    }
    if (focusTimerRef.current !== null) {
      window.clearTimeout(focusTimerRef.current);
      focusTimerRef.current = null;
    }
  }, []);

  // Сообщаем App о статусе воспроизведения (для автоприглушения TitleBar)
  useEffect(() => {
    onPlayingChange(isPlaying);
  }, [isPlaying, onPlayingChange]);

  // Сохраняем прогресс при выходе из читалки
  useEffect(() => {
    return () => {
      clearTimers();
      onPlayingChange(false);
      if (wordIndexRef.current !== lastSavedIdxRef.current) {
        onSaveProgress(wordIndexRef.current);
      }
    };
  }, [clearTimers, onPlayingChange, onSaveProgress]);

  const persistProgressIfNeeded = useCallback(
    (force = false) => {
      const idx = wordIndexRef.current;
      if (force || Math.abs(idx - lastSavedIdxRef.current) >= 20) {
        lastSavedIdxRef.current = idx;
        onSaveProgress(idx);
      }
    },
    [onSaveProgress],
  );

  const scheduleNextTick = useCallback(
    (currentIdx: number) => {
      if (!isPlayingRef.current) return;
      if (currentIdx >= totalWords - 1) {
        setIsPlaying(false);
        isPlayingRef.current = false;
        persistProgressIfNeeded(true);
        return;
      }

      const token = tokens[currentIdx];
      const s = settingsRef.current;
      const doScan = shouldScanTerm(token, s.termMode, {
        scanYears: s.scanYears,
        scanQuotes: s.scanQuotes,
        scanNames: s.scanNames,
        scanAcronyms: s.scanAcronyms,
      });
      let duration: number;

      if (doScan) {
        const timing = getTermScanTiming(
          token,
          s.wpm,
          s.termDelayScale,
          s.scanDurationScale,
        );
        setActiveScan({ tokenIndex: currentIdx, timing });
        duration = timing.totalMs;
      } else {
        setActiveScan(null);
        const rampFactor = getRampFactor(rampStepRef.current, s.rampUpOnResume);
        duration = getTokenDurationMs(
          token,
          s.wpm,
          s.smartPacing,
          rampFactor,
          s.termMode,
          s.termDelayScale,
        );
      }

      tickTimerRef.current = window.setTimeout(() => {
        if (!isPlayingRef.current) return;
        const nextIdx = currentIdx + 1;
        // После прохода по термину делаем мягкий 2-словный возврат в рабочий темп
        rampStepRef.current = doScan ? 2 : rampStepRef.current + 1;
        if (doScan) setActiveScan(null);

        // Тренировочный разгон (как в шортсе)
        if (s.trainingRampEnabled && s.wpm < s.trainingTargetWpm) {
          trainingWordsSinceStepRef.current += 1;
          if (trainingWordsSinceStepRef.current >= s.trainingStepWords) {
            trainingWordsSinceStepRef.current = 0;
            const nextWpm = Math.min(
              s.trainingTargetWpm,
              s.wpm + s.trainingStepWpm,
            );
            onUpdateSettings({ wpm: nextWpm });
          }
        }

        wordIndexRef.current = nextIdx;
        setWordIndex(nextIdx);
        persistProgressIfNeeded(false);

        if (nextIdx >= totalWords - 1) {
          setIsPlaying(false);
          isPlayingRef.current = false;
          persistProgressIfNeeded(true);
        } else {
          scheduleNextTick(nextIdx);
        }
      }, duration);
    },
    [onUpdateSettings, persistProgressIfNeeded, tokens, totalWords],
  );

  const startPlayback = useCallback(
    (withFocusPause = false) => {
      if (totalWords === 0) return;
      clearTimers();

      // Если дочитали до самого конца — начинаем сначала
      let startIdx = wordIndexRef.current;
      if (startIdx >= totalWords - 1) {
        startIdx = 0;
        wordIndexRef.current = 0;
        setWordIndex(0);
      }

      rampStepRef.current = 0;
      setIsPlaying(true);
      isPlayingRef.current = true;

      const pauseMs = withFocusPause ? settingsRef.current.rewindPauseMs : 0;
      if (pauseMs > 0) {
        setIsFocusing(true);
        focusTimerRef.current = window.setTimeout(() => {
          setIsFocusing(false);
          if (isPlayingRef.current) {
            scheduleNextTick(wordIndexRef.current);
          }
        }, pauseMs);
      } else {
        setIsFocusing(false);
        scheduleNextTick(startIdx);
      }
    },
    [clearTimers, scheduleNextTick, totalWords],
  );

  const pausePlayback = useCallback(() => {
    clearTimers();
    setIsPlaying(false);
    isPlayingRef.current = false;
    setIsFocusing(false);
    setActiveScan(null);
    persistProgressIfNeeded(true);
  }, [clearTimers, persistProgressIfNeeded]);

  const togglePlay = useCallback(() => {
    if (isPlayingRef.current) {
      pausePlayback();
    } else {
      startPlayback(false);
    }
  }, [pausePlayback, startPlayback]);

  /**
   * Перемотка с паузой фокусировки (как на YouTube, но адаптировано под глаза читателя).
   */
  const jumpWithFocusPause = useCallback(
    (targetIdx: number) => {
      if (totalWords === 0) return;
      const clamped = Math.max(0, Math.min(targetIdx, totalWords - 1));
      wordIndexRef.current = clamped;
      setWordIndex(clamped);
      persistProgressIfNeeded(true);

      if (isPlayingRef.current) {
        // Перезапускаем паузу фокусировки, чтобы можно было нажать стрелку несколько раз подряд
        clearTimers();
        setActiveScan(null);
        rampStepRef.current = 0;
        const pauseMs = settingsRef.current.rewindPauseMs;
        if (pauseMs > 0) {
          setIsFocusing(true);
          focusTimerRef.current = window.setTimeout(() => {
            setIsFocusing(false);
            if (isPlayingRef.current) {
              scheduleNextTick(wordIndexRef.current);
            }
          }, pauseMs);
        } else {
          setIsFocusing(false);
          scheduleNextTick(clamped);
        }
      }
    },
    [clearTimers, persistProgressIfNeeded, scheduleNextTick, totalWords],
  );

  const rewindWords = useCallback(() => {
    const target = findRewindTarget(
      tokens,
      wordIndexRef.current,
      'words',
      settingsRef.current.rewindStep,
    );
    jumpWithFocusPause(target);
  }, [jumpWithFocusPause, tokens]);

  const forwardWords = useCallback(() => {
    jumpWithFocusPause(wordIndexRef.current + settingsRef.current.rewindStep);
  }, [jumpWithFocusPause]);

  const rewindSentence = useCallback(() => {
    const target = findRewindTarget(
      tokens,
      wordIndexRef.current,
      'sentence',
      settingsRef.current.rewindStep,
    );
    jumpWithFocusPause(target);
  }, [jumpWithFocusPause, tokens]);

  const forwardSentence = useCallback(() => {
    const target = findForwardSentenceTarget(tokens, wordIndexRef.current);
    jumpWithFocusPause(target);
  }, [jumpWithFocusPause, tokens]);

  const jumpToStart = useCallback(() => {
    if (totalWords === 0) return;
    jumpWithFocusPause(0);
    onNotify(t.jumpToStartToast);
  }, [jumpWithFocusPause, onNotify, t.jumpToStartToast, totalWords]);

  const jumpToEnd = useCallback(() => {
    if (totalWords === 0) return;
    const lastIdx = totalWords - 1;
    pausePlayback();
    wordIndexRef.current = lastIdx;
    setWordIndex(lastIdx);
    persistProgressIfNeeded(true);
    onNotify(t.jumpToEndToast);
  }, [onNotify, pausePlayback, persistProgressIfNeeded, t.jumpToEndToast, totalWords]);

  const adjustWpm = useCallback(
    (delta: number) => {
      const next = Math.max(100, Math.min(1000, settingsRef.current.wpm + delta));
      onUpdateSettings({ wpm: next });
    },
    [onUpdateSettings],
  );

  const handleBookmarkToggle = useCallback(async () => {
    const idx = wordIndexRef.current;
    const slice = tokens
      .slice(Math.max(0, idx - 3), Math.min(totalWords, idx + 7))
      .map((t) => t.text)
      .join(' ');
    const currentCh = resolvedChapters[tokens[idx]?.chapterIndex ?? 0];
    const prevCount = bookmarks.length;
    const updated = await onToggleBookmark(idx, slice, currentCh?.title);
    setBookmarks(updated);
    onNotify(updated.length > prevCount ? t.bookmarkSaved : t.bookmarkRemoved);
  }, [
    bookmarks.length,
    onNotify,
    onToggleBookmark,
    resolvedChapters,
    t.bookmarkRemoved,
    t.bookmarkSaved,
    tokens,
    totalWords,
  ]);

  const handleDeleteBookmark = useCallback(
    async (bmId: string) => {
      const updated = await onDeleteBookmark(bmId);
      setBookmarks(updated);
    },
    [onDeleteBookmark],
  );

  const handleAddCurrentWordToDict = useCallback(async () => {
    const idx = wordIndexRef.current;
    const tok = tokens[idx];
    if (!tok) return;
    // Извлекаем полное предложение как контекст для словаря
    const start = tok.sentenceStartIndex;
    let end = idx;
    while (end + 1 < tokens.length && tokens[end + 1].sentenceStartIndex === start) {
      end++;
    }
    const sentence = tokens
      .slice(start, Math.min(end + 1, start + 35))
      .map((t) => t.text)
      .join(' ');
    await onAddWordToDictionary(tok.text, sentence, doc.meta.title);
  }, [doc.meta.title, onAddWordToDictionary, tokens]);

  // Горячие клавиши читалки (используем физический e.code — работает на любой раскладке!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.ctrlKey || e.altKey || e.metaKey) return;

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          togglePlay();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          if (e.shiftKey) rewindSentence();
          else rewindWords();
          break;
        case 'ArrowRight':
          e.preventDefault();
          if (e.shiftKey) forwardSentence();
          else forwardWords();
          break;
        case 'ArrowUp':
          e.preventDefault();
          adjustWpm(25);
          break;
        case 'ArrowDown':
          e.preventDefault();
          adjustWpm(-25);
          break;
        case 'Home':
          e.preventDefault();
          jumpToStart();
          break;
        case 'End':
          e.preventDefault();
          jumpToEnd();
          break;
        case 'KeyB':
          e.preventDefault();
          void handleBookmarkToggle();
          break;
        case 'KeyD':
          e.preventDefault();
          if (isPlayingRef.current) pausePlayback();
          void handleAddCurrentWordToDict();
          break;
        case 'KeyT':
          e.preventDefault();
          setTocOpen((v) => !v);
          break;
        case 'KeyF':
        case 'F11':
          e.preventDefault();
          onToggleFullscreen();
          break;
        case 'Escape':
          if (tocOpen) {
            setTocOpen(false);
          } else if (isFullscreen) {
            onToggleFullscreen();
          } else {
            pausePlayback();
            onBackToLibrary();
          }
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    adjustWpm,
    forwardSentence,
    forwardWords,
    handleAddCurrentWordToDict,
    handleBookmarkToggle,
    isFullscreen,
    jumpToEnd,
    jumpToStart,
    onBackToLibrary,
    onToggleFullscreen,
    pausePlayback,
    rewindSentence,
    rewindWords,
    tocOpen,
    togglePlay,
  ]);

  // Скраббер
  const seekByClientX = useCallback(
    (clientX: number) => {
      const el = scrubberRef.current;
      if (!el || totalWords <= 1) return;
      const rect = el.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const idx = Math.round(ratio * (totalWords - 1));
      wordIndexRef.current = idx;
      setWordIndex(idx);
    },
    [totalWords],
  );

  const currentToken = tokens[wordIndex] ?? null;
  const currentChapterIndex = currentToken?.chapterIndex ?? 0;
  const currentChapter = resolvedChapters[currentChapterIndex];

  const currentParagraphTokens = useMemo(() => {
    if (!currentToken) return [];
    const range = paragraphRanges[currentToken.paragraphIndex];
    if (!range) return [];
    return tokens.slice(range.start, range.end);
  }, [currentToken, paragraphRanges, tokens]);

  const progressPct =
    totalWords > 1 ? (wordIndex / (totalWords - 1)) * 100 : 0;

  const remainingWords = Math.max(0, totalWords - 1 - wordIndex);
  const etaText = formatReadingTime(
    estimateRemainingMinutes(remainingWords, settings.wpm, settings.smartPacing),
    settings.language,
  );

  const hasNearbyBookmark = bookmarks.some(
    (b) => Math.abs(b.wordIndex - wordIndex) <= 3,
  );

  const cleanedCurrentWord = currentToken
    ? currentToken.text
        .replace(/^[^\p{L}\p{N}«"“]+|[^\p{L}\p{N}»"”]+$/gu, '')
        .trim()
        .toLowerCase()
    : '';
  const isCurrentInDict =
    cleanedCurrentWord.length > 0 && dictionaryWords.has(cleanedCurrentWord);

  return (
    <div className="reader">
      <div className="reader__main">
        <RsvpStage
          token={currentToken}
          wpm={settings.wpm}
          chapterTitle={currentChapter?.title}
          fontFamily={settings.fontFamily}
          fontSize={settings.fontSize}
          reticleStyle={settings.reticleStyle}
          isPlaying={isPlaying}
          isFocusing={isFocusing}
          activeScan={activeScan}
          trainingRampEnabled={settings.trainingRampEnabled}
          onTogglePlay={togglePlay}
          inDictionary={isCurrentInDict}
          onAddWordToDictionary={() => void handleAddCurrentWordToDict()}
          language={settings.language}
        />

        {settings.showContextOnPause && (
          <ContextOverlay
            visible={!isPlaying}
            language={settings.language}
            paragraphTokens={currentParagraphTokens}
            currentWordIndex={wordIndex}
            onSelectWord={(idx) => {
              wordIndexRef.current = idx;
              setWordIndex(idx);
              persistProgressIfNeeded(true);
            }}
          />
        )}
      </div>

      <footer className={`player ${isPlaying ? 'player--dimmed' : ''}`}>
        <div className="scrubber-wrap">
          <div
            ref={scrubberRef}
            className="scrubber"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              isScrubbingRef.current = true;
              if (isPlayingRef.current) pausePlayback();
              seekByClientX(e.clientX);
            }}
            onPointerMove={(e) => {
              if (!isScrubbingRef.current) return;
              seekByClientX(e.clientX);
            }}
            onPointerUp={() => {
              if (!isScrubbingRef.current) return;
              isScrubbingRef.current = false;
              persistProgressIfNeeded(true);
            }}
          >
            <div className="scrubber__track">
              <div
                className="scrubber__fill"
                style={{ width: `${progressPct}%` }}
              />
              {resolvedChapters.length > 1 &&
                resolvedChapters.length <= 60 &&
                resolvedChapters.map((ch, i) => {
                  const left =
                    totalWords > 1
                      ? (ch.startWordIndex / (totalWords - 1)) * 100
                      : 0;
                  return (
                    <span
                      key={i}
                      className="scrubber__marker"
                      style={{ left: `${left}%` }}
                    />
                  );
                })}
              {bookmarks.map((bm) => {
                const left =
                  totalWords > 1 ? (bm.wordIndex / (totalWords - 1)) * 100 : 0;
                return (
                  <span
                    key={bm.id}
                    className="scrubber__bookmark"
                    style={{ left: `${left}%` }}
                  />
                );
              })}
              <div
                className="scrubber__thumb"
                style={{ left: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="controls">
          <div className="controls__left">
            <span>
              {(wordIndex + 1).toLocaleString(settings.language === 'en' ? 'en-US' : 'ru-RU')} /{' '}
              {totalWords.toLocaleString(settings.language === 'en' ? 'en-US' : 'ru-RU')}
            </span>
            <span>·</span>
            <span>{Math.round(progressPct)}%</span>
            <span>·</span>
            <span>{etaText}</span>
          </div>

          <div className="controls__center">
            <button
              type="button"
              className="transport-btn"
              onClick={jumpToStart}
              title={t.btnJumpStart}
            >
              <ArrowLeftToLine size={15} strokeWidth={1.75} />
            </button>

            <button
              type="button"
              className="transport-btn"
              onClick={rewindSentence}
              title={t.btnPrevSentence}
            >
              <SkipBack size={16} strokeWidth={1.75} />
            </button>

            <button
              type="button"
              className="transport-btn"
              onClick={rewindWords}
              title={t.btnRewindWords(settings.rewindStep)}
            >
              <RotateCcw size={15} strokeWidth={1.75} />
              <span>-{settings.rewindStep}</span>
            </button>

            <button
              type="button"
              className="play-btn"
              onClick={togglePlay}
              title={t.btnPlayPause}
            >
              {isPlaying ? (
                <Pause size={20} fill="currentColor" strokeWidth={1.5} />
              ) : (
                <Play
                  size={20}
                  fill="currentColor"
                  strokeWidth={1.5}
                  style={{ marginLeft: 2 }}
                />
              )}
            </button>

            <button
              type="button"
              className="transport-btn"
              onClick={forwardWords}
              title={t.btnForwardWords(settings.rewindStep)}
            >
              <span>+{settings.rewindStep}</span>
              <RotateCw size={15} strokeWidth={1.75} />
            </button>

            <button
              type="button"
              className="transport-btn"
              onClick={forwardSentence}
              title={t.btnNextSentence}
            >
              <SkipForward size={16} strokeWidth={1.75} />
            </button>

            <button
              type="button"
              className="transport-btn"
              onClick={jumpToEnd}
              title={t.btnJumpEnd}
            >
              <ArrowRightToLine size={15} strokeWidth={1.75} />
            </button>
          </div>

          <div className="controls__right">
            <div className="wpm-pill" title={t.btnWpmHint}>
              <button
                type="button"
                className="wpm-pill__btn"
                onClick={() => adjustWpm(-25)}
                aria-label={t.btnSlower}
              >
                <Minus size={13} strokeWidth={2} />
              </button>
              <span className="wpm-pill__val">
                {settings.wpm}
                <span className="wpm-pill__unit">wpm</span>
              </span>
              <button
                type="button"
                className="wpm-pill__btn"
                onClick={() => adjustWpm(25)}
                aria-label={t.btnFaster}
              >
                <Plus size={13} strokeWidth={2} />
              </button>
            </div>

            <button
              type="button"
              className={`icon-btn ${hasNearbyBookmark ? 'icon-btn--active' : ''}`}
              onClick={() => void handleBookmarkToggle()}
              title={t.btnBookmark}
            >
              <BookmarkIcon
                size={16}
                strokeWidth={1.75}
                fill={hasNearbyBookmark ? 'currentColor' : 'none'}
              />
            </button>

            <button
              type="button"
              className={`icon-btn ${tocOpen ? 'icon-btn--active' : ''}`}
              onClick={() => {
                if (isPlayingRef.current) pausePlayback();
                setTocOpen((v) => !v);
              }}
              title={t.btnToc}
            >
              <List size={16} strokeWidth={1.75} />
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={onToggleFullscreen}
              title={t.btnFullscreen}
            >
              {isFullscreen ? (
                <Minimize2 size={16} strokeWidth={1.75} />
              ) : (
                <Maximize2 size={16} strokeWidth={1.75} />
              )}
            </button>
          </div>
        </div>
      </footer>

      <TocDrawer
        open={tocOpen}
        language={settings.language}
        chapters={resolvedChapters}
        currentChapterIndex={currentChapterIndex}
        bookmarks={bookmarks}
        totalWords={totalWords}
        onJumpToWord={(idx) => {
          wordIndexRef.current = idx;
          setWordIndex(idx);
          persistProgressIfNeeded(true);
        }}
        onDeleteBookmark={(id) => void handleDeleteBookmark(id)}
        onClose={() => setTocOpen(false)}
      />
    </div>
  );
}
