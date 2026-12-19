import { useEffect, useRef, useState } from 'react';

/** How long a hint takes to go. */
export const HINT_LEAVE_MS = 130;

export interface HintRule {
  /** Where this browser keeps how often the hint came, and whether the author has done what it says. */
  store: string;
  /** How many times it comes in all, and how long it stays each time. */
  times: number;
  ms: number;
}

/** "Hold for 2× speed", over the play button that has just started a sample. */
export const HOLD_HINT: HintRule = { store: 'studio-extension.courseFromRecording.holdHint', times: 3, ms: 4000 };

/**
 * "Listen to samples 2 and 3 too", over a voice's other samples when its first one starts. It matters more than the
 * hold hint (a sample missed can be a voice tagged wrong), so it comes more often, stays longer and goes first.
 */
export const SAMPLES_HINT: HintRule = { store: 'studio-extension.courseFromRecording.samplesHint', times: 5, ms: 6000 };

interface Seen {
  shown: number;
  learned: boolean;
}

const read = (store: string): Seen => {
  try {
    return { shown: 0, learned: false, ...JSON.parse(window.localStorage.getItem(store) ?? '{}') };
  } catch {
    return { shown: 0, learned: false };
  }
};

const write = (store: string, seen: Seen) => {
  try {
    window.localStorage.setItem(store, JSON.stringify(seen));
  } catch {
    // Storage is off (a private window): the hint may come back on the next visit, which is all.
  }
};

/**
 * A short hint, shown where it matters for a few seconds, the first few times, and never again once the author has
 * done what it says. Each place that can show it is named by an id.
 */
const useHint = ({ store, times, ms }: HintRule) => {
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
    /** The place the hint is at, if any, and whether it is on its way out. */
    at: hint?.at ?? null,
    leaving: hint?.leaving ?? false,
    /** Shows the hint at this place, if it still comes: says whether it did. */
    show: (at: string) => {
      const seen = read(store);
      if (seen.learned || seen.shown >= times) { return false; }
      write(store, { ...seen, shown: seen.shown + 1 });
      clear();
      setHint({ at, leaving: false });
      leave(ms);
      return true;
    },
    /** What it was about stopped (the sample was paused): the hint goes now. */
    hide: () => {
      clear();
      leave(0);
    },
    /** The author did what it says: it goes, for good. */
    learned: () => {
      write(store, { ...read(store), learned: true });
      clear();
      leave(0);
    },
  };
};

export default useHint;
