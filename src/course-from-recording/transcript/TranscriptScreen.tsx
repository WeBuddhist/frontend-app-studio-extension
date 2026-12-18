import {
  useEffect, useMemo, useRef, useState,
} from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { useIntl } from '@edx/frontend-platform/i18n';
import {
  Alert, Button, Icon, Spinner,
} from '@openedx/paragon';
import {
  EditOutline, FileDownload, Pause, PlayArrow, WarningFilled,
} from '@openedx/paragon/icons';

import { apiErrorMessage, saveTranscriptEdit, suggestCourse } from '../data/api';
import type { Job, TranscriptLine } from '../data/api';
import { clock } from '../data/format';
import useServiceFile from '../data/useServiceFile';
import LineEditor from './LineEditor';
import messages from './messages';
import TranscriptPlayer from './TranscriptPlayer';

type Line = TranscriptLine;

type Message = typeof messages.checkMissing;

// The service's reasons for marking a line (pieces.warnings_for), in words for the author.
const CHECK_REASONS: [string, Message][] = [
  ['empty result', messages.checkEmpty],
  ['too little text', messages.checkMissing],
  ['too much text', messages.checkInvented],
  ['a phrase repeats', messages.checkRepeats],
  ['cut without a pause', messages.checkSplitWord],
  ['prayer: weak match', messages.checkPrayerWeak],
  ['prayer: no match', messages.checkPrayerNone],
];

/** Who speaks in a part not written down, in words (also for the lesson transcripts on the shaping screen). */
export const SPEAKERS: Record<string, Message> = {
  translator: messages.speakerTranslator,
  chanting: messages.speakerChanting,
  other: messages.speakerOther,
  'no speech': messages.speakerSilence,
};

const marked = (line: Line) => line.text !== null && line.warnings.length > 0;

/**
 * The line being heard at ``seconds``: the one that started last. Lines can overlap by a few seconds; and in the
 * moment between two, the first is still the one being read.
 */
const lineAt = (lines: Line[], seconds: number) => lines.reduce(
  (found, line, index) => (seconds >= line.start ? index : found),
  -1,
);

/** Ids of a line and of its buttons: where the page scrolls, and where the focus goes on from. */
const idOf = (part: 'line' | 'edit' | 'check', index: number) => `recording-transcript-${part}-${index}`;
const NEXT_ID = 'recording-transcript-next-to-check';
const SUGGEST_ID = 'recording-transcript-suggest';

// The player and the next step take about this much of the window's top and bottom.
const EDGE = 110;

const inView = (element: HTMLElement) => {
  const { top, bottom } = element.getBoundingClientRect();
  return bottom > EDGE && top < window.innerHeight - EDGE;
};

/** Scroll to a line, unless all of it can be read already. Smoothly when it is near; far away that would only blur. */
const bringToView = (element: HTMLElement) => {
  const { top, bottom } = element.getBoundingClientRect();
  if (top >= EDGE && bottom <= window.innerHeight - EDGE) { return; }
  const near = Math.abs(top) < 2 * window.innerHeight;
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  element.scrollIntoView?.({ block: 'center', behavior: near && !still ? 'smooth' : 'auto' });
};

interface TranscriptScreenProps {
  job: Job;
  /** The download links expire after an hour; called to fetch fresh ones when the audio won't play. */
  onLinksExpired: () => void;
  /** Called with the queued job once the author asks for a course to be suggested. */
  onSuggested: (job: Job) => void;
}

/**
 * The transcript, to read through and correct. A click on a line plays the cleaned recording from there, and the page
 * follows it; the pencil corrects the line. The lines the computer was unsure about can be gone through one by one,
 * each to be corrected or said to be right. Corrections are saved to Studio line by line.
 */
