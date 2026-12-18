/** One turn of the service's timeline (1-voices/timeline.json): who speaks from when to when. */
export interface Turn {
  start: number;
  end: number;
  group: string | null;
}

/** The service's 1-voices/waveform.json: how loud the recording is, one value (0 to 1) per slice of time. */
export interface Waveform {
  seconds_per_level: number;
  levels: number[];
}

/** A lane is drawn with this many bars across the whole recording. */
export const LANE_BARS = 154;
/** The height of a bar where the voice is barely heard, of 1: still to be seen. */
const FAINTEST = 0.12;
/** Recordings processed before the waveform was added have none: every bar is this high. */
const NO_WAVEFORM = 0.6;

export interface Lane {
  /** The height of each bar, 0 to 1: how loud the voice is in that stretch of the recording, 0 where it isn't heard. */
  bars: number[];
  /** How often it speaks, and from when until when, in seconds. */
  times: number;
  first: number;
  last: number;
}

/** How long the recording is, from its timeline. */
export const lengthOf = (timeline: Turn[]) => (timeline.length ? timeline[timeline.length - 1].end : 0);

/** The average loudness from ``from`` to ``to`` (seconds). */
const loudness = ({ seconds_per_level: step, levels }: Waveform, from: number, to: number) => {
  const first = Math.floor(from / step);
  const slice = levels.slice(first, Math.max(first + 1, Math.floor(to / step)));
  return slice.length ? slice.reduce((sum, level) => sum + level, 0) / slice.length : 0;
};

/** Where each voice speaks in the recording, and how loud: a lane for each. */
export const lanesOf = (timeline: Turn[], waveform?: Waveform): Record<string, Lane> => {
  const total = lengthOf(timeline);
  const stretch = total / LANE_BARS;
  const heard = Array.from({ length: LANE_BARS }, (_, index) => (
    waveform ? loudness(waveform, index * stretch, (index + 1) * stretch) : NO_WAVEFORM
  ));
  // A quiet recording fills the lanes too: the loudest stretch is as high as a bar goes.
  const loudest = waveform ? Math.max(...heard) || 1 : 1;
  const levels = heard.map((level) => level / loudest);

  const lanes: Record<string, Lane> = {};
  let previous: string | null = null;
  timeline.forEach(({ start, end, group }) => {
    if (group !== null) {
      const lane: Lane = lanes[group] ?? {
        bars: Array(LANE_BARS).fill(0), times: 0, first: start, last: end,
      };
      lanes[group] = lane;
      lane.last = end;
      // Turns of one voice that follow each other are one time it speaks.
      if (group !== previous) { lane.times += 1; }
      // How much of each stretch it speaks for: even a turn shorter than a stretch shows.
      for (let index = Math.floor(start / stretch); index < LANE_BARS && index * stretch < end; index += 1) {
        const seconds = Math.min(end, (index + 1) * stretch) - Math.max(start, index * stretch);
        lane.bars[index] += Math.max(0, seconds / stretch);
      }
    }
    previous = group;
  });
  Object.values(lanes).forEach((lane) => {
    lane.bars.forEach((share, index) => {
      // eslint-disable-next-line no-param-reassign
      lane.bars[index] = share > 0 ? Math.max(FAINTEST, Math.min(1, share) * levels[index]) : 0;
    });
  });
  return lanes;
};

const MARK_STEPS = [10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];
const MOST_MARKS = 5;

/** Round times to mark over the lanes, e.g. every ten minutes, and the end. One too close to the end is left out. */
export const marksFor = (total: number): number[] => {
  const step = MARK_STEPS.find((seconds) => total / seconds <= MOST_MARKS) ?? MARK_STEPS[MARK_STEPS.length - 1];
  const marks: number[] = [];
  for (let at = 0; at < total - step * 0.85; at += step) { marks.push(at); }
  return [...marks, total];
};
