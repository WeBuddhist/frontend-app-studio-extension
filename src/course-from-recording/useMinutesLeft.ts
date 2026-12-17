import { useEffect, useRef, useState } from 'react';

/** Without any progress for this long (or three times as long as a percent took so far), the estimate is dropped. */
const STALLED_SECONDS = 60;

interface Measure {
  /** Where the even part of the work begins, in percent: what comes before goes at another speed. */
  from?: number;
  /** How long, and for how many percent, to watch before saying anything: the first moments say little. */
  seconds?: number;
  gain?: number;
}

/**
 * Whole minutes left (0: less than one) at the speed seen so far, or null while it is too early to say or nothing
 * has moved for a while. It starts again when the percentage does, e.g. at the next step.
 */
const useMinutesLeft = (percent: number, { from = 0, seconds = 3, gain = 1 }: Measure = {}): number | null => {
  const first = useRef<{ at: number; percent: number } | null>(null);
  const [minutes, setMinutes] = useState<number | null>(null);

  useEffect(() => {
    if (percent <= from || (first.current && percent < first.current.percent)) {
      first.current = null;
      setMinutes(null);
      return undefined;
    }
    if (!first.current) {
      first.current = { at: Date.now(), percent };
      return undefined;
    }
    const watched = (Date.now() - first.current.at) / 1000;
    const gained = percent - first.current.percent;
    if (gained < gain || watched < seconds) { return undefined; }
    const perPercent = watched / gained;
    const left = perPercent * (100 - percent);
    setMinutes(left < 60 ? 0 : Math.round(left / 60));
    const stalled = setTimeout(() => setMinutes(null), Math.max(STALLED_SECONDS, 3 * perPercent) * 1000);
    return () => clearTimeout(stalled);
  }, [percent, from, seconds, gain]);

  return minutes;
};

export default useMinutesLeft;
