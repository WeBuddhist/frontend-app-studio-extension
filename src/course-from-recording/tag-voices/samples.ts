import type { Turn } from './lanes';

/** How the service cuts a voice's samples (job.py SAMPLES_PER_VOICE and SAMPLE_SECONDS). */
const SAMPLES_PER_VOICE = 3;
const SAMPLE_SECONDS = 20;

const round = (seconds: number) => Math.round(seconds * 100) / 100;

/**
 * Where in the recording each of a voice's samples was cut from, [start, length] in seconds, in the order of its
 * samples. The same rule as the service's voices.sample_spans, from the same timeline: one clip from the middle of
 * each of the voice's longest turns, and when it has fewer long turns than that, more clips spread over them.
 */
const sampleSpans = (turns: Turn[], count = SAMPLES_PER_VOICE, length = SAMPLE_SECONDS) => {
  const longest = [...turns].sort((a, b) => (a.start - a.end) - (b.start - b.end));
  const picks = new Map<number, number>(); // turn -> how many clips it gives
  for (let clip = 0; clip < count; clip += 1) {
    const fits = longest
      .map((_, index) => index)
      .filter((index) => ((picks.get(index) ?? 0) + 1) * length <= longest[index].end - longest[index].start);
    if (!fits.length) {
      // Even the longest turn is shorter than one clip: it is taken whole.
      if (!picks.size && longest.length) { picks.set(0, 1); }
      break;
    }
    const pick = fits.find((index) => !picks.has(index)) ?? fits[0];
    picks.set(pick, (picks.get(pick) ?? 0) + 1);
  }
  const spans: [number, number][] = [];
  picks.forEach((clips, index) => {
    const { start: from, end: to } = longest[index];
    for (let k = 1; k <= clips; k += 1) {
      const start = Math.max(from, from + ((to - from) * k) / (clips + 1) - length / 2);
      spans.push([round(start), round(Math.min(length, to - start))]);
    }
  });
  return spans.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
};

export default sampleSpans;
