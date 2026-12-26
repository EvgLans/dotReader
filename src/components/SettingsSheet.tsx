import {
  ArrowUpCircle,
  ChevronDown,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { getT } from '../i18n/translations';
import type {
  AppSettings,
  FontFamilyId,
  LanguageId,
  ReticleStyle,
  TermMode,
  ThemeId,
  UpdaterState,
} from '../types/models';
import { ModalDialog } from './ModalDialog';

interface SettingsSheetProps {
  open: boolean;
  settings: AppSettings;
  updater: UpdaterState;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetDefaults: () => void;
  onReopenOnboarding: () => void;
  onCheckUpdates: () => void;
  onInstallUpdate: () => void;
  onClose: () => void;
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

const FONTS: Array<{ id: FontFamilyId; label: string; css: string }> = [
  { id: 'literata', label: 'Literata', css: 'var(--font-literata)' },
  { id: 'plex', label: 'IBM Plex', css: 'var(--font-plex)' },
  { id: 'andika', label: 'Andika', css: 'var(--font-andika)' },
  { id: 'jetbrains', label: 'JetBrains', css: 'var(--font-jetbrains)' },
  { id: 'lexend', label: 'Lexend', css: 'var(--font-lexend)' },
];

const RETICLES: ReticleStyle[] = ['dot-ticks', 'dot', 'ticks', 'minimal'];
const REWIND_STEPS = [3, 5, 10, 15];

function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`switch ${checked ? 'switch--on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="switch__knob" />
    </button>
  );
}

function ReticleMiniPreview({ style }: { style: ReticleStyle }) {
  const ticks = style === 'ticks' || style === 'dot-ticks';
  const dot = style === 'dot' || style === 'dot-ticks';
  return (
    <span
      className={`reticle-mini ${style === 'minimal' ? 'reticle-mini--minimal' : ''}`}
      aria-hidden="true"
    >
      {ticks && (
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
      {dot && (
        <span
          style={{
            position: 'absolute',
            left: '42%',
            top: ticks ? 5 : 3,
            transform: 'translateX(-50%)',
            width: 4,
            height: 4,
            borderRadius: '50%',
            background: 'var(--accent)',
          }}
        />
      )}
      <span
        style={{
          position: 'absolute',
          left: '42%',
          top: '55%',
          transform: 'translate(-50%, -50%)',
          fontSize: 9,
          fontWeight: 700,
          color: 'var(--accent)',
          fontFamily: 'var(--font-literata)',
        }}
      >
        a
      </span>
    </span>
  );
}

export function SettingsSheet({
  open,
  settings,
  updater,
  onUpdateSettings,
  onResetDefaults,
  onReopenOnboarding,
  onCheckUpdates,
  onInstallUpdate,
  onClose,
}: SettingsSheetProps) {
  const [advancedScanOpen, setAdvancedScanOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const t = getT(settings.language);

  if (!open) return null;

  const themeName = (id: ThemeId) =>
    id === 'paper' ? t.themePaper : id === 'night' ? t.themeNight : t.themeSnow;

  const reticleLabel = (id: ReticleStyle) =>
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

  const termModes: Array<{ id: TermMode; label: string; desc: string }> = [
    { id: 'off', label: t.termModeOff, desc: t.termModeOffDesc },
    { id: 'slow', label: t.termModeSlow, desc: t.termModeSlowDesc },
    { id: 'scan', label: t.termModeScan, desc: t.termModeScanDesc },
  ];

  const getUpdaterMessage = () => {
    switch (updater.status) {
      case 'dev':
        return t.updateDevMsg;
      case 'checking':
        return t.updateCheckingMsg;
      case 'available':
        return t.updateAvailableMsg(updater.availableVersion);
      case 'downloading':
        return t.updateDownloadingMsg(updater.availableVersion, updater.progress ?? 0);
      case 'downloaded':
        return t.updateDownloadedMsg(updater.availableVersion);
      case 'not-available':
        return t.updateLatestMsg;
      case 'error':
        return updater.error || t.updateErrorFallback;
      default:
        return t.updateIdleMsg;
    }
  };

  const handleLanguageSwitch = (lang: LanguageId) => {
    onUpdateSettings({ language: lang });
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <aside
        className="sheet"
        onClick={(e) => e.stopPropagation()}
        aria-label={t.settingsTitle}
      >
        <div className="sheet__header">
          <h2 className="sheet__title">
            <span className="sheet__title-dot" />
            {t.settingsTitle}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t.close}>
            <X size={16} />
          </button>
        </div>

        <div className="sheet__body">
          {/* 0. Язык интерфейса */}
          <section className="settings-section">
            <span className="settings-section__label">{t.secLanguage}</span>
            <div className="segmented">
              <button
                type="button"
                className={`segmented__btn ${
                  settings.language === 'ru' ? 'segmented__btn--active' : ''
                }`}
                onClick={() => handleLanguageSwitch('ru')}
              >
                Русский
              </button>
              <button
                type="button"
                className={`segmented__btn ${
                  settings.language === 'en' ? 'segmented__btn--active' : ''
                }`}
                onClick={() => handleLanguageSwitch('en')}
              >
                English
              </button>
            </div>
          </section>

          {/* 1. Тема */}
          <section className="settings-section">
            <span className="settings-section__label">{t.secAppearance}</span>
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
                        width: 5,
                        height: 5,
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
          </section>

          {/* 2. Прицел */}
          <section className="settings-section">
            <span className="settings-section__label">{t.secReticle}</span>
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
                  <ReticleMiniPreview style={r} />
                  <span>{reticleLabel(r)}</span>
                </button>
              ))}
            </div>
          </section>

          {/* 3. Типографика (включая Lexend для EN) */}
          <section className="settings-section">
            <span className="settings-section__label">{t.secTypography}</span>
            <div className="font-grid font-grid--2x2">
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
                    {f.id === 'lexend' || settings.language === 'en' ? 'Aa' : 'Аа'}
                  </span>
                  <span className="font-card__label">{f.label}</span>
                  <span className="font-card__sub">{fontSub(f.id)}</span>
                </button>
              ))}
            </div>

            <div className="slider-row" style={{ marginTop: 4 }}>
              <div className="slider-row__head">
                <span>{t.wordSize}</span>
                <span className="slider-row__val">{settings.fontSize} px</span>
              </div>
              <input
                type="range"
                className="dot-range"
                min={32}
                max={92}
                step={2}
                value={settings.fontSize}
                onChange={(e) =>
                  onUpdateSettings({ fontSize: Number(e.target.value) })
                }
              />
            </div>
          </section>

          {/* 4. Ритм и перемотка */}
          <section className="settings-section">
            <span className="settings-section__label">{t.secRhythm}</span>

            <div className="slider-row">
              <div className="slider-row__head">
                <span>{t.readingSpeed}</span>
                <span className="slider-row__val">
                  {settings.wpm} {t.wpmUnitFull}
                </span>
              </div>
              <input
                type="range"
                className="dot-range"
                min={100}
                max={1000}
                step={25}
                value={settings.wpm}
                onChange={(e) => onUpdateSettings({ wpm: Number(e.target.value) })}
              />
            </div>

            <div className="toggle-row">
              <div className="toggle-row__text">
                <span className="toggle-row__title">{t.smartPacingTitle}</span>
                <span className="toggle-row__desc">{t.smartPacingDesc}</span>
              </div>
              <Switch
                checked={settings.smartPacing}
                onChange={(v) => onUpdateSettings({ smartPacing: v })}
                label={t.smartPacingTitle}
              />
            </div>

            <div className="settings-card" style={{ gap: 10 }}>
              <div className="slider-row" style={{ gap: 6 }}>
                <div className="slider-row__head">
                  <span style={{ fontWeight: 500 }}>{t.complexTermsTitle}</span>
                </div>
                <div className="segmented">
                  {termModes.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className={`segmented__btn ${
                        settings.termMode === m.id ? 'segmented__btn--active' : ''
                      }`}
                      onClick={() => onUpdateSettings({ termMode: m.id })}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <span className="toggle-row__desc">
                  {termModes.find((m) => m.id === settings.termMode)?.desc}
                </span>
              </div>

              {settings.termMode !== 'off' && (
                <>
                  <div className="slider-row">
                    <div className="slider-row__head">
                      <span>{t.termDelayLabel}</span>
                      <span className="slider-row__val">
                        ×{settings.termDelayScale.toFixed(1)} (+
                        {Math.round((settings.termDelayScale - 1) * 100)}%)
                      </span>
                    </div>
                    <input
                      type="range"
                      className="dot-range"
                      min={1.2}
                      max={2.5}
                      step={0.1}
                      value={settings.termDelayScale}
                      onChange={(e) =>
                        onUpdateSettings({ termDelayScale: Number(e.target.value) })
                      }
                    />
                  </div>

                  <button
                    type="button"
                    className="accordion-trigger"
                    onClick={() => setAdvancedScanOpen((v) => !v)}
                    aria-expanded={advancedScanOpen}
                  >
                    <span>{t.advancedScanTitle}</span>
                    <ChevronDown
                      size={14}
                      className={`accordion-chevron ${
                        advancedScanOpen ? 'accordion-chevron--open' : ''
                      }`}
                    />
                  </button>

                  {advancedScanOpen && (
                    <div className="accordion-body">
                      {settings.termMode === 'scan' && (
                        <div className="slider-row">
                          <div className="slider-row__head">
                            <span>{t.scanDurationLabel}</span>
                            <span className="slider-row__val">
                              ×{settings.scanDurationScale.toFixed(1)}
                            </span>
                          </div>
                          <input
                            type="range"
                            className="dot-range"
                            min={0.6}
                            max={2.0}
                            step={0.1}
                            value={settings.scanDurationScale}
                            onChange={(e) =>
                              onUpdateSettings({
                                scanDurationScale: Number(e.target.value),
                              })
                            }
                          />
                        </div>
                      )}

                      <div className="slider-row">
                        <div className="slider-row__head">
                          <span>{t.complexMinLenLabel}</span>
                          <span className="slider-row__val">
                            {t.lettersUnit(settings.complexWordMinLength)}
                          </span>
                        </div>
                        <input
                          type="range"
                          className="dot-range"
                          min={10}
                          max={18}
                          step={1}
                          value={settings.complexWordMinLength}
                          onChange={(e) =>
                            onUpdateSettings({
                              complexWordMinLength: Number(e.target.value),
                            })
                          }
                        />
                      </div>

                      <div className="slider-row" style={{ gap: 6 }}>
                        <div className="slider-row__head">
                          <span>{t.complexLevelLabel}</span>
                        </div>
                        <div className="segmented">
                          <button
                            type="button"
                            className={`segmented__btn ${
                              settings.complexWordLevel === 1
                                ? 'segmented__btn--active'
                                : ''
                            }`}
                            onClick={() => onUpdateSettings({ complexWordLevel: 1 })}
                          >
                            {t.complexLevel1}
                          </button>
                          <button
                            type="button"
                            className={`segmented__btn ${
                              settings.complexWordLevel === 2
                                ? 'segmented__btn--active'
                                : ''
                            }`}
                            onClick={() => onUpdateSettings({ complexWordLevel: 2 })}
                          >
                            {t.complexLevel2}
                          </button>
                        </div>
                      </div>

                      <div className="accordion-sublist">
                        <div className="toggle-row" style={{ padding: '4px 0' }}>
                          <span className="toggle-row__title" style={{ fontSize: 12.5 }}>
                            {t.scanYearsLabel}
                          </span>
                          <Switch
                            checked={settings.scanYears}
                            onChange={(v) => onUpdateSettings({ scanYears: v })}
                            label={t.scanYearsLabel}
                          />
                        </div>

                        <div className="toggle-row" style={{ padding: '4px 0' }}>
                          <span className="toggle-row__title" style={{ fontSize: 12.5 }}>
                            {t.scanQuotesLabel}
                          </span>
                          <Switch
                            checked={settings.scanQuotes}
                            onChange={(v) => onUpdateSettings({ scanQuotes: v })}
                            label={t.scanQuotesLabel}
                          />
                        </div>

                        <div className="toggle-row" style={{ padding: '4px 0' }}>
                          <span className="toggle-row__title" style={{ fontSize: 12.5 }}>
                            {t.scanNamesLabel}
                          </span>
                          <Switch
                            checked={settings.scanNames}
                            onChange={(v) => onUpdateSettings({ scanNames: v })}
                            label={t.scanNamesLabel}
                          />
                        </div>

                        <div className="toggle-row" style={{ padding: '4px 0' }}>
                          <span className="toggle-row__title" style={{ fontSize: 12.5 }}>
                            {t.scanAcronymsLabel}
                          </span>
                          <Switch
                            checked={settings.scanAcronyms}
                            onChange={(v) => onUpdateSettings({ scanAcronyms: v })}
                            label={t.scanAcronymsLabel}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="toggle-row">
              <div className="toggle-row__text">
                <span className="toggle-row__title">{t.rampResumeTitle}</span>
                <span className="toggle-row__desc">{t.rampResumeDesc}</span>
              </div>
              <Switch
                checked={settings.rampUpOnResume}
                onChange={(v) => onUpdateSettings({ rampUpOnResume: v })}
                label={t.rampResumeTitle}
              />
            </div>

            <div className="toggle-row">
              <div className="toggle-row__text">
                <span className="toggle-row__title">{t.contextOnPauseTitle}</span>
                <span className="toggle-row__desc">{t.contextOnPauseDesc}</span>
              </div>
              <Switch
                checked={settings.showContextOnPause}
                onChange={(v) => onUpdateSettings({ showContextOnPause: v })}
                label={t.contextOnPauseTitle}
              />
            </div>

            <div className="slider-row" style={{ marginTop: 4 }}>
              <div className="slider-row__head">
                <span>{t.rewindStepLabel}</span>
                <span className="slider-row__val">
                  {t.wordsShort(settings.rewindStep)}
                </span>
              </div>
              <div className="segmented">
                {REWIND_STEPS.map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`segmented__btn ${
                      settings.rewindStep === st ? 'segmented__btn--active' : ''
                    }`}
                    onClick={() => onUpdateSettings({ rewindStep: st })}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="slider-row" style={{ marginTop: 6 }}>
              <div className="slider-row__head">
                <span>{t.rewindPauseLabel}</span>
                <span className="slider-row__val">
                  {settings.rewindPauseMs} {t.msUnit}
                </span>
              </div>
              <input
                type="range"
                className="dot-range"
                min={0}
                max={1000}
                step={50}
                value={settings.rewindPauseMs}
                onChange={(e) =>
                  onUpdateSettings({ rewindPauseMs: Number(e.target.value) })
                }
              />
            </div>
          </section>

          {/* 5. Режим Разгон */}
          <section className="settings-section">
            <span className="settings-section__label">{t.secTraining}</span>
            <div className="settings-card">
              <div className="toggle-row" style={{ padding: 0 }}>
                <div className="toggle-row__text">
                  <span className="toggle-row__title">{t.trainingTitle}</span>
                  <span className="toggle-row__desc">
                    {t.trainingDesc(settings.trainingStepWords)}
                  </span>
                </div>
                <Switch
                  checked={settings.trainingRampEnabled}
                  onChange={(v) => onUpdateSettings({ trainingRampEnabled: v })}
                  label={t.trainingTitle}
                />
              </div>

              {settings.trainingRampEnabled && (
                <>
                  <div className="slider-row">
                    <div className="slider-row__head">
                      <span>{t.targetSpeedLabel}</span>
                      <span className="slider-row__val">
                        {settings.trainingTargetWpm} {t.wpmUnitFull}
                      </span>
                    </div>
                    <input
                      type="range"
                      className="dot-range"
                      min={250}
                      max={1000}
                      step={25}
                      value={settings.trainingTargetWpm}
                      onChange={(e) =>
                        onUpdateSettings({ trainingTargetWpm: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="slider-row">
                    <div className="slider-row__head">
                      <span>{t.stepAddLabel}</span>
                      <span className="slider-row__val">
                        +{settings.trainingStepWpm} WPM
                      </span>
                    </div>
                    <div className="segmented">
                      {[10, 25, 50].map((v) => (
                        <button
                          key={v}
                          type="button"
                          className={`segmented__btn ${
                            settings.trainingStepWpm === v ? 'segmented__btn--active' : ''
                          }`}
                          onClick={() => onUpdateSettings({ trainingStepWpm: v })}
                        >
                          +{v}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </section>

          {/* 6. Автообновления через GitHub */}
          <section className="settings-section">
            <span className="settings-section__label">{t.secUpdates}</span>
            <div className="settings-card">
              <div className="updater-head">
                <span className="updater-version">
                  dotReader v{updater.currentVersion}
                </span>
                {updater.status === 'downloaded' ? (
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ height: 30, padding: '0 12px', fontSize: 12 }}
                    onClick={onInstallUpdate}
                  >
                    <ArrowUpCircle size={14} />
                    <span>{t.restartBtn}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ height: 30, padding: '0 12px', fontSize: 12 }}
                    disabled={
                      updater.status === 'checking' || updater.status === 'downloading'
                    }
                    onClick={onCheckUpdates}
                  >
                    {updater.status === 'checking' || updater.status === 'downloading' ? (
                      <Loader2 size={13} className="spin" />
                    ) : (
                      <RefreshCw size={13} />
                    )}
                    <span>{t.checkBtn}</span>
                  </button>
                )}
              </div>

              <div className="updater-status">{getUpdaterMessage()}</div>

              {updater.status === 'downloading' && (
                <div className="updater-progress">
                  <div
                    className="updater-progress__fill"
                    style={{ width: `${updater.progress ?? 0}%` }}
                  />
                </div>
              )}

              <div className="toggle-row" style={{ padding: '4px 0 0' }}>
                <div className="toggle-row__text">
                  <span className="toggle-row__title" style={{ fontSize: 12.5 }}>
                    {t.checkOnStartup}
                  </span>
                </div>
                <Switch
                  checked={settings.autoCheckUpdates}
                  onChange={(v) => onUpdateSettings({ autoCheckUpdates: v })}
                  label={t.checkOnStartup}
                />
              </div>
            </div>
          </section>

          {/* 7. Шпаргалка клавиш */}
          <section className="settings-section">
            <span className="settings-section__label">{t.secHotkeys}</span>
            <div className="hotkey-list">
              <span>{t.hkPlayPause}</span>
              <span className="kbd">Space</span>
              <span>{t.hkRewind}</span>
              <span>
                <span className="kbd">←</span> <span className="kbd">→</span>
              </span>
              <span>{t.hkSentence}</span>
              <span>
                <span className="kbd">Shift</span> + <span className="kbd">←/→</span>
              </span>
              <span>{t.hkStartEnd}</span>
              <span>
                <span className="kbd">Home</span> <span className="kbd">End</span>
              </span>
              <span>{t.hkSpeed}</span>
              <span>
                <span className="kbd">↑</span> <span className="kbd">↓</span>
              </span>
              <span>{t.hkDict}</span>
              <span className="kbd">D</span>
              <span>{t.hkBookmark}</span>
              <span className="kbd">B</span>
              <span>{t.hkToc}</span>
              <span className="kbd">T</span>
              <span>{t.hkFullscreen}</span>
              <span className="kbd">F</span>
            </div>
          </section>

          {/* 8. Мастер настройки и Сброс настроек по умолчанию */}
          <section className="settings-section settings-footer-actions">
            <button
              type="button"
              className="btn-secondary"
              style={{ width: '100%' }}
              onClick={() => {
                onClose();
                onReopenOnboarding();
              }}
            >
              <Sparkles size={14} strokeWidth={1.75} />
              <span>{t.reopenOnboardingBtn}</span>
            </button>

            <button
              type="button"
              className="btn-danger-ghost"
              onClick={() => setConfirmResetOpen(true)}
            >
              <RotateCcw size={14} strokeWidth={1.75} />
              <span>{t.resetDefaultsBtn}</span>
            </button>
          </section>
        </div>
      </aside>

      <ModalDialog
        open={confirmResetOpen}
        title={t.resetModalTitle}
        onClose={() => setConfirmResetOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setConfirmResetOpen(false)}
            >
              {t.cancel}
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                setConfirmResetOpen(false);
                onResetDefaults();
              }}
            >
              {t.resetConfirmBtn}
            </button>
          </>
        }
      >
        <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.6, color: 'var(--text-secondary)' }}>
          {t.resetModalBody}
        </p>
      </ModalDialog>
    </div>
  );
}
