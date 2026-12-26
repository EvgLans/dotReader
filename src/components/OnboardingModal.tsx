import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Gauge,
  RotateCcw,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getTermScanTiming, getTokenDurationMs, shouldScanTerm } from '../core/pacing';
import { tokenizeDocument } from '../core/tokenizer';
import { getT } from '../i18n/translations';
import type {
  AppSettings,
  FontFamilyId,
  LanguageId,
  ReticleStyle,
  TermMode,
  ThemeId,
} from '../types/models';
import { RsvpStage, type ActiveTermScan } from './RsvpStage';

interface OnboardingModalProps {
  open: boolean;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onFinishToCalibration: () => void;
  onFinishToGuide: () => void;
  onFinishToShelf: () => void;
}

const THEMES: Array<{
  id: ThemeId;
  bg: string;
  text: string;
  accent: string;
}> = [
  { id: 'paper', bg: '#F2F0E6', text: '#1B1A17', accent: '#9E1F28' },
  { id: 'night', bg: '#151518', text: '#ECE9E1', accent: '#E24A56' },
  { id: 'snow', bg: '#FFFFFF', text: '#111114', accent: '#D62828' },
];

const RETICLES: ReticleStyle[] = ['dot-ticks', 'dot', 'ticks', 'minimal'];

const FONTS: Array<{ id: FontFamilyId; label: string; css: string }> = [
  { id: 'literata', label: 'Literata', css: 'var(--font-literata)' },
  { id: 'plex', label: 'IBM Plex', css: 'var(--font-plex)' },
  { id: 'andika', label: 'Andika', css: 'var(--font-andika)' },
  { id: 'jetbrains', label: 'JetBrains', css: 'var(--font-jetbrains)' },
  { id: 'lexend', label: 'Lexend', css: 'var(--font-lexend)' },
];

