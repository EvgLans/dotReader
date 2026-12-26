import type { RsvpToken } from '../core/tokenizer';
import { getT } from '../i18n/translations';
import type { LanguageId } from '../types/models';

interface ContextOverlayProps {
  visible: boolean;
  language: LanguageId;
  paragraphTokens: RsvpToken[];
  currentWordIndex: number;
  onSelectWord: (wordIndex: number) => void;
}

export function ContextOverlay({
  visible,
  language,
  paragraphTokens,
  currentWordIndex,
  onSelectWord,
}: ContextOverlayProps) {
  if (paragraphTokens.length === 0) return null;
  const t = getT(language);

  return (
    <div
      className={`context-box ${visible ? '' : 'context-box--hidden'}`}
      aria-hidden={!visible}
    >
      <div className="context-box__hint">
        <span>{t.contextHeading}</span>
        <span>{t.contextHint}</span>
      </div>
      <div>
        {paragraphTokens.map((tok, idx) => (
          <span key={tok.index}>
            <span
              className={`context-word ${
                tok.index === currentWordIndex ? 'context-word--active' : ''
              }`}
              onClick={(e) => {
                e.stopPropagation();
                onSelectWord(tok.index);
              }}
            >
              {tok.text}
            </span>
            {idx < paragraphTokens.length - 1 ? ' ' : ''}
          </span>
        ))}
      </div>
    </div>
  );
}
