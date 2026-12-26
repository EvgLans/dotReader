import { BookPlus, Check } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import type { TermScanTiming } from '../core/pacing';
import type { RsvpToken } from '../core/tokenizer';
import { getT } from '../i18n/translations';
import type { FontFamilyId, LanguageId, ReticleStyle } from '../types/models';

export interface ActiveTermScan {
  tokenIndex: number;
  timing: TermScanTiming;
}

interface RsvpStageProps {
  token: RsvpToken | null;
  wpm: number;
  chapterTitle?: string;
  fontFamily: FontFamilyId;
  fontSize: number;
  reticleStyle: ReticleStyle;
  isPlaying: boolean;
  isFocusing: boolean;
  activeScan: ActiveTermScan | null;
  trainingRampEnabled: boolean;
  onTogglePlay: () => void;
  inDictionary?: boolean;
  onAddWordToDictionary?: () => void;
  compact?: boolean;
  language?: LanguageId;
}

const FONT_STACK: Record<FontFamilyId, string> = {
  literata: 'var(--font-literata)',
  plex: 'var(--font-plex)',
  andika: 'var(--font-andika)',
  jetbrains: 'var(--font-jetbrains)',
  lexend: 'var(--font-lexend)',
};

const FONT_TRACKING: Record<FontFamilyId, string> = {
  literata: '0em',
  plex: '0.005em',
  andika: '0.025em',
  jetbrains: '-0.01em',
  lexend: '0.02em',
};

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export function RsvpStage({
  token,
  wpm,
  chapterTitle,
  fontFamily,
  fontSize,
  reticleStyle,
  isPlaying,
  isFocusing,
  activeScan,
  trainingRampEnabled,
  onTogglePlay,
  inDictionary,
  onAddWordToDictionary,
  compact = false,
  language = 'ru',
}: RsvpStageProps) {
  const t = getT(language);
  const showTicks = reticleStyle === 'ticks' || reticleStyle === 'dot-ticks';
  const showDot = reticleStyle === 'dot' || reticleStyle === 'dot-ticks';
  const isMinimal = reticleStyle === 'minimal';

  const stageRef = useRef<HTMLDivElement | null>(null);
  const beforeRef = useRef<HTMLSpanElement | null>(null);
  const orpRef = useRef<HTMLSpanElement | null>(null);
  const afterRef = useRef<HTMLSpanElement | null>(null);
  const [fittedSize, setFittedSize] = useState(fontSize);

  const scanDotRef = useRef<HTMLSpanElement | null>(null);
  const scanBeamRef = useRef<HTMLDivElement | null>(null);
  const scanTrailRef = useRef<HTMLDivElement | null>(null);
  const scanRingRef = useRef<HTMLSpanElement | null>(null);

  const isScanning = activeScan !== null && token !== null && activeScan.tokenIndex === token.index;

  // Автоматическая подгонка размера шрифта, чтобы сверхдлинные слова никогда не обрезались
  useLayoutEffect(() => {
    const stageEl = stageRef.current;
    const beforeEl = beforeRef.current;
    const orpEl = orpRef.current;
    const afterEl = afterRef.current;
    if (!stageEl || !orpEl) {
      setFittedSize(fontSize);
      return;
    }

    const stageRect = stageEl.getBoundingClientRect();
    const orpRect = orpEl.getBoundingClientRect();
    const beforeW = beforeEl ? beforeEl.getBoundingClientRect().width : 0;
    const orpW = orpRect.width;
    const afterW = afterEl ? afterEl.getBoundingClientRect().width : 0;

    // Текущий масштаб относительно запрошенного fontSize
    const curSize = fittedSize > 0 ? fittedSize : fontSize;
    const scaleToBase = fontSize / curSize;

    const baseLeftNeed = (beforeW + orpW / 2) * scaleToBase;
    const baseRightNeed = (afterW + orpW / 2) * scaleToBase;

    const axisX = stageRect.width * 0.42;
    const availLeft = Math.max(40, axisX - 20);
    const availRight = Math.max(40, stageRect.width - axisX - 20);

    const ratio = Math.min(
      1,
      baseLeftNeed > 0 ? availLeft / baseLeftNeed : 1,
      baseRightNeed > 0 ? availRight / baseRightNeed : 1,
    );
    const nextSize = Math.max(20, Math.floor(fontSize * ratio));
    if (nextSize !== fittedSize) {
      setFittedSize(nextSize);
    }
  }, [token?.text, fontSize, fontFamily, compact, fittedSize]);

  // 60fps прямая DOM-анимация 3-фазного прохода по сложному термину
  useLayoutEffect(() => {
    const dotEl = scanDotRef.current;
    const beamEl = scanBeamRef.current;
    const trailEl = scanTrailRef.current;
    const ringEl = scanRingRef.current;

    const resetOverlay = () => {
      if (dotEl) dotEl.style.opacity = '0';
      if (beamEl) beamEl.style.opacity = '0';
      if (trailEl) {
        trailEl.style.opacity = '0';
        trailEl.style.width = '0px';
      }
      if (ringEl) {
        ringEl.style.opacity = '0';
        ringEl.style.transform = 'translate(-50%, -50%) scale(0.6)';
      }
    };

    if (!isScanning || !activeScan) {
      resetOverlay();
      return;
    }

    const stageEl = stageRef.current;
    const orpEl = orpRef.current;
    if (!stageEl || !orpEl) return;

    const stageRect = stageEl.getBoundingClientRect();
    const orpRect = orpEl.getBoundingClientRect();
    const beforeRect =
      token && token.before.length > 0 ? beforeRef.current?.getBoundingClientRect() : null;
    const afterRect =
      token && token.after.length > 0 ? afterRef.current?.getBoundingClientRect() : null;

    const wordLeft = Math.max(
      12,
      (beforeRect && beforeRect.width > 0 ? beforeRect.left : orpRect.left) - stageRect.left,
    );
    const wordRight = Math.min(
      stageRect.width - 12,
      (afterRect && afterRect.width > 0 ? afterRect.right : orpRect.right) - stageRect.left,
    );
    const axisX = (orpRect.left + orpRect.right) / 2 - stageRect.left;
    const trailTop = Math.min(stageRect.height - 14, orpRect.bottom - stageRect.top + 6);

    const { prePauseMs, toStartMs, sweepMs, returnMs, settleMs } = activeScan.timing;
    const t0 = prePauseMs;
    const t1 = t0 + toStartMs;
    const t2 = t1 + sweepMs;
    const t3 = t2 + returnMs;
    const t4 = t3 + settleMs;

    if (trailEl) {
      trailEl.style.left = `${wordLeft}px`;
      trailEl.style.top = `${trailTop}px`;
    }
    if (ringEl) {
      ringEl.style.left = `${axisX}px`;
    }

    let rafId = 0;
    const startTime = performance.now();

    const frame = (now: number) => {
      const elapsed = now - startTime;

      if (elapsed <= t0) {
        // Фаза 0: пауза осознания — слово уже на сцене, точка спокойно ждёт на оси прицела
        if (dotEl) {
          dotEl.style.left = `${axisX}px`;
          dotEl.style.opacity = '1';
          dotEl.style.transform = 'translateX(-50%) scale(1)';
        }
        if (beamEl) beamEl.style.opacity = '0';
        if (trailEl) {
          trailEl.style.width = '0px';
          trailEl.style.opacity = '0';
        }
        if (ringEl) ringEl.style.opacity = '0';
      } else if (elapsed <= t1) {
        // Фаза 1: точка мягко снимается с оси прицела к левому краю слова
        const p = easeOutCubic(Math.min(1, (elapsed - t0) / Math.max(1, toStartMs)));
        const x = axisX + (wordLeft - axisX) * p;
        if (dotEl) {
          dotEl.style.left = `${x}px`;
          dotEl.style.opacity = '1';
          dotEl.style.transform = 'translateX(-50%) scale(1.08)';
        }
        if (beamEl) {
          beamEl.style.left = `${x}px`;
          beamEl.style.opacity = String(p * 0.72);
        }
        if (trailEl) {
          trailEl.style.width = '0px';
          trailEl.style.opacity = '0';
        }
        if (ringEl) {
          ringEl.style.opacity = '0';
        }
      } else if (elapsed <= t2) {
        // Фаза 2: плавный проход слева направо по буквам (точка + мягкий луч + тонкая линия-след)
        const p = easeInOutSine(Math.min(1, (elapsed - t1) / Math.max(1, sweepMs)));
        const x = wordLeft + (wordRight - wordLeft) * p;
        if (dotEl) {
          dotEl.style.left = `${x}px`;
          dotEl.style.opacity = '1';
          dotEl.style.transform = 'translateX(-50%) scale(1.12)';
        }
        if (beamEl) {
          beamEl.style.left = `${x}px`;
          beamEl.style.opacity = '0.92';
        }
        if (trailEl) {
          trailEl.style.width = `${Math.max(0, x - wordLeft)}px`;
          trailEl.style.opacity = '0.78';
        }
      } else if (elapsed <= t3) {
        // Фаза 3: плавный возврат точки обратно точно в центр прицела (axisX)
        const p = easeInOutCubic(Math.min(1, (elapsed - t2) / Math.max(1, returnMs)));
        const x = wordRight + (axisX - wordRight) * p;
        const fade = 1 - p;
        if (dotEl) {
          dotEl.style.left = `${x}px`;
          dotEl.style.opacity = '1';
          dotEl.style.transform = `translateX(-50%) scale(${1.12 - 0.12 * p})`;
        }
        if (beamEl) {
          beamEl.style.left = `${x}px`;
          beamEl.style.opacity = String(fade * 0.55);
        }
        if (trailEl) {
          trailEl.style.width = `${Math.max(0, wordRight - wordLeft)}px`;
          trailEl.style.opacity = String(fade * 0.65);
        }
      } else {
        // Фаза 4: «фокус пойман» — короткий импульс-кольцо и спокойная фиксация на точке перед следующим словом
        const rawP = Math.min(1, (elapsed - t3) / Math.max(1, settleMs));
        const ringP = easeOutCubic(Math.min(1, rawP / 0.65));
        if (dotEl) {
          dotEl.style.left = `${axisX}px`;
          dotEl.style.opacity = showDot ? '1' : String(Math.max(0, 1 - rawP * 1.4));
          dotEl.style.transform = 'translateX(-50%) scale(1)';
        }
        if (beamEl) beamEl.style.opacity = '0';
        if (trailEl) trailEl.style.opacity = '0';
        if (ringEl) {
          ringEl.style.left = `${axisX}px`;
          ringEl.style.opacity = rawP < 0.7 ? String((1 - ringP) * 0.8) : '0';
          ringEl.style.transform = `translate(-50%, -50%) scale(${0.7 + ringP * 2.1})`;
        }
      }

      if (elapsed < t4) {
        rafId = window.requestAnimationFrame(frame);
      }
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      resetOverlay();
    };
  }, [activeScan, fittedSize, fontFamily, fontSize, isScanning, showDot, token]);

  return (
    <div className={compact ? 'stage-wrap stage-wrap--compact' : 'stage-wrap'}>
      {!compact && (
        <div className={`stage-chapter ${isPlaying ? 'stage-chapter--dimmed' : ''}`}>
          {chapterTitle || ''}
        </div>
      )}

      <div
        ref={stageRef}
        className={[
          'stage',
          compact ? 'stage--compact' : '',
          isMinimal ? 'stage--minimal' : '',
          reticleStyle === 'dot-ticks' ? 'stage--dot-ticks' : '',
          isFocusing ? 'stage--focusing' : '',
          isScanning ? 'stage--scanning' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        onClick={onTogglePlay}
        aria-label={t.btnPlayPause}
      >
        <div className="stage__reticle" aria-hidden="true">
          {showTicks && (
            <>
              <span className="stage__tick stage__tick--top" />
              <span className="stage__tick stage__tick--bottom" />
            </>
          )}
          {showDot && (
            <>
              <span className="stage__dot stage__dot--top" />
              <span className="stage__dot stage__dot--bottom" />
            </>
          )}
        </div>

        {/* Оверлей 3-фазного прохода по сложному термину */}
        <div className="stage__scan-layer" aria-hidden="true">
          <div ref={scanBeamRef} className="stage__scan-beam" />
          <div ref={scanTrailRef} className="stage__scan-trail" />
          <span ref={scanDotRef} className="stage__scan-dot" />
          <span ref={scanRingRef} className="stage__scan-ring" />
        </div>

        <div
          className="stage__word-track"
          style={{
            fontFamily: FONT_STACK[fontFamily],
            fontSize: `${fittedSize}px`,
            letterSpacing: FONT_TRACKING[fontFamily],
          }}
        >
          <span className="stage__before">
            <span ref={beforeRef}>{token?.before ?? ''}</span>
          </span>
          <span ref={orpRef} className="stage__orp">
            {token?.orp ?? '•'}
          </span>
          <span className="stage__after">
            <span ref={afterRef}>{token?.after ?? ''}</span>
          </span>
        </div>
      </div>

      {!compact && (
        <div className="stage__subbar">
          <span className="stage__wpm-label">
            {t.wpmLabel(wpm, trainingRampEnabled)}
          </span>
          {isFocusing && <span className="stage__focus-badge">{t.focusing}</span>}
          {!isPlaying && token && onAddWordToDictionary && (
            <button
              type="button"
              className={`stage__dict-chip ${inDictionary ? 'stage__dict-chip--saved' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                onAddWordToDictionary();
              }}
              title={t.addToDictionaryHint}
            >
              {inDictionary ? (
                <>
                  <Check size={12} strokeWidth={2.2} />
                  <span>{t.inDictionary}</span>
                </>
              ) : (
                <>
                  <BookPlus size={12} strokeWidth={2} />
                  <span>{t.addToDictionary}</span>
                </>
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