const TranscriptScreen = ({ job, onLinksExpired, onSuggested }: TranscriptScreenProps) => {
  const intl = useIntl();
  const player = useRef<HTMLAudioElement>(null);
  const transcript = useServiceFile<Line[]>(job.id, 'transcript', job.downloads?.transcriptJson);

  // Corrections, and lines checked and found right: those are saved as a correction with the same text.
  const [edits, setEdits] = useState<Record<string, string>>(job.transcriptEdits ?? {});
  const [editing, setEditing] = useState<number | null>(null);
  const draft = useRef('');
  const [saving, setSaving] = useState<number | null>(null);
  const [error, setError] = useState<{ index: number; message: string } | null>(null);
  // Going through the lines to check: done with one, the next comes by itself.
  const [checking, setChecking] = useState(false);
  // Chanting lines showing what speech-to-text heard, under the prayer as written.
  const [heardShown, setHeardShown] = useState<number[]>([]);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestError, setSuggestError] = useState('');
  // The line being heard: highlighted, and its play button shows pause. Kept as the line, not the time,
  // so the transcript is drawn again only when the next line starts, not on every tick of the player.
  const [heard, setHeard] = useState(-1);
  const [paused, setPaused] = useState(true);
  // Where the author asked to listen from, until it plays. The audio link expires after an hour; if
  // it has, the page fetches a fresh one and playing goes on from here (once: a second failure is not
  // an expired link).
  const wanted = useRef<number | null>(null);
  const refreshed = useRef(false);

  const lines = useMemo(() => transcript.data ?? [], [transcript.data]);
  const textOf = (index: number) => edits[index] ?? lines[index].text;
  // Marked by the service and not corrected since.
  const toCheck = (line: Line, index: number) => marked(line) && edits[index] === undefined;
  const leftToCheck = lines.map((_, index) => index).filter((index) => toCheck(lines[index], index));
  const anyMarked = lines.some(marked);

  // Where the focus goes once the page is drawn again: to the next thing to do, not back to the top of the page.
  const focusOn = useRef<string[]>([]);
  useEffect(() => {
    if (!focusOn.current.length) { return; }
    const target = focusOn.current.map((id) => document.getElementById(id)).find(Boolean);
    target?.focus({ preventScroll: true });
    focusOn.current = [];
  });

  // The page follows the recording: when the next line is heard, it comes into view. Not when the author has
  // scrolled away from the line before it, to read something else meanwhile; nor while they correct a line.
  const lastHeard = useRef(-1);
  const jumped = useRef(false);
  useEffect(() => {
    if (heard < 0) { return; }
    const before = document.getElementById(idOf('line', lastHeard.current));
    const now = document.getElementById(idOf('line', heard));
    if (!now) { return; } // a silence: it has no row
    const following = jumped.current || (before !== null && inView(before));
    lastHeard.current = heard;
    jumped.current = false;
    if (following && editing === null) { bringToView(now); }
  }, [heard]); // eslint-disable-line react-hooks/exhaustive-deps

  const playFrom = (seconds: number) => {
    const audio = player.current;
    if (!audio) { return; }
    wanted.current = seconds;
    audio.currentTime = seconds;
    audio.play().catch(() => {});
  };

  // The line the author was last at, for the next line to check to be looked for from there.
  const place = useRef(-1);

  const clean = job.downloads?.clean;
  useEffect(() => {
    if (wanted.current !== null && refreshed.current) { playFrom(wanted.current); }
  }, [clean]); // eslint-disable-line react-hooks/exhaustive-deps

  const onAudioError = () => {
    if (refreshed.current) {
      wanted.current = null;
      return;
    }
    wanted.current = wanted.current ?? player.current?.currentTime ?? null;
    refreshed.current = true;
    onLinksExpired();
  };

  /** Play from a line, or pause it while it is being heard. It shows at once, also while the recording still loads. */
  const listenTo = (index: number) => {
    if (index === heard && !paused) {
      player.current?.pause();
      return;
    }
    place.current = index;
    setHeard(index);
    playFrom(lines[index].start);
  };

  // A line's time, at its start: the button that plays it. A click anywhere on the line does the same.
  const timeButton = (line: Line, index: number) => {
    const time = clock(line.start);
    if (!clean) { return <span className="recording-transcript__time">{time}</span>; }
    const active = index === heard && !paused;
    return (
      <button
        type="button"
        className="recording-transcript__time"
        aria-label={intl.formatMessage(active ? messages.pause : messages.playFrom, { time })}
        onClick={() => listenTo(index)}
      >
        <Icon src={active ? Pause : PlayArrow} className="recording-transcript__time-icon" />
        {time}
      </button>
    );
  };

  /** Save a line's text (null: as it was written down). Says whether it worked. */
  const save = async (index: number, text: string | null): Promise<boolean> => {
    if (text !== null && !text.trim()) {
      setError({ index, message: intl.formatMessage(messages.emptyError) });
      return false;
    }
    const unchanged = text !== null && text.trim() === lines[index].text;
    // Exactly as written down is no correction; but for a line to check it says that it is right.
    const value = unchanged && !marked(lines[index]) ? null : text;
    setSaving(index);
    setError(null);
    let saved = true;
    try {
      setEdits(await saveTranscriptEdit(job.id, index, value));
    } catch (saveError) {
      setError({ index, message: apiErrorMessage(saveError, intl.formatMessage(messages.saveError)) });
      saved = false;
    }
    setSaving(null);
    return saved;
  };

  /** Leave the line being corrected for something else, with what was typed saved. Not when that fails. */
  const leaveEditor = async (): Promise<boolean> => {
    if (editing === null || draft.current === textOf(editing)) { return true; }
    return save(editing, draft.current);
  };

  /** The next line to check after ``from`` (from the top again after the last): shown and heard. */
  const goToNext = (from: number, left: number[]) => {
    const next = left.find((index) => index > from) ?? left[0];
    if (next === undefined) {
      setChecking(false);
      focusOn.current = [SUGGEST_ID];
      return;
    }
    setChecking(true);
    place.current = next;
    setHeard(next);
    const element = document.getElementById(idOf('line', next));
    if (element) { bringToView(element); }
    playFrom(lines[next].start);
    focusOn.current = [idOf('check', next), idOf('edit', next)];
  };

  const checkNext = async () => {
    if (!await leaveEditor()) { return; }
    setEditing(null);
    goToNext(place.current, leftToCheck);
  };

  /** Done with a line: on to the next one to check, when the author is going through them. */
  const goOnFrom = (index: number) => {
    if (checking && marked(lines[index])) {
      goToNext(index, leftToCheck.filter((other) => other !== index));
    } else {
      focusOn.current = [idOf('edit', index), NEXT_ID, SUGGEST_ID];
    }
  };

  const open = async (index: number) => {
    if (!await leaveEditor()) { return; }
    draft.current = textOf(index) ?? '';
    place.current = index;
    player.current?.pause(); // it would run ahead while the author types; the line's time plays it again
    setError(null);
    setEditing(index);
  };
  // All of the form in view, with its buttons, not half behind the next step at the bottom.
  useEffect(() => {
    const element = editing === null ? null : document.getElementById(idOf('line', editing));
    if (element) { bringToView(element); }
  }, [editing]);

  const saveAndClose = async (index: number, text: string) => {
    if (!await save(index, text)) { return; }
    setEditing(null);
    goOnFrom(index);
  };

  const cancelEdit = (index: number) => {
    setEditing(null);
    setError(null);
    focusOn.current = [idOf('edit', index)];
  };

  /** The line is right as it is. */
  const markRight = async (index: number) => {
    place.current = index;
    if (await save(index, lines[index].text)) { goOnFrom(index); }
  };

  const reasons = (line: Line) => line.warnings.map((warning) => {
    const known = CHECK_REASONS.find(([start]) => warning.startsWith(start));
    return known ? intl.formatMessage(known[1]) : warning;
  });

  const duration = (line: Line) => {
    const seconds = Math.round(line.end - line.start);
    return seconds < 60 ? `${seconds} s` : clock(seconds);
  };

  // Once the text reads well: the service suggests a course from it. Corrections can't change after this.
  const suggest = async () => {
    // A line still open is saved first; if that fails, its message says so.
    if (!await leaveEditor()) { return; }
    setEditing(null);
    setSuggesting(true);
    setSuggestError('');
    player.current?.pause();
    try {
      onSuggested(await suggestCourse(job.id));
    } catch (suggestFailure) {
      setSuggestError(apiErrorMessage(suggestFailure, intl.formatMessage(messages.suggestError)));
      setSuggesting(false);
    }
  };

  // The transcript as a text file, with the author's corrections (and each matched prayer as written).
  const download = () => {
    const rows = lines.map((line, index) => {
      const speaker = SPEAKERS[line.speaker];
      // One row per line: a prayer's verse lines are kept apart with " / ".
      const text = line.prayer?.text.split('\n').join(' / ') ?? textOf(index)
        ?? `(${speaker ? intl.formatMessage(speaker) : line.speaker}, ${duration(line)})`;
      return `[${clock(line.start)}] ${text}`;
    });
    const blob = new Blob([`${job.originalFilename}\n\n${rows.join('\n')}\n`], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${job.originalFilename.replace(/\.[^.]+$/, '')} - transcript.txt`;
    // In the page, and the file link kept a moment: Safari and Firefox start the download only after click().
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };

  // Under a line: why it may be wrong, with the button that says it isn't; or what the author has done with it.
  const note = (line: Line, index: number) => {
    const edit = edits[index];
    if (toCheck(line, index)) {
      return (
        <div className="recording-transcript__note recording-transcript__note--check">
          <Icon src={WarningFilled} className="recording-transcript__note-icon" />
          <span>{reasons(line).join(' ')}</span>
          {/* Nothing written down can't be right. */}
          {line.text && (
            <Button
              id={idOf('check', index)}
              variant="link"
              size="inline"
              className="recording-transcript__link"
              aria-label={intl.formatMessage(messages.rightLabel, { time: clock(line.start) })}
              disabled={saving === index}
              onClick={() => markRight(index)}
            >
              {intl.formatMessage(messages.right)}
            </Button>
          )}
        </div>
      );
    }
    if (edit === undefined) { return null; }
    return (
      <div className="recording-transcript__note">
        <span>{intl.formatMessage(edit === line.text ? messages.checked : messages.corrected)}</span>
        <Button
          variant="link"
          size="inline"
          className="recording-transcript__link"
          disabled={saving === index}
          onClick={() => save(index, null)}
        >
          {intl.formatMessage(messages.undo)}
        </Button>
      </div>
    );
  };

  interface Row {
    kind?: string;
    body: ReactNode;
    action?: ReactNode;
  }

  const row = (line: Line, index: number, { kind, body, action }: Row) => {
    const classes = [
      'recording-transcript__line',
      kind && `recording-transcript__line--${kind}`,
      toCheck(line, index) && 'recording-transcript__line--check',
      index === heard && 'recording-transcript__line--playing',
    ];
    // Not a click on one of its buttons or in the form, nor one that selects some of the text.
    const onClick = (event: MouseEvent) => {
      if (!clean || (event.target as Element).closest('button, form') || window.getSelection()?.toString()) { return; }
      listenTo(index);
    };
    return (
      // By position: two lines can start at the same moment (a line widened into a silence). The click is for the
      // mouse; the line's time is the button that does the same from the keyboard.
      // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
      <li key={index} id={idOf('line', index)} className={classes.filter(Boolean).join(' ')} onClick={onClick}>
        {timeButton(line, index)}
        <div className="recording-transcript__body">
          {body}
          {error?.index === index && editing !== index && (
            <p className="recording-transcript__error" role="alert">{error.message}</p>
          )}
        </div>
        {action}
      </li>
    );
  };

  const speakerOf = ({ speaker }: Line) => (SPEAKERS[speaker] ? intl.formatMessage(SPEAKERS[speaker]) : speaker);

  // Someone else speaks, and it wasn't written down: just who, and for how long.
  const skippedLine = (line: Line, index: number) => {
    const body = (
      <p className="recording-transcript__skipped">
        {intl.formatMessage(messages.notWrittenDown, { speaker: speakerOf(line), duration: duration(line) })}
      </p>
    );
    return row(line, index, { kind: 'skipped', body });
  };

  // A line of chanting written down (only with prayer texts): the prayer it matched, as written. Not corrected here,
  // as that is what the course shows; what was heard can be compared with it when they don't match well.
  const chantingLine = (line: Line, index: number) => {
    const heardOpen = heardShown.includes(index);
    const body = (
      <>
        <p className="recording-transcript__prayer-label">
          {line.prayer
            ? intl.formatMessage(messages.prayerMatched, { name: line.prayer.name })
            : intl.formatMessage(messages.prayerNotMatched)}
        </p>
        <p className={`recording-transcript__text${line.prayer ? ' recording-transcript__text--prayer' : ''}`} lang="bo">
          {line.prayer?.text ?? line.text}
        </p>
        {line.prayer?.weak && (
          <Button
            variant="link"
            size="inline"
            className="recording-transcript__link"
            aria-expanded={heardOpen}
            onClick={() => setHeardShown(
              heardOpen ? heardShown.filter((other) => other !== index) : [...heardShown, index],
            )}
          >
            {intl.formatMessage(heardOpen ? messages.hideHeard : messages.showHeard)}
          </Button>
        )}
        {heardOpen && <p className="recording-transcript__prayer-heard" lang="bo">{line.text}</p>}
        {note(line, index)}
      </>
    );
    return row(line, index, { kind: 'prayer', body });
  };

  const teacherLine = (line: Line, index: number) => {
    const time = clock(line.start);
    if (editing === index) {
      const editor = (
        <LineEditor
          text={textOf(index) ?? ''}
          time={time}
          draft={draft}
          saving={saving === index}
          error={error?.index === index ? error.message : ''}
          onSave={(text) => saveAndClose(index, text)}
          onCancel={() => cancelEdit(index)}
        />
      );
      return row(line, index, { kind: 'editing', body: editor });
    }
    const body = (
      <>
        <p className="recording-transcript__text" lang="bo">{textOf(index)}</p>
        {note(line, index)}
      </>
    );
    const action = (
      <button
        type="button"
        id={idOf('edit', index)}
        className="recording-transcript__correct"
        aria-label={intl.formatMessage(messages.editLine, { time })}
        title={intl.formatMessage(messages.edit)}
        onClick={() => open(index)}
      >
        <Icon src={EditOutline} />
      </button>
    );
    return row(line, index, { body, action });
  };

  const lineRow = (line: Line, index: number) => {
    // A silence is nothing to read.
    if (line.speaker === 'no speech') { return null; }
    if (line.text === null) { return skippedLine(line, index); }
    return line.speaker === 'teacher' ? teacherLine(line, index) : chantingLine(line, index);
  };

  return (
    <section className="recording-transcript" aria-labelledby="recording-transcript-title">
      <header className="recording-transcript__header">
        <div>
          <h2 id="recording-transcript-title" className="recording-transcript__title">
            {intl.formatMessage(messages.title)}
          </h2>
          <p className="recording-transcript__intro">{intl.formatMessage(messages.intro)}</p>
        </div>
        {lines.length > 0 && (
          <Button
            variant="tertiary"
            size="sm"
            iconBefore={FileDownload}
            className="recording-transcript__download"
            onClick={download}
          >
            {intl.formatMessage(messages.download)}
          </Button>
        )}
      </header>

      {clean && (
        <TranscriptPlayer
          audio={player}
          src={clean}
          total={lines.reduce((latest, { end }) => Math.max(latest, end), 0) || job.durationSeconds || 0}
          onTime={(seconds) => setHeard(lineAt(lines, seconds))}
          onPaused={setPaused}
          onPlaying={() => { wanted.current = null; refreshed.current = false; }}
          onError={onAudioError}
          onSeek={(seconds) => {
            const index = lineAt(lines, seconds);
            jumped.current = true;
            place.current = index;
            setHeard(index); // before the recording is loaded, the player doesn't say where it is
            if (player.current) { player.current.currentTime = seconds; }
          }}
        />
      )}

      {transcript.isPending && transcript.fetchStatus !== 'idle' && (
        <Spinner animation="border" size="sm" screenReaderText={intl.formatMessage(messages.loading)} />
      )}
      {(transcript.isError || (!job.downloads?.transcriptJson && !transcript.data)) && (
        <Alert variant="danger">{intl.formatMessage(messages.loadError)}</Alert>
      )}

      {lines.length > 0 && (
        <>
          <ol className="recording-transcript__lines">
            {lines.map(lineRow)}
          </ol>
          {/* What is left to do, always in view at the bottom of a long transcript. */}
          <div className="recording-transcript__next">
            <div className="recording-transcript__next-text">
              {anyMarked && (
                <p className="recording-transcript__left" role="status">
                  {intl.formatMessage(messages.mayBeWrong, { count: leftToCheck.length })}
                  {leftToCheck.length > 0 && (
                    <Button
                      id={NEXT_ID}
                      variant="link"
                      size="inline"
                      className="recording-transcript__link"
                      onClick={checkNext}
                    >
                      {intl.formatMessage(checking ? messages.checkNext : messages.checkThem)}
                    </Button>
                  )}
                </p>
              )}
              <p className="recording-transcript__after">{intl.formatMessage(messages.nextStep)}</p>
            </div>
            <Button
              id={SUGGEST_ID}
              variant="primary"
              className="recording-transcript__suggest"
              disabled={suggesting}
              onClick={suggest}
            >
              {intl.formatMessage(suggesting ? messages.suggesting : messages.suggest)}
            </Button>
            {suggestError && <p className="recording-transcript__error" role="alert">{suggestError}</p>}
          </div>
        </>
      )}
    </section>
  );
};

export default TranscriptScreen;
