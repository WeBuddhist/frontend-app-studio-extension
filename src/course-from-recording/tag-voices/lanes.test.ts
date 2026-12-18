import {
  LANE_BARS, lanesOf, lengthOf, marksFor,
} from './lanes';

// As many seconds as bars, so each bar is one second.
const TIMELINE = [
  { start: 0, end: 50, group: '1' },
  { start: 50, end: 54, group: null },
  { start: 54, end: 100, group: '2' },
  { start: 100, end: 120, group: '1' },
  { start: 120, end: LANE_BARS, group: '1' },
];

const heard = (bars: number[]) => bars.map((bar, index) => (bar ? index : -1)).filter((index) => index >= 0);

it('gives each voice a lane with bars only where it speaks', () => {
  const lanes = lanesOf(TIMELINE);

  expect(Object.keys(lanes)).toEqual(['1', '2']);
  expect(heard(lanes[2].bars)).toEqual(Array.from({ length: 46 }, (_, index) => 54 + index));
  expect(lanes[1].bars[49]).toBeGreaterThan(0);
  expect(lanes[1].bars[50]).toBe(0);
});

it('says how often a voice speaks, and from when until when', () => {
  const lanes = lanesOf(TIMELINE);
  // The last two turns follow each other: one time.
  expect(lanes[1]).toMatchObject({ times: 2, first: 0, last: LANE_BARS });
  expect(lanes[2]).toMatchObject({ times: 1, first: 54, last: 100 });
});

it('draws how loud the voice is, the loudest stretch as high as a bar goes', () => {
  const levels = Array.from({ length: LANE_BARS }, (_, second) => (second < 10 ? 0.4 : 0.2));
  const { bars } = lanesOf(TIMELINE, { seconds_per_level: 1, levels })[1];
  expect(bars[5]).toBeCloseTo(1);
  expect(bars[20]).toBeCloseTo(0.5);
});

it('still shows a turn much shorter than a bar', () => {
  // Four hours: a bar is a minute and a half.
  const lanes = lanesOf([
    { start: 0, end: 7200, group: '1' },
    { start: 7200, end: 7206, group: '2' },
    { start: 7206, end: 14400, group: '1' },
  ]);
  expect(heard(lanes[2].bars)).toHaveLength(1);
  expect(Math.max(...lanes[2].bars)).toBeGreaterThan(0.1);
});

it('marks round times, and the end', () => {
  expect(lengthOf(TIMELINE)).toBe(LANE_BARS);
  expect(lengthOf([])).toBe(0);
  expect(marksFor(1500)).toEqual([0, 300, 600, 900, 1200, 1500]);
  expect(marksFor(1300)).toEqual([0, 300, 600, 900, 1300]); // not 20:00, too close to the end
  expect(marksFor(60)).toEqual([0, 15, 30, 45, 60]);
  expect(marksFor(4 * 3600)).toEqual([0, 3600, 7200, 10800, 14400]);
});