export function OnboardingModal({
  open,
  settings,
  onUpdateSettings,
  onFinishToCalibration,
  onFinishToGuide,
  onFinishToShelf,
}: OnboardingModalProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [demoIndex, setDemoIndex] = useState(0);
  const [demoScan, setDemoScan] = useState<ActiveTermScan | null>(null);
  const [demoNonce, setDemoNonce] = useState(0);
  const timerRef = useRef<number | null>(null);

  const t = getT(settings.language);

  // Токен статического превью для шагов 1–3
  const previewToken = useMemo(() => {
    const { tokens } = tokenizeDocument([t.onbPreviewWord], [], {
      groupNames: false,
      groupQuotes: false,
    });
    return tokens[0] ?? null;
  }, [t.onbPreviewWord]);

  // Живая фраза для наглядного сравнения «Замедление» vs «Проход» на шаге 4
  const demoTokens = useMemo(() => {
    const phrase =
      settings.language === 'en'
        ? 'Smooth rhythm meets phenomenology in flow.'
        : 'Ровный ритм встречает трансцендентальный термин легко.';
    return tokenizeDocument([phrase], [], {
      groupNames: false,
      groupQuotes: false,
      complexWordMinLength: 12,
      complexWordLevel: 2,
    }).tokens;
  }, [settings.language]);

  // Запускаем живую зацикленную демонстрацию на шаге 4
  useEffect(() => {
    if (!open || step !== 4 || demoTokens.length === 0) {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      setDemoScan(null);
      return;
    }

    let cancelled = false;
    setDemoIndex(0);
    setDemoScan(null);

    const runAt = (idx: number) => {
      if (cancelled) return;
      const tok = demoTokens[idx];
      setDemoIndex(idx);

      const mode: TermMode = settings.termMode === 'off' ? 'slow' : settings.termMode;
      const doScan = shouldScanTerm(tok, mode);
      let ms: number;
      if (doScan) {
        const timing = getTermScanTiming(tok, 250, settings.termDelayScale, settings.scanDurationScale);
        setDemoScan({ tokenIndex: tok.index, timing });
        ms = timing.totalMs;
      } else {
        setDemoScan(null);
        ms = getTokenDurationMs(tok, 250, true, 1, mode, settings.termDelayScale);
      }

      timerRef.current = window.setTimeout(() => {
        if (cancelled) return;
        const nextIdx = (idx + 1) % demoTokens.length;
        // Короткая пауза перед повтором цикла
        if (nextIdx === 0) {
          setDemoScan(null);
          timerRef.current = window.setTimeout(() => runAt(0), 550);
        } else {
          runAt(nextIdx);
        }
      }, ms);
    };

    timerRef.current = window.setTimeout(() => runAt(0), 180);

    return () => {
      cancelled = true;
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      setDemoScan(null);
    };
  }, [
    demoNonce,
    demoTokens,
    open,
    settings.scanDurationScale,
    settings.termDelayScale,
    settings.termMode,
    step,
  ]);

  if (!open) return null;

  const themeName = (id: ThemeId) =>
    id === 'paper' ? t.themePaper : id === 'night' ? t.themeNight : t.themeSnow;

  const reticleName = (id: ReticleStyle) =>
    id === 'dot-ticks'
      ? t.reticleDotTicks
      : id === 'dot'
        ? t.reticleDot
        : id === 'ticks'
          ? t.reticleTicks
          : t.reticleMinimal;

  const fontSub = (id: FontFamilyId) =>
    id === 'literata'
      ? t.fontSubLiterata
      : id === 'plex'
        ? t.fontSubPlex
        : id === 'andika'
          ? t.fontSubAndika
          : id === 'jetbrains'
            ? t.fontSubJetbrains
            : t.fontSubLexend;

  const handleLangChange = (lang: LanguageId) => {
    onUpdateSettings({ language: lang });
  };

  const activeStageToken = step === 4 ? demoTokens[demoIndex] ?? previewToken : previewToken;

  return (
    <div className="onb-backdrop">
      <div className="onb-card" role="dialog" aria-modal="true" aria-label="dotReader Setup">
        {/* Верхняя строка: шаги (всего 4) + переключатель языка */}
        <div className="onb-top">
          <div className="onb-steps">
            <div className="onb-dots" aria-hidden="true">
              {[1, 2, 3, 4].map((n) => (
                <span
                  key={n}
                  className={[
                    'onb-dot',
                    step === n ? 'onb-dot--active' : '',
                    step > n ? 'onb-dot--done' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                />
              ))}
            </div>
            <span className="onb-step-label">
              {step <= 4 ? t.onbStepOf(step, 4) : t.onbFinish}
            </span>
          </div>

          <div className="onb-top-right">
            <div className="segmented" style={{ width: 92 }}>
              <button
                type="button"
                className={`segmented__btn ${
                  settings.language === 'ru' ? 'segmented__btn--active' : ''
                }`}
                style={{ height: 24, fontSize: 11.5 }}
                onClick={() => handleLangChange('ru')}
              >
                RU
              </button>
              <button
                type="button"
                className={`segmented__btn ${
                  settings.language === 'en' ? 'segmented__btn--active' : ''
                }`}
                style={{ height: 24, fontSize: 11.5 }}
                onClick={() => handleLangChange('en')}
              >
                EN
              </button>
            </div>

            {step <= 4 && (
              <button
                type="button"
                className="icon-btn"
                style={{ fontSize: 12 }}
                onClick={onFinishToShelf}
              >
                {t.onbSkip}
              </button>
            )}
          </div>
        </div>

        {/* Основное содержимое шага */}
        {step <= 4 ? (
          <div className="onb-body">
            <div className="onb-head">
              <h2 className="onb-title">
                {step === 1
                  ? t.onbStep1Title
                  : step === 2
                    ? t.onbStep2Title
                    : step === 3
                      ? t.onbStep3Title
                      : t.onbStep4Title}
              </h2>
              <p className="onb-sub">
                {step === 1
                  ? t.onbStep1Sub
                  : step === 2
                    ? t.onbStep2Sub
                    : step === 3
                      ? t.onbStep3Sub
                      : t.onbStep4Sub}
              </p>
            </div>

            {/* Живая мини-сцена чтения, реагирующая на каждый клик */}
            <div className="onb-preview-box">
              <RsvpStage
                token={activeStageToken}
                wpm={settings.wpm}
                fontFamily={settings.fontFamily}
                fontSize={Math.min(settings.fontSize, 52)}
                reticleStyle={settings.reticleStyle}
                isPlaying={step === 4}
                isFocusing={false}
                activeScan={step === 4 ? demoScan : null}
                trainingRampEnabled={false}
                onTogglePlay={() => {
                  if (step === 4) setDemoNonce((n) => n + 1);
                }}
                compact
                language={settings.language}
              />
            </div>

            {/* Контролы конкретного шага */}
            <div className="onb-controls">
              {step === 1 && (
                <div className="theme-grid">
                  {THEMES.map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      className={`theme-card ${
                        settings.theme === th.id ? 'theme-card--active' : ''
                      }`}
                      onClick={() => onUpdateSettings({ theme: th.id })}
                    >
                      <div
                        className="theme-card__preview"
                        style={{ background: th.bg, color: th.text }}
                      >
                        <span
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: '50%',
                            background: th.accent,
                          }}
                        />
                        <span>
                          d<span style={{ color: th.accent, fontWeight: 700 }}>o</span>t
                        </span>
                      </div>
                      <span className="theme-card__name">{themeName(th.id)}</span>
                    </button>
                  ))}
                </div>
              )}

              {step === 2 && (
                <div className="reticle-grid">
                  {RETICLES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={`reticle-card ${
                        settings.reticleStyle === r ? 'reticle-card--active' : ''
                      }`}
                      onClick={() => onUpdateSettings({ reticleStyle: r })}
                    >
                      <span
                        className={`reticle-mini ${
                          r === 'minimal' ? 'reticle-mini--minimal' : ''
                        }`}
                      >
                        {(r === 'ticks' || r === 'dot-ticks') && (
                          <>
                            <span
                              style={{
                                position: 'absolute',
                                left: '42%',
                                top: 0,
                                width: 1.5,
                                height: 4,
                                background: 'var(--guide-line)',
                              }}
                            />
                            <span
                              style={{
                                position: 'absolute',
                                left: '42%',
                                bottom: 0,
                                width: 1.5,
                                height: 4,
                                background: 'var(--guide-line)',
                              }}
                            />
                          </>
                        )}
                        {(r === 'dot' || r === 'dot-ticks') && (
                          <span
                            style={{
                              position: 'absolute',
                              left: '42%',
                              top: r === 'dot-ticks' ? 5 : 3,
                              transform: 'translateX(-50%)',
                              width: 4,
                              height: 4,
                              borderRadius: '50%',
                              background: 'var(--accent)',
                            }}
                          />
                        )}
                      </span>
                      <span>{reticleName(r)}</span>
                    </button>
                  ))}
                </div>
              )}

              {step === 3 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div className="onb-font-row">
                    {FONTS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        className={`font-card ${
                          settings.fontFamily === f.id ? 'font-card--active' : ''
                        }`}
                        onClick={() => onUpdateSettings({ fontFamily: f.id })}
                      >
                        <span className="font-card__glyph" style={{ fontFamily: f.css }}>
                          {settings.language === 'en' ? 'Aa' : 'Аа'}
                        </span>
                        <span className="font-card__label">{f.label}</span>
                        <span className="font-card__sub">{fontSub(f.id)}</span>
                      </button>
                    ))}
                  </div>

                  <div className="slider-row">
                    <div className="slider-row__head">
                      <span>{t.wordSize}</span>
                      <span className="slider-row__val">{settings.fontSize} px</span>
                    </div>
                    <input
                      type="range"
                      className="dot-range"
                      min={32}
                      max={88}
                      step={2}
                      value={settings.fontSize}
                      onChange={(e) =>
                        onUpdateSettings({ fontSize: Number(e.target.value) })
                      }
                    />
                  </div>
                </div>
              )}

              {step === 4 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div className="onb-compare-grid">
                    <button
                      type="button"
                      className={`onb-choice-card ${
                        settings.termMode === 'slow' ? 'onb-choice-card--active' : ''
                      }`}
                      onClick={() => {
                        onUpdateSettings({ termMode: 'slow' });
                        setDemoNonce((n) => n + 1);
                      }}
                    >
                      <span className="onb-choice-card__title">{t.termModeSlow}</span>
                      <span className="onb-choice-card__desc">{t.termModeSlowDesc}</span>
                    </button>

                    <button
                      type="button"
                      className={`onb-choice-card ${
                        settings.termMode === 'scan' ? 'onb-choice-card--active' : ''
                      }`}
                      onClick={() => {
                        onUpdateSettings({ termMode: 'scan' });
                        setDemoNonce((n) => n + 1);
                      }}
                    >
                      <span className="onb-choice-card__title">{t.termModeScan}</span>
                      <span className="onb-choice-card__desc">{t.termModeScanDesc}</span>
                    </button>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'center' }}>
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ fontSize: 12 }}
                      onClick={() => setDemoNonce((n) => n + 1)}
                    >
                      <RotateCcw size={13} />
                      <span>{t.onbReplayDemo}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Финальный слайд: предложение пройти калибровку и прочитать гид */
          <div className="onb-final">
            <span className="onb-final__dot" />
            <h2 className="onb-title">{t.onbFinalTitle}</h2>
            <p className="onb-sub" style={{ maxWidth: 460 }}>
              {t.onbFinalSub}
            </p>

            <div className="onb-final-actions">
              <button
                type="button"
                className="btn-primary"
                style={{ height: 42, padding: '0 20px' }}
                onClick={onFinishToCalibration}
              >
                <Gauge size={16} />
                <span>{t.onbRunCalibration}</span>
              </button>

              <button
                type="button"
                className="btn-secondary"
                style={{ height: 42, padding: '0 18px' }}
                onClick={onFinishToGuide}
              >
                <BookOpen size={16} />
                <span>{t.onbOpenGuide}</span>
              </button>

              <button
                type="button"
                className="icon-btn"
                style={{ height: 42, padding: '0 14px' }}
                onClick={onFinishToShelf}
              >
                {t.onbGoToShelf}
              </button>
            </div>
          </div>
        )}

        {/* Подвал: напоминание, что всё можно поменять позже + навигация */}
        <div className="onb-footer">
          <span className="onb-footer__hint">{t.onbHintAlwaysEditable}</span>

          {step <= 4 && (
            <div className="onb-footer__nav">
              {step > 1 && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s))}
                >
                  <ArrowLeft size={14} />
                  <span>{t.onbBack}</span>
                </button>
              )}

              <button
                type="button"
                className="btn-primary"
                onClick={() => setStep((s) => (s < 5 ? ((s + 1) as 1 | 2 | 3 | 4 | 5) : 5))}
              >
                <span>{step === 4 ? t.onbFinish : t.onbNext}</span>
                {step === 4 ? <Check size={14} /> : <ArrowRight size={14} />}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
