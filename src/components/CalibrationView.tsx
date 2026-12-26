import { Check, Gauge, Play, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { tokenizeDocument } from '../core/tokenizer';
import { getT } from '../i18n/translations';
import type { AppSettings } from '../types/models';
import { RsvpStage } from './RsvpStage';

interface CalibrationViewProps {
  settings: AppSettings;
  onApplyCalibration: (patch: Partial<AppSettings>) => void;
  onPlayingChange: (playing: boolean) => void;
  onBackToLibrary: () => void;
  onNotify: (msg: string) => void;
}

const CALIBRATION_RU = [
  'Сейчас скорость чтения совсем спокойная, чтобы глаза успели привыкнуть к красной точке и поймать ровный ритм. Не старайтесь проговаривать слова губами — просто смотрите в центр и позволяйте смыслу складываться самому.',
  'Каждые несколько слов темп будет незаметно расти. Сначала перемены почти не ощущаются: текст льётся свободно, образы возникают в голове легко и без напряжения, как во время интересного разговора.',
  'Постепенно поток становится быстрее. В какой-то момент появляется лёгкий азарт: мозг удивительным образом успевает схватывать целые фразы, даже когда внутренний голос уже не поспевает озвучивать каждый слог.',
  'Это и есть граница между обычным чтением и скорочтением. Удерживайте взгляд ровно на красной точке, не бегая глазами по краям экрана — периферийное зрение само достроит края длинных слов.',
  'Сейчас скорость уже ощутимо выше средней. Если смысл каждого предложения по-прежнему остаётся ясным, держитесь дальше — идёт поиск настоящего предела восприятия.',
  'Внимание становится острым, как луч прожектора. Стоит отвлечься на полсекунды — и пара слов пролетит мимо, но если сохранять спокойствие, сознание гибко подстраивается под ускоряющийся ритм.',
  'Приближается зона экстремальных скоростей. Многие читатели сдаются именно здесь, когда поток превращается в стремительную реку символов. Нажмите пробел ровно в ту секунду, когда смысл начнёт ускользать!',
  'Невероятный темп! Если эти строки всё ещё складываются в ясную мысль, скорость обработки визуальной информации по-настоящему впечатляет. Остаётся последний рывок до финиша забега.',
];

const CALIBRATION_EN = [
  'The reading pace starts completely calm so your eyes can settle onto the red dot and catch a steady rhythm. Try not to pronounce every syllable silently — simply rest your gaze in the center and let meaning form naturally.',
  'Every few words the pace climbs gently upward. At first the shift is barely noticeable: ideas flow smoothly, and images appear in your mind effortlessly, just like listening to an engaging story.',
  'Gradually the stream picks up speed. Soon a quiet momentum takes over: your brain captures whole phrases at once even when your inner voice can no longer keep up with every single word.',
  'This is the threshold between everyday reading and true RSVP speed reading. Keep your gaze anchored on the red dot instead of scanning sideways — peripheral vision effortlessly completes the edges of longer words.',
  'By now the pace is well above average. If every sentence still feels crystal clear, stay locked in and keep riding the wave — we are discovering your genuine comprehension ceiling.',
  'Focus narrows into a sharp beam. Blink away for half a second and two words vanish, yet when you stay relaxed, your mind adapts to the accelerating cadence with surprising ease.',
  'You are now entering the high-velocity zone where the stream turns into a rapid river of words. Press Space the exact moment comprehension begins to slip away!',
  'Extraordinary speed! If these lines still make complete sense, your visual processing speed is truly impressive. Just a few final words left to the finish line of this calibration sprint.',
];

const WPM_LADDER = [
  180, 200, 225, 250, 275, 300, 330, 360, 395, 430, 470, 515, 560, 610, 665, 725, 790, 860, 930,
];
const WORDS_PER_STEP = 9;

type Phase = 'intro' | 'running' | 'result';

export function CalibrationView({
  settings,
  onApplyCalibration,
  onPlayingChange,
  onBackToLibrary,
  onNotify,
}: CalibrationViewProps) {
  const t = getT(settings.language);

  const { tokens } = useMemo(
    () =>
      tokenizeDocument(
        settings.language === 'en' ? CALIBRATION_EN : CALIBRATION_RU,
        [],
        {
          groupQuotes: false,
          groupNames: false,
        },
      ),
    [settings.language],
  );

  const [phase, setPhase] = useState<Phase>('intro');
  const [wordIndex, setWordIndex] = useState(0);
  const [currentWpm, setCurrentWpm] = useState(WPM_LADDER[0]);
  const [stoppedWpm, setStoppedWpm] = useState(WPM_LADDER[0]);

  const timerRef = useRef<number | null>(null);
  const phaseRef = useRef<Phase>(phase);
  phaseRef.current = phase;

  const wpmRef = useRef(currentWpm);
  wpmRef.current = currentWpm;

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    onPlayingChange(phase === 'running');
    return () => onPlayingChange(false);
  }, [onPlayingChange, phase]);

  useEffect(() => clearTimer, [clearTimer]);

  const finishRun = useCallback(
    (finalWpm: number) => {
      clearTimer();
      setStoppedWpm(finalWpm);
      setPhase('result');
      phaseRef.current = 'result';
      if (!settings.bestCalibrationWpm || finalWpm > settings.bestCalibrationWpm) {
        onApplyCalibration({ bestCalibrationWpm: finalWpm });
      }
    },
    [clearTimer, onApplyCalibration, settings.bestCalibrationWpm],
  );

  const scheduleNext = useCallback(
    (idx: number) => {
      if (phaseRef.current !== 'running') return;
      const tier = Math.min(
        WPM_LADDER.length - 1,
        Math.floor(idx / WORDS_PER_STEP),
      );
      const wpm = WPM_LADDER[tier];
      wpmRef.current = wpm;
      setCurrentWpm(wpm);

      const baseMs = Math.round(60000 / wpm);
      const token = tokens[idx];
      const pause = token?.isSentenceEnd ? Math.round(baseMs * 1.45) : baseMs;

      timerRef.current = window.setTimeout(() => {
        if (phaseRef.current !== 'running') return;
        const nextIdx = idx + 1;
        if (nextIdx >= tokens.length) {
          finishRun(wpm);
          return;
        }
        setWordIndex(nextIdx);
        scheduleNext(nextIdx);
      }, pause);
    },
    [finishRun, tokens],
  );

  const startRun = useCallback(() => {
    clearTimer();
    setWordIndex(0);
    setCurrentWpm(WPM_LADDER[0]);
    wpmRef.current = WPM_LADDER[0];
    setPhase('running');
    phaseRef.current = 'running';
    scheduleNext(0);
  }, [clearTimer, scheduleNext]);

  const handleToggleAction = useCallback(() => {
    if (phaseRef.current === 'intro') {
      startRun();
    } else if (phaseRef.current === 'running') {
      finishRun(wpmRef.current);
    }
  }, [finishRun, startRun]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleToggleAction();
      } else if (e.code === 'Escape') {
        clearTimer();
        onBackToLibrary();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clearTimer, handleToggleAction, onBackToLibrary]);

  const recommendedWpm = Math.max(
    150,
    Math.min(750, Math.round((stoppedWpm * 0.74) / 25) * 25),
  );
  const recommendedPauseMs =
    stoppedWpm >= 500 ? 350 : stoppedWpm >= 360 ? 450 : 550;

  const isNewRecord =
    settings.bestCalibrationWpm !== undefined &&
    stoppedWpm >= settings.bestCalibrationWpm &&
    phase === 'result';

  return (
    <div className="reader">
      <div className="reader__main">
        {phase === 'result' ? (
          <div className="calib-card">
            <div className="calib-card__badge">
              <Gauge size={14} />
              <span>{isNewRecord ? t.calibNewRecord : t.calibResultBadge}</span>
            </div>

            <div className="calib-card__score">
              <span className="calib-card__num">{stoppedWpm}</span>
              <span className="calib-card__unit">{t.calibLimitUnit}</span>
            </div>

            <p className="calib-card__text">{t.calibExplanation}</p>

            <div className="calib-recs">
              <div className="calib-recs__item">
                <span className="calib-recs__label">{t.calibRecSpeed}</span>
                <span className="calib-recs__val">
                  {recommendedWpm} {t.wpmUnitFull}
                </span>
              </div>
              <div className="calib-recs__item">
                <span className="calib-recs__label">{t.calibRecPause}</span>
                <span className="calib-recs__val">
                  {recommendedPauseMs} {t.msUnit}
                </span>
              </div>
              {settings.bestCalibrationWpm ? (
                <div className="calib-recs__item">
                  <span className="calib-recs__label">{t.calibBestRecord}</span>
                  <span className="calib-recs__val">
                    {settings.bestCalibrationWpm} {t.wpmUnitFull}
                  </span>
                </div>
              ) : null}
            </div>

            <div className="calib-actions">
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  onApplyCalibration({
                    wpm: recommendedWpm,
                    rewindPauseMs: recommendedPauseMs,
                  });
                  onNotify(t.calibAppliedToast(recommendedWpm, recommendedPauseMs));
                  onBackToLibrary();
                }}
              >
                <Check size={15} />
                <span>{t.calibApplyBtn(recommendedWpm)}</span>
              </button>

              <button type="button" className="btn-secondary" onClick={startRun}>
                <RotateCcw size={14} />
                <span>{t.calibRetryBtn}</span>
              </button>

              <button type="button" className="btn-secondary" onClick={onBackToLibrary}>
                <span>{t.calibShelfBtn}</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            <RsvpStage
              token={phase === 'running' ? tokens[wordIndex] ?? null : null}
              wpm={currentWpm}
              chapterTitle={phase === 'intro' ? t.calibStageIntro : t.calibStageRunning}
              fontFamily={settings.fontFamily}
              fontSize={settings.fontSize}
              reticleStyle={settings.reticleStyle}
              isPlaying={phase === 'running'}
              isFocusing={false}
              activeScan={null}
              trainingRampEnabled={false}
              onTogglePlay={handleToggleAction}
              language={settings.language}
            />

            {phase === 'intro' && (
              <div className="calib-intro">
                <p className="calib-intro__desc">{t.calibIntroDesc(180, 930)}</p>
                <button type="button" className="btn-primary" onClick={startRun}>
                  <Play size={15} fill="currentColor" />
                  <span>{t.calibStartBtn}</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
