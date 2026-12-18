import { memo } from 'react';

import { LANE_BARS } from './lanes';

interface VoiceLaneProps {
  bars: number[];
  /** Said by screen readers instead: when and how often the voice speaks. */
  label: string;
  /** What happens to the voice, once its tag says: it is written down, or left out. */
  outcome?: 'written' | 'left-out';
}

/**
 * Where one voice speaks in the recording. Every voice has its own lane over the same stretch of time, so who takes
 * turns with whom, and who is only there at the start or the end, can be seen. Solid once the voice is tagged to be
 * written down; a quiet line once it is left out.
 */
const VoiceLane = ({ bars, label, outcome = undefined }: VoiceLaneProps) => (
  <div
    className={`recording-voices__lane${outcome ? ` recording-voices__lane--${outcome}` : ''}`}
    role="img"
    aria-label={label}
  >
    <svg viewBox={`0 0 ${LANE_BARS} 100`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path
        d={bars.map((height, index) => (
          height ? `M${index + 0.5} ${(50 - height * 50).toFixed(1)}V${(50 + height * 50).toFixed(1)}` : ''
        )).join('')}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  </div>
);

export default memo(VoiceLane);
