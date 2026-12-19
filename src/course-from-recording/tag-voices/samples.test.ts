import sampleSpans from './samples';

const turns = (spans: [number, number][]) => spans.map(([start, end]) => ({ start, end, group: '1' }));

// The expected spans are what the service's voices.sample_spans gives for the same turns.
it.each([
  ['a clip from each long turn, then a second from the longest', [[0, 600], [1200, 1500]], [[190, 20], [390, 20], [1340, 20]]],
  ['all three from the one long turn', [[640, 1200]], [[770, 20], [910, 20], [1050, 20]]],
  ['the longest turn whole when none is as long as a clip', [[0, 10], [20, 35]], [[20, 15]]],
  ['no more clips from a turn than fit in it', [[0, 30], [100, 150], [200, 215]], [[5, 20], [106.67, 20], [123.33, 20]]],
] as [string, [number, number][], [number, number][]][])('cuts %s', (_, voiceTurns, expected) => {
  expect(sampleSpans(turns(voiceTurns))).toEqual(expected);
});

it('has no samples for a voice without turns', () => {
  expect(sampleSpans([])).toEqual([]);
});
