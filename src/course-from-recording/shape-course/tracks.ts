import type { DraftLesson, TranscriptLine } from '../data/api';

/**
 * A lesson's recordings as the course will have them, to listen to before they are cut: the chanting and prayers,
 * the teacher's Tibetan and the translator's part, each heard on its own by playing just that voice's stretches of
 * the cleaned recording one after another.
 *
 * The same rules as the service's cut (wb-academy-studio-tool-service, course_from_recording/lessons.py), so
 * what is heard here is what the course will have: the teacher makes the Tibetan track, chanting the recitation
 * track, the translator the translator's; a turn must take up a second of the lesson to count; pieces closer than
 * half a second are one; pieces shorter than 1.5 s are left out (unless the teacher has nothing longer, as every
 * lesson has its Tibetan track). Only the cut's last touch isn't here: moving each switch to a nearby pause, which
 * needs the sound itself, so a piece may start or end a second differently in the course.
 */

export type TrackName = 'bo' | 'recitation' | 'translator';
export interface Piece { start: number; end: number }

const TRACK_OF: Record<string, TrackName> = { teacher: 'bo', chanting: 'recitation', translator: 'translator' };
const MIN_OVERLAP = 1.0;
const MERGE_GAP = 0.5;
const MIN_PIECE = 1.5;
// The silence the cut puts between two pieces, counted in a track's length.
export const PIECE_GAP = 0.6;

/** Which track a transcript line's voice goes to, if any (other voices and silences are in neither). */
export const trackOf = (speaker: string): TrackName | undefined => TRACK_OF[speaker];

/** The transcript's lines as turns: neighbouring lines of the same voice joined. */
const turnsOf = (lines: TranscriptLine[]) => {
  const turns: { start: number, end: number, speaker: string }[] = [];
  [...lines].sort((a, b) => a.start - b.start).forEach((line) => {
    const last = turns[turns.length - 1];
    if (last && last.speaker === line.speaker) {
      last.end = Math.max(last.end, line.end);
    } else {
      turns.push({ start: line.start, end: line.end, speaker: line.speaker });
    }
  });
  return turns;
};

const piecesOf = (lines: TranscriptLine[], lesson: DraftLesson, minOverlap: number, minPiece: number) => {
  const found: Partial<Record<TrackName, Piece[]>> = {};
  turnsOf(lines).forEach((turn) => {
    const track = trackOf(turn.speaker);
    const start = Math.max(turn.start, lesson.start);
    const end = Math.min(turn.end, lesson.end);
    if (!track || end <= start || end - start < minOverlap) { return; }
    (found[track] ??= []).push({ start, end });
  });
  const tracks: Partial<Record<TrackName, Piece[]>> = {};
  (Object.keys(found) as TrackName[]).forEach((track) => {
    const merged: Piece[] = [];
    found[track]!.forEach((piece) => {
      const last = merged[merged.length - 1];
      if (last && piece.start - last.end < MERGE_GAP) {
        last.end = Math.max(last.end, piece.end);
      } else {
        merged.push({ ...piece });
      }
    });
    const kept = merged.filter((piece) => piece.end - piece.start >= minPiece);
    if (kept.length) { tracks[track] = kept; }
  });
  return tracks;
};

/** The lesson's tracks: each one's pieces, in seconds of the recording. A track with nothing in it is left out. */
export const lessonTracks = (lines: TranscriptLine[], lesson: DraftLesson) => {
  const tracks = piecesOf(lines, lesson, MIN_OVERLAP, MIN_PIECE);
  if (!tracks.bo) {
    const short = piecesOf(lines, lesson, 0, 0);
    if (short.bo) { tracks.bo = short.bo; }
  }
  return tracks;
};

/** How long a track is in the course: its pieces, with the silence between them. */
export const trackLength = (pieces: Piece[]) => (
  pieces.reduce((total, piece) => total + piece.end - piece.start, 0) + PIECE_GAP * Math.max(0, pieces.length - 1)
);

/**
 * Where ``position`` (seconds of the recording) falls in a track, in seconds of the track: its pieces played one
 * after another with the silence between them. Between two pieces it is the next one's start.
 */
export const trackTimeAt = (pieces: Piece[], position: number) => {
  let time = 0;
  for (let index = 0; index < pieces.length; index += 1) {
    const { start, end } = pieces[index];
    if (position < end) { return time + Math.max(0, position - start); }
    time += end - start + PIECE_GAP;
  }
  return trackLength(pieces);
};

/** The other way: where ``time`` (seconds of the track) is in the recording. In a silence, the next piece's start. */
export const recordingTimeAt = (pieces: Piece[], time: number) => {
  let at = 0;
  for (let index = 0; index < pieces.length; index += 1) {
    const { start, end } = pieces[index];
    if (time <= at + end - start) { return start + Math.max(0, time - at); }
    at += end - start + PIECE_GAP;
    if (time < at && index + 1 < pieces.length) { return pieces[index + 1].start; }
  }
  return pieces.length ? pieces[pieces.length - 1].end : 0;
};

/** How much of a track is left from ``position`` (seconds of the recording) to its end. */
export const trackLeft = (pieces: Piece[], position: number) => trackLength(pieces) - trackTimeAt(pieces, position);
