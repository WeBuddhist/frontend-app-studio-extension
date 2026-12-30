import { useRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';

/** How long a press lasts before it counts as holding the button down. */
export const HOLD_MS = 400;

type Press = 'idle' | 'pressing' | 'holding';

interface HoldButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'type'> {
  /** A short press: the button's click, from the mouse, a finger, the keyboard or a screen reader. */
  onTap: () => void;
  /** Held down with the mouse, a finger or the space bar... */
  onHoldStart: () => void;
  /** ...and let go. */
  onHoldEnd: () => void;
  /** A short hint over the button, while it is shown; on its way out when leaving. */
  hint?: { text: string; leaving: boolean } | null;
}

/**
 * A button that does one thing when pressed and another while it is held down. The click that comes after a hold is
 * not a tap, so it is let pass without doing anything.
 */
const HoldButton = ({
  onTap, onHoldStart, onHoldEnd, hint = null, children, ...props
}: HoldButtonProps) => {
  const press = useRef<Press>('idle');
  const timer = useRef<number>();
  const afterHold = useRef(false);

  const begin = () => {
    if (press.current !== 'idle') { return; }
    press.current = 'pressing';
    afterHold.current = false;
    timer.current = window.setTimeout(() => {
      press.current = 'holding';
      onHoldStart();
    }, HOLD_MS);
  };
  // Let go: a hold ends, and its click is not a tap. Cancelled (a scroll, focus moved away): no click comes.
  const end = (letGo: boolean) => {
    window.clearTimeout(timer.current);
    if (press.current === 'holding') {
      afterHold.current = letGo;
      onHoldEnd();
    }
    press.current = 'idle';
  };

  const button = (
    <button
      type="button"
      {...props}
      onPointerDown={(event) => {
        if (event.button > 0) { return; } // the right or middle button
        try {
          // So letting go is heard even when the finger has slid off the button.
          event.currentTarget.setPointerCapture?.(event.pointerId);
        } catch {
          // A pointer the browser no longer tracks: the press still counts.
        }
        begin();
      }}
      onPointerUp={() => end(true)}
      onPointerCancel={() => end(false)}
      onKeyDown={(event) => { if (event.key === ' ' && !event.repeat) { begin(); } }}
      onKeyUp={(event) => { if (event.key === ' ') { end(true); } }}
      onBlur={() => end(false)}
      onContextMenu={(event) => event.preventDefault()}
      onClick={() => {
        if (afterHold.current) {
          afterHold.current = false;
          return;
        }
        onTap();
      }}
    >
      {children}
    </button>
  );
  // The hint only repeats what the button's title says to screen readers, so they don't hear it twice.
  return (
    <span className="recording-voices__hold">
      {button}
      {hint && (
        <span className={`recording-voices__hint${hint.leaving ? ' recording-voices__hint--leaving' : ''}`} aria-hidden="true">
          {hint.text}
        </span>
      )}
    </span>
  );
};

export default HoldButton;
