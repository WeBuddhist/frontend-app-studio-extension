import type { DraftLesson, TranscriptLine } from '../data/api';
import {
  lessonTracks, PIECE_GAP, recordingTimeAt, trackLeft, trackLength, trackTimeAt,
} from './tracks';

const line = (start: number, end: number, speaker: string): TranscriptLine => ({
  start, end, speaker, text: speaker === 'teacher' ? 'ཀ།' : null, warnings: [],
});
const lesson = (start: number, end: number) => ({ start, end } as DraftLesson);

describe('a lesson’s recordings, as the course will have them', () => {
  it('puts the teacher, the chanting and the translator each in a track of their own', () => {
    const tracks = lessonTracks([
      line(0, 10, 'teacher'), line(10, 20, 'translator'), line(20, 25, 'chanting'), line(25, 30, 'other'),
    ], lesson(0, 30));
    expect(tracks).toEqual({
      bo: [{ start: 0, end: 10 }],
      recitation: [{ start: 20, end: 25 }],
      translator: [{ start: 10, end: 20 }],
    });
  });

  it('keeps chanting out of the teacher’s track even right next to the teacher', () => {
    const tracks = lessonTracks([line(0, 20, 'chanting'), line(20, 40, 'teacher')], lesson(0, 40));
    expect(tracks).toEqual({ recitation: [{ start: 0, end: 20 }], bo: [{ start: 20, end: 40 }] });
  });

  it('keeps to the lesson, joins neighbouring lines of a voice, and pieces less than half a second apart', () => {
    const tracks = lessonTracks([
      line(0, 12, 'teacher'), line(12, 15, 'teacher'), line(15, 15.3, 'other'), line(15.3, 30, 'teacher'),
      line(30, 50, 'translator'),
    ], lesson(5, 40));
    expect(tracks.bo).toEqual([{ start: 5, end: 30 }]);
    expect(tracks.translator).toEqual([{ start: 30, end: 40 }]);
  });

  it('leaves out short pieces, but keeps the teacher’s when they are all there is', () => {
    const tracks = lessonTracks([
      line(0, 1.2, 'teacher'), line(1.2, 20, 'translator'), line(20, 21, 'translator'), line(21, 22.2, 'teacher'),
    ], lesson(0, 22.2));
    expect(tracks.translator).toEqual([{ start: 1.2, end: 21 }]);
    expect(tracks.bo).toEqual([{ start: 0, end: 1.2 }, { start: 21, end: 22.2 }]);
  });

  it('counts a track’s length with the silence between its pieces, and what is left of it', () => {
    const pieces = [{ start: 0, end: 10 }, { start: 20, end: 30 }];
    expect(trackLength(pieces)).toBeCloseTo(20 + PIECE_GAP);
    expect(trackLeft(pieces, 0)).toBeCloseTo(20 + PIECE_GAP);
    expect(trackLeft(pieces, 5)).toBeCloseTo(15 + PIECE_GAP);
    expect(trackLeft(pieces, 25)).toBeCloseTo(5);
    expect(trackLeft(pieces, 30)).toBe(0);
  });

  it('turns a place in the recording into a place in the track, and back', () => {
    const pieces = [{ start: 100, end: 110 }, { start: 200, end: 210 }];
    expect(trackTimeAt(pieces, 90)).toBe(0); // before it starts
    expect(trackTimeAt(pieces, 105)).toBe(5);
    expect(trackTimeAt(pieces, 150)).toBeCloseTo(10 + PIECE_GAP); // the other voice: the next piece's start
    expect(trackTimeAt(pieces, 205)).toBeCloseTo(15 + PIECE_GAP);
    expect(trackTimeAt(pieces, 300)).toBeCloseTo(20 + PIECE_GAP);

    expect(recordingTimeAt(pieces, 0)).toBe(100);
    expect(recordingTimeAt(pieces, 5)).toBe(105);
    expect(recordingTimeAt(pieces, 10 + PIECE_GAP / 2)).toBe(200); // in the silence between
    expect(recordingTimeAt(pieces, 15 + PIECE_GAP)).toBeCloseTo(205);
    expect(recordingTimeAt(pieces, 99)).toBe(210);
  });
});
