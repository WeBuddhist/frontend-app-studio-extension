import { useEffect, useRef, useState } from 'react';
import { useIntl } from '@edx/frontend-platform/i18n';

import { clock } from '../data/format';
import messages from './messages';

/** Room between two marks that sit apart, in pixels. */
const GAP = 6;
/** Until the lane has been measured: a mark, and a mark with room after it, as shares of the lane. */
const UNMEASURED = { mark: 0.06, apart: 0.08 };

interface SampleMarksProps {
  voice: string;
  count: number;
  /** Where each sample was cut from: its middle, 0 to 1 along the lane, and its start in seconds. */
  places: { at: number; start: number }[] | null;
  /** Over a lane (drawn or still loading): the marks sit on it; otherwise they are a row of their own. */
  over: boolean;
  current: number;
  onPlay: (index: number) => void;
  /** The hint to listen to the other samples, while it shows: over mark 2, and the other marks pulse. */
  others?: { text: string; leaving: boolean } | null;
}

/**
 * A voice's samples, numbered, on its lane where each was cut from: pressed, a mark plays its sample. Marks that would
 * touch sit side by side, joined, and a group at either end of the lane stays inside it; how much room a mark takes
 * is measured, so this holds on a phone too. Without the places (no timeline yet), the marks are a row.
 */
const SampleMarks = ({
  voice, count, places, over, current, onPlay, others = null,
}: SampleMarksProps) => {
  const intl = useIntl();
  const box = useRef<HTMLDivElement>(null);
  // How much of the lane a mark takes, and a mark with room after it.
  const [share, setShare] = useState(UNMEASURED);

  useEffect(() => {
    const element = box.current;
    if (!element || typeof ResizeObserver === 'undefined') { return undefined; }
    const measure = () => {
      const lane = element.clientWidth;
      const width = element.querySelector('button')?.offsetWidth ?? 0;
      if (lane && width) { setShare({ mark: width / lane, apart: (width + GAP) / lane }); }
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, []);

  let markClass = (index: number) => `recording-voices__pin${index === current ? ' recording-voices__pin--current' : ''}`;
  if (others && !others.leaving) {
    const plain = markClass;
    markClass = (index) => `${plain(index)}${index === current ? '' : ' recording-voices__pin--beckon'}`;
  }
  // Repeats what the marks' names say to screen readers, so they don't hear it twice.
  const nudge = (end: boolean) => others && (
    <span
      className={`recording-voices__nudge${end ? ' recording-voices__nudge--end' : ''}${others.leaving ? ' recording-voices__nudge--leaving' : ''}`}
      aria-hidden="true"
    >
      {others.text}
    </span>
  );

  const mark = (index: number) => (
    <button
      key={index}
      type="button"
      className={markClass(index)}
      aria-label={places
        ? intl.formatMessage(messages.playSampleFrom, { number: index + 1, voice, time: clock(places[index].start) })
        : intl.formatMessage(messages.playSample, { number: index + 1, voice })}
      aria-current={index === current}
      title={places
        ? intl.formatMessage(messages.sampleAt, { number: index + 1, time: clock(places[index].start) })
        : undefined}
      onClick={() => onPlay(index)}
    >
      {index + 1}
    </button>
  );

  // Marks closer than a mark and a little room join the group before them.
  const groups: number[][] = [];
  places?.forEach(({ at }, index) => {
    const last = groups[groups.length - 1];
    const close = last && at - places[last[last.length - 1]].at < share.apart;
    if (close) { last.push(index); } else { groups.push([index]); }
  });

  let className = 'recording-voices__pins';
  if (!places) { className += over ? ' recording-voices__pins--row recording-voices__pins--start' : ' recording-voices__pins--row'; }
  return (
    <div ref={box} className={className} role="group" aria-label={intl.formatMessage(messages.samplesOf, { voice })}>
      {places
        ? groups.map((group) => {
          const at = group.reduce((sum, index) => sum + places[index].at, 0) / group.length;
          const half = (share.mark * group.length) / 2;
          const edge = (at - half < 0 && ' recording-voices__pin-group--start')
            || (at + half > 1 && ' recording-voices__pin-group--end') || '';
          let left = at;
          if (edge.endsWith('start')) { left = 0; } else if (edge.endsWith('end')) { left = 1; }
          return (
            <div key={group[0]} className={`recording-voices__pin-group${edge}`} style={{ left: `${left * 100}%` }}>
              {group.map(mark)}
              {group.includes(1) && nudge(left > 0.6)}
            </div>
          );
        })
        : (
          <>
            {Array.from({ length: count }, (_, index) => mark(index))}
            {nudge(false)}
          </>
        )}
    </div>
  );
};

export default SampleMarks;
