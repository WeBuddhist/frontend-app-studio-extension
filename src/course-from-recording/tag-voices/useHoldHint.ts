import { useEffect, useRef, useState } from 'react';

/** How long the hint stays once a sample starts, how long it takes to go, and how many times it comes in all. */
export const HINT_MS = 4000;
export const HINT_LEAVE_MS = 130;
export const HINT_TIMES = 3;

const STORE = 'studio-extension.courseFromRecording.holdHint';

interface Seen {
  /** How many times the hint has come, in this browser. */
  shown: number;
  /** The author has held a play button down: they know. */
  learned: boolean;
}

const read = (): Seen => {
  try {
    return { shown: 0, learned: false, ...JSON.parse(window.localStorage.getItem(STORE) ?? '{}') };
  } catch {
    return { shown: 0, learned: false };
  }
};

const write = (seen: Seen) => {
  try {
    window.localStorage.setItem(STORE, JSON.stringify(seen));
  } catch {
    // Storage is off (a private window): the hint may come back on the next visit, which is all.
  }
};

/**
 * "Hold for 2× speed", over the play button that has just started a sample: for a few seconds, the first few times,
 * and never again once the author has held a play button down. Each button that can show it is named by an id.
 */
const useHoldHint = () => {
  const [hint, setHint] = useState<{ at: string; leaving: boolean } | null>(null);
  const timers = useRef<number[]>([]);

  const clear = () => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  };
  useEffect(() => clear, []);

  const leave = (after: number) => {
    timers.current.push(window.setTimeout(() => setHint((now) => now && { ...now, leaving: true }), after));
    timers.current.push(window.setTimeout(() => setHint(null), after + HINT_LEAVE_MS));
  };

  return {
    /** The button the hint is over, if any, and whether it is on its way out. */
    at: hint?.at ?? null,
    leaving: hint?.leaving ?? false,
    /** A sample has started from this button. */
    show: (at: string) => {
      const seen = read();
      if (seen.learned || seen.shown >= HINT_TIMES) { return; }
      write({ ...seen, shown: seen.shown + 1 });
      clear();
      setHint({ at, leaving: false });
      leave(HINT_MS);
    },
    /** The sample was paused: the hint goes now. */
    hide: () => {
      clear();
      leave(0);
    },
    /** A play button was held down. */
    learned: () => {
      write({ ...read(), learned: true });
      clear();
      leave(0);
    },
  };
};

export default useHoldHint;
