import {
  useEffect, useMemo, useRef, useState,
} from 'react';
import type { ChangeEvent, CSSProperties, ReactNode } from 'react';
import { camelCaseObject } from '@edx/frontend-platform';
import { useIntl } from '@edx/frontend-platform/i18n';
import {
  Alert, Button, Form, Icon, IconButton,
} from '@openedx/paragon';
import {
  Add, ExpandLess, ExpandMore, Layers, Pause, PlayArrow, PlaylistAdd, Undo,
} from '@openedx/paragon/icons';

import { apiErrorMessage, buildCourse, saveCourseDraft } from '../data/api';
import type {
  CourseDraft, DraftLesson, DraftQuestion, Job, TranscriptLine,
} from '../data/api';
import {
  DRAFT_LIMITS, existingSections, lessonMinutes, lessonsOf, shownSections, totalMinutes,
} from '../data/draft';
import { clock } from '../data/format';
import useServiceFile from '../data/useServiceFile';
import { SPEAKERS } from '../transcript/TranscriptScreen';
import MoreMenu from '../MoreMenu';
import BinIcon from './BinIcon';
import messages from './messages';
import { SortableList, SortableRow } from './Sortable';
import {
  lessonTracks, recordingTimeAt, trackLength, trackOf, trackTimeAt,
} from './tracks';
import type { Piece } from './tracks';

// Changes are saved this long after the author stops typing.
const SAVE_AFTER_MS = 800;
// A save that failed because Studio couldn't be reached (or was busy) is tried again this long after.
const RETRY_AFTER_MS = 5000;

/** Worth trying again by itself: no answer, or Studio busy or down. Not a refusal (400, 409...). */
const isTransient = (error: unknown) => {
  const status = (error as { response?: { status?: number } })?.response?.status;
  return !status || status >= 500 || status === 429;
};

type Message = typeof messages.title;
type SaveState = 'saved' | 'saving' | 'failed';
type ListField = 'keyPoints' | 'reflection';
/** What is playing: one of a lesson's recordings ('bo', 'translator', 'whole') or one transcript line ('line'). */
type Playing = { lesson: string, track: string };
const keyOf = ({ lesson, track }: Playing) => `${lesson}:${track}`;

const badQuestion = ({ question, options }: DraftQuestion) => {
  const texts = options.map((option) => option.trim());
  return !question.trim() || texts.includes('') || new Set(texts).size !== texts.length;
};

/** What stops the draft from being saved (Studio would refuse it), or null. */
const problemOf = (draft: CourseDraft): Message | null => {
  if (draft.singleSection && !draft.courseTitle.trim()) { return messages.problemSectionTitle; }
  if (draft.singleSection && lessonsOf(draft).filter((lesson) => lesson.include).length > DRAFT_LIMITS.sectionLessons) {
    return messages.problemOneSectionTooBig;
  }
  if (draft.sections.some((section) => !section.title.trim())) { return messages.problemSectionTitle; }
  if (lessonsOf(draft).some((lesson) => !lesson.title.trim())) { return messages.problemLessonTitle; }
  if (lessonsOf(draft).some((lesson) => lesson.mcq.some(badQuestion))) { return messages.problemQuestion; }
  return null;
};

/** The draft as Studio takes it: empty key points and reflection questions left out. */
const forSaving = (draft: CourseDraft): CourseDraft => ({
  ...draft,
  sections: draft.sections.map((section) => ({
    ...section,
    lessons: section.lessons.map((lesson) => ({
      ...lesson,
      keyPoints: lesson.keyPoints.filter((point) => point.trim()),
      reflection: lesson.reflection.filter((question) => question.trim()),
    })),
  })),
});

/** A new practice question: empty, with four options, the first marked right until the author picks one. */
const emptyQuestion = (): DraftQuestion => ({
  question: '', options: ['', '', '', ''], answer: 0, explanation: '',
});

/** ``items`` with the one at ``from`` moved to ``to``. */
function moved<T>(items: T[], from: number, to: number): T[] {
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/** What "Reset to suggestion" puts back: the lesson's text, not whether it is kept. */
const lessonText = ({
  title, summary, keyPoints, mcq, reflection,
}: DraftLesson) => ({
  title, summary, keyPoints, mcq, reflection,
});
const sameText = (a: DraftLesson, b: DraftLesson) => JSON.stringify(lessonText(a)) === JSON.stringify(lessonText(b));

/** How long a part not written down lasts: '45 s', or '2:05'. */
const partLength = ({ start, end }: TranscriptLine) => {
  const seconds = Math.round(end - start);
  return seconds < 60 ? `${seconds} s` : clock(seconds);
};

interface ShapeCourseScreenProps {
  job: Job;
  /** The download links expire after an hour; called to fetch fresh ones when the audio won't play. */
  onLinksExpired: () => void;
  /** Called with the queued job once the author asks for the course to be made. */
  onBuilt: (job: Job) => void;
  /**
   * Called with the author's latest draft when the screen closes (e.g. to confirm Start over), so the page's
   * copy of the job is current if the screen opens again: it starts from that copy.
   */
  onDraftChange: (draft: CourseDraft) => void;
}

/**
 * The course the service suggested, for the author to shape (design step 6): rename sections and lessons,
 * switch lessons off, and review each lesson's main content, key points and questions, or make the recording one
 * section. Questions and options can be added, and key points and questions dragged into a new order; a lesson
 * can go back to SherabAI's suggestion, and be listened to or read in the transcript. Sections are numbered as in
 * the course outline, after any the course already has. Where a lesson starts and ends can't change here. Changes
 * are saved as the author goes; once the teacher has reviewed the outline, "Create draft course" cuts the lesson
 * audio and adds the course to Studio, unpublished.
 */
const ShapeCourseScreen = ({
  job, onLinksExpired, onBuilt, onDraftChange,
}: ShapeCourseScreenProps) => {
  const intl = useIntl();
  const [draft, setDraft] = useState<CourseDraft>(job.courseDraft as CourseDraft);
  const [open, setOpen] = useState<string | null>(null);
  const [approved, setApproved] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [saveError, setSaveError] = useState('');
  const [buildError, setBuildError] = useState('');
  const [building, setBuilding] = useState(false);
  const [confirmReset, setConfirmReset] = useState<string | null>(null);
  // Shown for whichever lesson is open, once the author asks for it.
  const [showTranscript, setShowTranscript] = useState(false);
  const [playing, setPlaying] = useState<Playing | null>(null);
  // Where each recording was paused (seconds of the recording, by keyOf), to go on from there.
  const [resumeAt, setResumeAt] = useState<Record<string, number>>({});
  // Where in the recording the player is, to the half second, while something plays.
  const [position, setPosition] = useState(0);

  // SherabAI's suggestion as it was first made, for "Reset to suggestion".
  const suggestionFile = useServiceFile<object>(job.id, 'suggestion', job.downloads?.courseSuggestion);
  const suggested = useMemo(() => {
    const suggestion = suggestionFile.data ? camelCaseObject(suggestionFile.data) as CourseDraft : null;
    const lessons = (suggestion?.sections ?? []).flatMap((section) => section.lessons);
    return new Map(lessons.map((lesson) => [lesson.id, lesson]));
  }, [suggestionFile.data]);

  // The transcript, loaded the first time a lesson's is shown (and shared with the transcript screen's copy).
  const [wantTranscript, setWantTranscript] = useState(false);
  const transcript = useServiceFile<TranscriptLine[]>(
    job.id,
    'transcript',
    wantTranscript ? job.downloads?.transcriptJson : undefined,
  );

  // Listening: one player for the screen, on the cleaned recording. What it plays is a list of stretches (a
  // voice's parts of a lesson, or one transcript line), heard one after another, skipping what lies between. The
  // audio link expires after an hour; if it has, the page fetches a fresh one and the same plays again from where it
  // was asked to (once: a second failure is not an expired link).
  const player = useRef<HTMLAudioElement>(null);
  const queue = useRef<{ pieces: Piece[], index: number } | null>(null);
  const wanted = useRef<{ key: Playing, pieces: Piece[], from: number } | null>(null);
  const refreshed = useRef(false);
  // Set when what is playing reaches its end, so the pause that follows starts it over next time.
  const ended = useRef(false);
  const transcriptList = useRef<HTMLOListElement>(null);
  const clean = job.downloads?.clean;

  // Saving: a moment after the last change the latest draft goes to Studio, one save at a time.
  const latest = useRef(draft);
  const unsaved = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const running = useRef<Promise<boolean> | null>(null);
  const mounted = useRef(true);

  const save = async (): Promise<boolean> => {
    clearTimeout(timer.current);
    if (running.current) {
      await running.current;
      return save();
    }
    if (!unsaved.current) { return true; }
    if (problemOf(latest.current)) { return false; }
    unsaved.current = false;
    setSaveState('saving');
    running.current = saveCourseDraft(job.id, forSaving(latest.current)).then(() => true, (error) => {
      unsaved.current = true;
      setSaveError(apiErrorMessage(error, intl.formatMessage(messages.saveError)));
      // Studio unreachable or busy: try again by itself. A refusal waits for the author's next change.
      if (isTransient(error) && mounted.current) {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => { save(); }, RETRY_AFTER_MS);
      }
      return false;
    });
    const ok = await running.current;
    running.current = null;
    if (!ok) {
      setSaveState('failed');
      return false;
    }
    if (unsaved.current) { return save(); }
    setSaveState('saved');
    setSaveError('');
    return true;
  };

  // Leaving the screen: send what isn't saved yet, hand the page the latest draft, and warn before closing
  // the tab with unsaved changes.
  useEffect(() => {
    mounted.current = true; // again after React's development double mount
    const warn = (event: BeforeUnloadEvent) => {
      if (unsaved.current) { event.preventDefault(); }
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      mounted.current = false;
      window.removeEventListener('beforeunload', warn);
      if (unsaved.current) { save(); }
      onDraftChange(latest.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const change = (next: CourseDraft) => {
    latest.current = next;
    unsaved.current = true;
    setDraft(next);
    setBuildError('');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { save(); }, SAVE_AFTER_MS);
  };

  const setSectionTitle = (sectionId: string, title: string) => change(latest.current.singleSection
    // The one section is titled with the course title.
    ? { ...latest.current, courseTitle: title }
    : {
      ...latest.current,
      sections: latest.current.sections.map((section) => (section.id === sectionId ? { ...section, title } : section)),
    });
  const setSingleSection = (singleSection: boolean) => change({ ...latest.current, singleSection });

  const updateLesson = (lessonId: string, update: (lesson: DraftLesson) => Partial<DraftLesson>) => change({
    ...latest.current,
    sections: latest.current.sections.map((section) => ({
      ...section,
      lessons: section.lessons.map((lesson) => (lesson.id === lessonId ? { ...lesson, ...update(lesson) } : lesson)),
    })),
  });

  const setListItem = (lessonId: string, field: ListField, index: number, value: string) => updateLesson(
    lessonId,
    (lesson) => ({ [field]: lesson[field].map((item, at) => (at === index ? value : item)) }),
  );
  const addListItem = (lessonId: string, field: ListField) => updateLesson(
    lessonId,
    (lesson) => ({ [field]: [...lesson[field], ''] }),
  );
  const removeListItem = (lessonId: string, field: ListField, index: number) => updateLesson(
    lessonId,
    (lesson) => ({ [field]: lesson[field].filter((_, at) => at !== index) }),
  );
  const editQuestion = (
    lessonId: string,
    index: number,
    update: (question: DraftQuestion) => Partial<DraftQuestion>,
  ) => updateLesson(
    lessonId,
    (lesson) => ({
      mcq: lesson.mcq.map((question, at) => (at === index ? { ...question, ...update(question) } : question)),
    }),
  );
  const updateQuestion = (lessonId: string, index: number, update: Partial<DraftQuestion>) => (
    editQuestion(lessonId, index, () => update)
  );
  const addQuestion = (lessonId: string) => updateLesson(
    lessonId,
    (lesson) => ({ mcq: [...lesson.mcq, emptyQuestion()] }),
  );
  const addOption = (lessonId: string, index: number) => editQuestion(
    lessonId,
    index,
    (question) => ({ options: [...question.options, ''] }),
  );
  // Never the right answer's option (it has no button), so the right answer stays on the same text.
  const removeOption = (lessonId: string, index: number, option: number) => editQuestion(
    lessonId,
    index,
    (question) => ({
      options: question.options.filter((_, at) => at !== option),
      answer: question.answer > option ? question.answer - 1 : question.answer,
    }),
  );
  const moveItem = (lessonId: string, field: ListField | 'mcq', index: number, by: number) => updateLesson(
    lessonId,
    (lesson) => (field === 'mcq'
      ? { mcq: moved(lesson.mcq, index, index + by) }
      : { [field]: moved(lesson[field], index, index + by) }),
  );
  const resetLesson = (lessonId: string) => {
    const suggestion = suggested.get(lessonId);
    if (suggestion) { updateLesson(lessonId, () => lessonText(suggestion)); }
    setConfirmReset(null);
  };

  /**
   * Plays ``pieces`` of the recording one after another, from ``from`` (by default, or once past the end, the first
   * one's start). What was playing before keeps its place, to go on from there.
   */
  const playPieces = (key: Playing, pieces: Piece[], from = pieces[0]?.start ?? 0) => {
    const audio = player.current;
    if (!audio || !pieces.length) { return; }
    let index = pieces.findIndex((piece) => piece.end > from);
    const start = index < 0 ? pieces[0].start : Math.max(from, pieces[index].start);
    if (index < 0) { index = 0; }
    if (playing && keyOf(playing) !== keyOf(key)) {
      const was = keyOf(playing);
      const at = audio.currentTime;
      setResumeAt((places) => ({ ...places, [was]: at }));
    }
    queue.current = { pieces, index };
    wanted.current = { key, pieces, from: start };
    audio.currentTime = start;
    setPosition(start);
    setPlaying(key);
    audio.play().catch(() => {});
  };
  /** At the end of a stretch, on to the next (skipping the other voice), or stop after the last. */
  const follow = () => {
    const { current } = queue;
    const audio = player.current;
    if (!audio || !current || audio.currentTime < current.pieces[current.index].end) { return; }
    if (current.index + 1 < current.pieces.length) {
      current.index += 1;
      audio.currentTime = current.pieces[current.index].start;
    } else {
      ended.current = true;
      audio.pause();
    }
  };
  /** Moves a recording to ``time`` (seconds of the recording's own length): now if it is playing, else for later. */
  const seek = (key: Playing, pieces: Piece[], time: number) => {
    const at = recordingTimeAt(pieces, time);
    const audio = player.current;
    if (audio && queue.current && playing && keyOf(playing) === keyOf(key)) {
      queue.current.index = Math.max(0, pieces.findIndex((piece) => piece.end > at));
      audio.currentTime = at;
      setPosition(at);
    } else {
      setResumeAt((places) => ({ ...places, [keyOf(key)]: at }));
    }
  };
  // While playing, look many times a second (more often than the player's own time updates), so the jump past the
  // other voice comes before it is heard.
  useEffect(() => {
    if (!playing || typeof requestAnimationFrame !== 'function') { return undefined; }
    let frame = 0;
    const look = () => {
      follow();
      frame = requestAnimationFrame(look);
    };
    frame = requestAnimationFrame(look);
    return () => cancelAnimationFrame(frame);
  }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (wanted.current && refreshed.current) {
      playPieces(wanted.current.key, wanted.current.pieces, wanted.current.from);
    }
  }, [clean]); // eslint-disable-line react-hooks/exhaustive-deps
  const onAudioError = () => {
    if (refreshed.current) {
      wanted.current = null;
      setPlaying(null);
      return;
    }
    refreshed.current = true;
    onLinksExpired();
  };

  const kept = lessonsOf(draft).filter((lesson) => lesson.include);
  const keptMinutes = totalMinutes(kept);
  const problem = problemOf(draft);
  const existing = existingSections(job);
  const sections = shownSections(draft);
  const tooBigForOne = kept.length > DRAFT_LIMITS.sectionLessons;

  // The transcript line being heard: the last of the playing lesson's lines to have started.
  const playingLesson = playing ? lessonsOf(draft).find((lesson) => lesson.id === playing.lesson) : undefined;
  let nowLine = -1;
  if (playingLesson && transcript.data) {
    for (let index = playingLesson.firstLine; index <= playingLesson.lastLine; index += 1) {
      const line = transcript.data[index];
      // Within half a second: the position is kept to the half second.
      if (line && line.start <= position + 0.5) { nowLine = index; }
    }
  }
  // Keeps the line being heard in view in the transcript, scrolling only the transcript, not the page.
  useEffect(() => {
    const list = transcriptList.current;
    const line = list?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!list || !line) { return; }
    const top = line.offsetTop;
    if (top < list.scrollTop || top + line.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = Math.max(0, top - list.clientHeight / 3);
    }
  }, [nowLine]);

  const build = async () => {
    setBuildError('');
    if (!kept.length) {
      setBuildError(intl.formatMessage(messages.keepOne));
      return;
    }
    if (problem) {
      setBuildError(intl.formatMessage(problem));
      return;
    }
    if (!approved) {
      setBuildError(intl.formatMessage(messages.approveFirst));
      return;
    }
    setBuilding(true);
    if (!(await save())) {
      setBuilding(false);
      return;
    }
    try {
      onBuilt(await buildCourse(job.id));
    } catch (error) {
      setBuildError(apiErrorMessage(error, intl.formatMessage(messages.createError)));
      setBuilding(false);
    }
  };

  // A row's remove button (the platform's bin) in a fixed slot, empty when the row can't be removed, so every row's
  // field ends at the same place.
  const removeSlot = (remove: { alt: string, onClick: () => void } | null) => (
    <span className="recording-shape__row-actions">
      {remove ? (
        <IconButton
          src={BinIcon}
          iconAs={Icon}
          className="recording-shape__remove"
          alt={remove.alt}
          onClick={remove.onClick}
        />
      ) : <span className="recording-shape__action-gap" />}
    </span>
  );

  // How many a list has, of the most Studio takes: "4 of 10".
  const countOf = (count: number) => (
    <span className="recording-shape__count-of">
      {intl.formatMessage(messages.partCount, { count, max: DRAFT_LIMITS.items })}
    </span>
  );

  // One unit of the subsection in the course: "Unit 1" and its name on one line, a note when what to do isn't plain
  // from its fields, and, when it has nothing in it, that it will be left out (the course is written without empty
  // units).
  const unitCard = ({
    id, number, name, note = null, count = null, empty = false, children,
  }: {
    id: string, number: number, name: Message, note?: Message | null, count?: number | null, empty?: boolean,
    children: ReactNode,
  }) => (
    <section className={`recording-shape__unit${empty ? ' recording-shape__unit--empty' : ''}`} aria-labelledby={`${id}-heading`}>
      <div className="recording-shape__unit-head">
        <h3 id={`${id}-heading`} className="recording-shape__unit-name">
          <span className="recording-shape__unit-label">{intl.formatMessage(messages.unitLabel, { number })}</span>
          {/* Read out as "Unit 1 Listen". */}
          {' '}
          <span className="recording-shape__unit-title">
            {intl.formatMessage(name)}
            {count !== null && countOf(count)}
          </span>
        </h3>
        {note && <p className="recording-shape__unit-note">{intl.formatMessage(note)}</p>}
        {empty && <p className="recording-shape__unit-empty">{intl.formatMessage(messages.unitLeftOut)}</p>}
      </div>
      {children}
    </section>
  );

  // A list of short texts (key points, reflection questions): each row dragged by its handle to reorder, with a
  // Remove button, and an Add button.
  const textList = (
    lesson: DraftLesson,
    field: ListField,
    // Its label within the unit, with its count; or none when it is all the unit holds (labelled by the unit).
    label: Message | null,
    labelledBy: string,
    item: Message,
    add: Message,
  ) => {
    const names = lesson[field].map((_, index) => intl.formatMessage(item, { number: index + 1 }));
    const ids = lesson[field].map((_, index) => `${lesson.id}-${field}-${index}`);
    const labelId = `recording-shape-${lesson.id}-${field}-label`;
    return (
      <div role="group" className="recording-shape__group" aria-labelledby={label ? labelId : labelledBy}>
        {label && (
          <p id={labelId} className="recording-shape__field-label">
            {intl.formatMessage(label)}
            {countOf(lesson[field].length)}
          </p>
        )}
        <SortableList ids={ids} names={names} onMove={(from, to) => moveItem(lesson.id, field, from, to - from)}>
          {lesson[field].map((value, index) => (
            <SortableRow key={ids[index]} id={ids[index]} name={names[index]} className="recording-shape__item">
              {(handle) => (
                <>
                  {handle}
                  <Form.Control
                    lang="bo"
                    value={value}
                    maxLength={DRAFT_LIMITS.item}
                    placeholder={names[index]}
                    aria-label={names[index]}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => (
                      setListItem(lesson.id, field, index, event.target.value)
                    )}
                  />
                  {removeSlot({
                    alt: intl.formatMessage(messages.remove, { item: names[index] }),
                    onClick: () => removeListItem(lesson.id, field, index),
                  })}
                </>
              )}
            </SortableRow>
          ))}
        </SortableList>
        {/* Studio takes up to ten. */}
        {lesson[field].length < DRAFT_LIMITS.items && (
          <Button
            variant="link"
            size="sm"
            iconBefore={Add}
            className="recording-shape__add"
            onClick={() => addListItem(lesson.id, field)}
          >
            {intl.formatMessage(add)}
          </Button>
        )}
      </div>
    );
  };

  // A practice question: its text (with the handle the whole question is dragged by), its options with the right
  // one marked, and why that one is right.
  const questionEditor = (lesson: DraftLesson, question: DraftQuestion, index: number, handle: ReactNode) => {
    const number = index + 1;
    return (
      <>
        {/* Its number, over its text box (which carries the same name for screen readers). */}
        <span className="recording-shape__question-number" aria-hidden="true">
          {intl.formatMessage(messages.question, { number })}
        </span>
        <div className="recording-shape__item">
          {handle}
          <Form.Control
            lang="bo"
            value={question.question}
            maxLength={DRAFT_LIMITS.question}
            className="recording-shape__question-text"
            aria-label={intl.formatMessage(messages.question, { number })}
            onChange={(event: ChangeEvent<HTMLInputElement>) => (
              updateQuestion(lesson.id, index, { question: event.target.value })
            )}
          />
          {removeSlot({
            alt: intl.formatMessage(messages.removeQuestion, { number }),
            onClick: () => updateLesson(lesson.id, (current) => ({
              mcq: current.mcq.filter((_, at) => at !== index),
            })),
          })}
        </div>
        <ol className="recording-shape__options">
          {question.options.map((option, optionIndex) => {
            const right = question.answer === optionIndex;
            return (
              // eslint-disable-next-line react/no-array-index-key
              <li key={optionIndex} className={`recording-shape__option${right ? ' recording-shape__option--right' : ''}`}>
                <input
                  type="radio"
                  className="recording-radio"
                  name={`recording-shape-${lesson.id}-q${index}`}
                  checked={right}
                  aria-label={intl.formatMessage(messages.rightAnswer, { number: optionIndex + 1 })}
                  onChange={() => updateQuestion(lesson.id, index, { answer: optionIndex })}
                />
                <Form.Control
                  lang="bo"
                  value={option}
                  maxLength={DRAFT_LIMITS.option}
                  aria-label={intl.formatMessage(messages.option, { question: number, number: optionIndex + 1 })}
                  onChange={(event: ChangeEvent<HTMLInputElement>) => updateQuestion(lesson.id, index, {
                    options: question.options.map((text, at) => (at === optionIndex ? event.target.value : text)),
                  })}
                />
                {/* The right answer has no ×: its option stays until another is marked right. */}
                {removeSlot(question.options.length > DRAFT_LIMITS.fewestOptions && !right ? {
                  alt: intl.formatMessage(messages.removeOption, { number: optionIndex + 1, question: number }),
                  onClick: () => removeOption(lesson.id, index, optionIndex),
                } : null)}
              </li>
            );
          })}
        </ol>
        {question.options.length < DRAFT_LIMITS.mostOptions && (
          <Button
            variant="link"
            size="sm"
            iconBefore={Add}
            className="recording-shape__add recording-shape__add--option"
            onClick={() => addOption(lesson.id, index)}
          >
            {intl.formatMessage(messages.addOption)}
          </Button>
        )}
        <div className="recording-shape__explain">
          <span className="recording-shape__explain-label" aria-hidden="true">
            {intl.formatMessage(messages.explanationLabel)}
          </span>
          <Form.Control
            lang="bo"
            value={question.explanation}
            maxLength={DRAFT_LIMITS.explanation}
            placeholder={intl.formatMessage(messages.explanationPlaceholder)}
            aria-label={intl.formatMessage(messages.explanation, { number })}
            onChange={(event: ChangeEvent<HTMLInputElement>) => (
              updateQuestion(lesson.id, index, { explanation: event.target.value })
            )}
          />
          {removeSlot(null)}
        </div>
      </>
    );
  };

  // The lesson's practice questions, each dragged by the handle on its text.
  const questionList = (lesson: DraftLesson) => {
    const names = lesson.mcq.map((_, index) => intl.formatMessage(messages.questionItem, { number: index + 1 }));
    const ids = lesson.mcq.map((_, index) => `${lesson.id}-mcq-${index}`);
    return (
      <SortableList ids={ids} names={names} onMove={(from, to) => moveItem(lesson.id, 'mcq', from, to - from)}>
        {lesson.mcq.map((question, index) => (
          <SortableRow key={ids[index]} id={ids[index]} name={names[index]} className="recording-shape__question">
            {(handle) => questionEditor(lesson, question, index, handle)}
          </SortableRow>
        ))}
      </SortableList>
    );
  };

  /**
   * A transcript line's time: its voice's recording (the teacher's or the translator's) from that line on, as in
   * the course; or, for a voice in neither (or a part too short to be kept), just that line.
   */
  const playLine = (lesson: DraftLesson, line: TranscriptLine) => {
    const track = trackOf(line.speaker);
    const pieces = track && transcript.data ? lessonTracks(transcript.data, lesson)[track] : undefined;
    if (track && pieces?.some((piece) => piece.start < line.end && piece.end > line.start)) {
      playPieces({ lesson: lesson.id, track }, pieces, line.start);
    } else {
      playPieces({ lesson: lesson.id, track: 'line' }, [{ start: line.start, end: line.end }]);
    }
  };

  // What was said in the lesson, read-only: the author's corrections in, the parts not written down as short rows.
  // A line's time plays its voice from there; while the lesson plays, the line being heard is marked.
  const transcriptPanel = (lesson: DraftLesson) => {
    if (transcript.isError || !job.downloads?.transcriptJson) {
      return <p className="recording-shape__transcript-note">{intl.formatMessage(messages.transcriptError)}</p>;
    }
    if (!transcript.data) {
      return <p className="recording-shape__transcript-note">{intl.formatMessage(messages.transcriptLoading)}</p>;
    }
    const edits = job.transcriptEdits ?? {};
    return (
      <ol className="recording-shape__transcript" ref={transcriptList}>
        {transcript.data.slice(lesson.firstLine, lesson.lastLine + 1).map((line, at) => {
          const index = lesson.firstLine + at;
          const now = index === nowLine;
          const time = clock(line.start);
          const speaker = SPEAKERS[line.speaker];
          const classes = [
            'recording-shape__transcript-line',
            line.text === null ? 'recording-shape__transcript-line--skipped' : '',
            now ? 'recording-shape__transcript-line--now' : '',
          ];
          return (
            <li key={index} className={classes.filter(Boolean).join(' ')} aria-current={now ? 'true' : undefined}>
              {clean ? (
                <button
                  type="button"
                  className={`recording-shape__transcript-time${now ? ' recording-shape__transcript-time--active' : ''}`}
                  aria-label={intl.formatMessage(messages.playFrom, { time })}
                  onClick={() => playLine(lesson, line)}
                >
                  <Icon src={PlayArrow} />
                  {time}
                </button>
              ) : <span className="recording-shape__transcript-time">{time}</span>}
              {line.text === null ? (
                <span className="recording-shape__transcript-skipped">
                  {intl.formatMessage(messages.transcriptPart, {
                    speaker: speaker ? intl.formatMessage(speaker) : line.speaker,
                    duration: partLength(line),
                  })}
                </span>
              ) : <span className="recording-shape__transcript-text" lang="bo">{edits[index] ?? line.text}</span>}
            </li>
          );
        })}
      </ol>
    );
  };

  // One of the lesson's recordings on its Listen unit, as a small player: play/pause (going on from where it was
  // paused), its name, the time played and its length, and a bar to move through it (by pointer or arrow keys).
  const trackRow = (lesson: DraftLesson, track: string, name: string, pieces: Piece[]) => {
    const key = { lesson: lesson.id, track };
    const isPlaying = playing?.lesson === lesson.id && playing.track === track;
    const total = trackLength(pieces);
    const place = isPlaying ? position : resumeAt[keyOf(key)];
    const elapsed = place === undefined ? 0 : Math.min(total, trackTimeAt(pieces, place));
    const times = { track: name, time: clock(elapsed), total: clock(total) };
    // The bar moves in half seconds: its dot and its filled part both use the time rounded to that, so the filled
    // line always ends at the dot (the browser would otherwise put the dot on the nearest half second and the fill
    // on the exact time, which shows as a gap on a short recording).
    const barEnd = Math.round(total * 2) / 2;
    const barAt = Math.min(barEnd, Math.round(elapsed * 2) / 2);
    return (
      <li key={track} className={`recording-shape__track${isPlaying ? ' recording-shape__track--active' : ''}`}>
        <button
          type="button"
          className="recording-shape__play"
          aria-label={intl.formatMessage(isPlaying ? messages.pauseTrack : messages.playTrack, times)}
          onClick={() => (isPlaying ? player.current?.pause() : playPieces(key, pieces, place))}
        >
          <span className="recording-shape__play-icon">
            <Icon src={isPlaying ? Pause : PlayArrow} />
          </span>
        </button>
        <span className="recording-shape__track-name">{name}</span>
        <span className="recording-shape__track-time">{intl.formatMessage(messages.trackTime, times)}</span>
        <input
          type="range"
          className="recording-shape__seek"
          min={0}
          max={barEnd}
          step={0.5}
          value={barAt}
          aria-label={intl.formatMessage(messages.seekTrack, times)}
          aria-valuetext={intl.formatMessage(messages.trackTimeSpoken, times)}
          style={{ '--recording-played': `${barEnd ? (barAt / barEnd) * 100 : 0}%` } as CSSProperties}
          onChange={(event: ChangeEvent<HTMLInputElement>) => seek(key, pieces, Number(event.target.value))}
        />
      </li>
    );
  };

  // The lesson's recordings as the course will have them: the teacher's Tibetan and the translator's part, each on
  // its own (worked out from who speaks when in the transcript). Without the transcript, the lesson as recorded.
  const lessonPlayers = (lesson: DraftLesson) => {
    if (!clean) { return null; }
    if (!transcript.data && !transcript.isError && job.downloads?.transcriptJson) {
      return <p className="recording-shape__unit-note">{intl.formatMessage(messages.tracksLoading)}</p>;
    }
    const tracks = transcript.data ? lessonTracks(transcript.data, lesson) : null;
    const rows = tracks
      ? [
        tracks.bo && trackRow(lesson, 'bo', intl.formatMessage(messages.trackTeacher), tracks.bo),
        tracks.translator && trackRow(
          lesson,
          'translator',
          intl.formatMessage(messages.trackTranslator),
          tracks.translator,
        ),
      ]
      : [trackRow(lesson, 'whole', intl.formatMessage(messages.trackWhole), [{ start: lesson.start, end: lesson.end }])];
    return (
      <div className="recording-shape__tracks">
        <ul className="recording-shape__track-list">{rows}</ul>
        <p className="recording-shape__unit-note">{intl.formatMessage(messages.tracksNote)}</p>
      </div>
    );
  };

  // An open subsection as the units it becomes in the course, in their order, so the author can see what is on
  // which unit: Listen (the audio and the teacher's words), Key points (the main content, then the key points),
  // Check (the practice questions) and Reflect (the reflection questions). The main content is the draft's
  // `summary`: the lesson's teaching written out, not a summary of it.
  const lessonUnits = (lesson: DraftLesson) => {
    const unitId = (name: string) => `recording-shape-${lesson.id}-${name}`;
    // What the course writer leaves out: a unit with nothing in it (blank key points and reflections don't count).
    const keyPointsEmpty = !lesson.summary.trim() && !lesson.keyPoints.some((point) => point.trim());
    const reflectEmpty = !lesson.reflection.some((question) => question.trim());
    return (
      <>
        {unitCard({
          id: unitId('listen'),
          number: 1,
          name: messages.unitListen,
          children: (
            <>
              {lessonPlayers(lesson)}
              <Button
                variant="link"
                size="sm"
                className="recording-shape__transcript-toggle"
                aria-expanded={showTranscript}
                onClick={() => {
                  setWantTranscript(true);
                  setShowTranscript(!showTranscript);
                }}
              >
                {intl.formatMessage(showTranscript ? messages.hideTranscript : messages.showTranscript)}
              </Button>
              {showTranscript && transcriptPanel(lesson)}
            </>
          ),
        })}
        {unitCard({
          id: unitId('keypoints'),
          number: 2,
          name: messages.unitKeyPoints,
          empty: keyPointsEmpty,
          children: (
            <>
              <Form.Group controlId={`recording-shape-${lesson.id}-summary`} className="recording-shape__field-group">
                <Form.Label className="recording-shape__field-label">{intl.formatMessage(messages.mainContent)}</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  lang="bo"
                  value={lesson.summary}
                  maxLength={DRAFT_LIMITS.summary}
                  onChange={(event: ChangeEvent<HTMLTextAreaElement>) => (
                    updateLesson(lesson.id, () => ({ summary: event.target.value }))
                  )}
                />
              </Form.Group>
              {textList(
                lesson,
                'keyPoints',
                messages.keyPoints,
                `${unitId('keypoints')}-heading`,
                messages.keyPoint,
                messages.addKeyPoint,
              )}
            </>
          ),
        })}
        {unitCard({
          id: unitId('check'),
          number: 3,
          name: messages.unitCheck,
          note: messages.questionsNote,
          count: lesson.mcq.length,
          empty: !lesson.mcq.length,
          children: (
            <div role="group" className="recording-shape__group" aria-labelledby={`${unitId('check')}-heading`}>
              {questionList(lesson)}
              {lesson.mcq.length < DRAFT_LIMITS.items && (
                <Button
                  variant="link"
                  size="sm"
                  iconBefore={Add}
                  className="recording-shape__add"
                  onClick={() => addQuestion(lesson.id)}
                >
                  {intl.formatMessage(messages.addQuestion)}
                </Button>
              )}
            </div>
          ),
        })}
        {unitCard({
          id: unitId('reflect'),
          number: 4,
          name: messages.unitReflect,
          note: messages.reflectionNote,
          count: lesson.reflection.length,
          empty: reflectEmpty,
          children: textList(
            lesson,
            'reflection',
            null,
            `${unitId('reflect')}-heading`,
            messages.reflectionQuestion,
            messages.addReflection,
          ),
        })}
      </>
    );
  };

  // ``place`` is the subsection's place in its section in the course, or null when it is switched off.
  const lessonRow = (lesson: DraftLesson, number: number, place: number | null) => {
    const isOpen = open === lesson.id;
    const suggestion = suggested.get(lesson.id);
    const classes = [
      'recording-shape__lesson',
      lesson.include ? '' : 'recording-shape__lesson--off',
      isOpen ? 'recording-shape__lesson--open' : '',
    ];
    return (
      <li key={lesson.id} className={classes.filter(Boolean).join(' ')}>
        {/* As "Section 1" over a section: which subsection of the section this becomes. */}
        <span className="recording-shape__lesson-label" aria-hidden="true">
          {place === null
            ? intl.formatMessage(messages.subsectionNotAdded)
            : intl.formatMessage(messages.subsectionLabel, { number: place })}
        </span>
        <div className="recording-shape__lesson-head">
          <Form.Checkbox
            checked={lesson.include}
            className="recording-shape__include"
            onChange={(event: ChangeEvent<HTMLInputElement>) => (
              updateLesson(lesson.id, () => ({ include: event.target.checked }))
            )}
          >
            <span className="sr-only">{intl.formatMessage(messages.include, { title: lesson.title })}</span>
          </Form.Checkbox>
          <Form.Control
            lang="bo"
            value={lesson.title}
            maxLength={DRAFT_LIMITS.title}
            aria-label={intl.formatMessage(messages.lessonTitle, { number })}
            className="recording-shape__lesson-title"
            onChange={(event: ChangeEvent<HTMLInputElement>) => (
              updateLesson(lesson.id, () => ({ title: event.target.value }))
            )}
          />
          <span className="recording-shape__minutes">
            {intl.formatMessage(messages.minutes, { minutes: lessonMinutes(lesson) })}
          </span>
          <Button
            variant="tertiary"
            size="sm"
            className="recording-shape__toggle"
            iconAfter={isOpen ? ExpandLess : ExpandMore}
            aria-expanded={isOpen}
            aria-label={isOpen ? undefined : intl.formatMessage(messages.reviewLesson, { title: lesson.title })}
            onClick={() => {
              const next = isOpen ? null : lesson.id;
              // The player is on the open subsection's Listen unit: closing it (or opening another) stops it.
              if (playing && playing.lesson !== next) { player.current?.pause(); }
              setOpen(next);
              // The Listen unit works out its two recordings from the transcript.
              setWantTranscript(true);
            }}
          >
            {intl.formatMessage(isOpen ? messages.close : messages.review)}
          </Button>
          {/* The lesson's rare action, out of the way: back to SherabAI's suggestion (once it has changed). */}
          {suggestion && (
            <MoreMenu
              id={`recording-shape-${lesson.id}-more`}
              label={intl.formatMessage(messages.lessonMore, { title: lesson.title })}
              className="recording-shape__more"
              items={[{
                label: intl.formatMessage(messages.reset),
                description: intl.formatMessage(messages.resetDescription),
                icon: Undo,
                disabled: sameText(lesson, suggestion),
                onClick: () => setConfirmReset(lesson.id),
              }]}
            />
          )}
        </div>
        {suggestion && confirmReset === lesson.id && (
          // Under the lesson's row, as on the Start over screen: Cancel, then the red button that discards.
          <div className="recording-shape__confirm" role="group">
            <span>{intl.formatMessage(messages.resetConfirm)}</span>
            <Button variant="tertiary" size="sm" onClick={() => setConfirmReset(null)}>
              {intl.formatMessage(messages.resetCancel)}
            </Button>
            <Button
              variant="danger"
              size="sm"
              className="recording-shape__reset-yes"
              onClick={() => resetLesson(lesson.id)}
            >
              {intl.formatMessage(messages.resetYes)}
            </Button>
          </div>
        )}
        {isOpen && (
          <div className="recording-shape__details">
            {lessonUnits(lesson)}
          </div>
        )}
      </li>
    );
  };

  let lessonNumber = 0;
  // Only sections with a kept lesson are added, so only they take a number.
  let sectionNumber = existing;
  let saveText = '';
  if (problem) {
    saveText = intl.formatMessage(problem);
  } else if (saveState === 'failed') {
    saveText = saveError;
  } else {
    saveText = intl.formatMessage(saveState === 'saving' ? messages.saving : messages.saved);
  }

  return (
    <section className="recording-shape" aria-labelledby="recording-shape-title">
      <header className="recording-shape__header">
        <h2 id="recording-shape-title" className="recording-shape__title">{intl.formatMessage(messages.title)}</h2>
        <p className="recording-shape__intro">{intl.formatMessage(messages.intro)}</p>
        {/* How the course is made from it: short facts, each on its own line with an icon. */}
        <ul className="recording-shape__facts">
          <li className="recording-shape__fact">
            <Icon src={Layers} className="recording-shape__fact-icon" />
            {intl.formatMessage(messages.unitsNote)}
          </li>
          {existing > 0 && (
            <li className="recording-shape__fact">
              <Icon src={PlaylistAdd} className="recording-shape__fact-icon" />
              {intl.formatMessage(messages.addedAfter, { count: existing })}
            </li>
          )}
        </ul>
      </header>

      {clean && (
        // Heard a lesson at a time, from its play button or a transcript line's time; no controls of its own.
        // eslint-disable-next-line jsx-a11y/media-has-caption
        <audio
          ref={player}
          preload="none"
          src={clean}
          hidden
          onTimeUpdate={(event) => {
            follow();
            // To the half second: enough for the time left and the line being heard, without redrawing
            // the screen at every tick.
            setPosition(Math.floor(event.currentTarget.currentTime * 2) / 2);
          }}
          onPlaying={() => { wanted.current = null; refreshed.current = false; }}
          onPause={(event) => {
            // Paused: remember where, to go on from there. At its end: start over next time.
            if (playing) {
              const was = keyOf(playing);
              const at = event.currentTarget.currentTime;
              const done = ended.current;
              setResumeAt((places) => {
                const next = { ...places };
                if (done) { delete next[was]; } else { next[was] = at; }
                return next;
              });
            }
            ended.current = false;
            queue.current = null;
            setPlaying(null);
          }}
          onError={onAudioError}
        />
      )}

      {/* Only when there is a choice: the suggestion has several sections. */}
      {draft.sections.length > 1 && (
        <div className="recording-shape__sectioning">
          <p className="recording-shape__split">
            {intl.formatMessage(messages.splitInto, { count: draft.sections.length })}
          </p>
          <Form.Switch
            checked={Boolean(draft.singleSection)}
            // Switching back is always possible; making one section only within Studio's limit.
            disabled={building || (!draft.singleSection && tooBigForOne)}
            onChange={(event: ChangeEvent<HTMLInputElement>) => setSingleSection(event.target.checked)}
          >
            {intl.formatMessage(messages.oneSection)}
          </Form.Switch>
          {tooBigForOne && (
            <p className="recording-shape__split-note">
              {intl.formatMessage(messages.oneSectionTooBig, { max: DRAFT_LIMITS.sectionLessons })}
            </p>
          )}
        </div>
      )}

      {/* Locked while the course is being created: a change then would not be in it. */}
      <fieldset disabled={building} className="recording-shape__sections">
        {sections.map((section) => {
          const added = section.lessons.some((lesson) => lesson.include);
          if (added) { sectionNumber += 1; }
          let place = 0;
          return (
            <div key={section.id} className="recording-shape__section">
              <Form.Group controlId={`recording-shape-${section.id}`} className="recording-shape__section-head">
                <Form.Label className={`recording-shape__section-label${added ? '' : ' recording-shape__section-label--off'}`}>
                  {added
                    ? intl.formatMessage(messages.sectionLabel, { number: sectionNumber })
                    : intl.formatMessage(messages.sectionNotAdded)}
                </Form.Label>
                <Form.Control
                  lang="bo"
                  value={section.title}
                  maxLength={DRAFT_LIMITS.title}
                  className="recording-shape__section-title"
                  onChange={(event: ChangeEvent<HTMLInputElement>) => setSectionTitle(section.id, event.target.value)}
                />
              </Form.Group>
              <ul className="recording-shape__lessons">
                {section.lessons.map((lesson) => {
                  lessonNumber += 1;
                  if (lesson.include) { place += 1; }
                  return lessonRow(lesson, lessonNumber, lesson.include ? place : null);
                })}
              </ul>
            </div>
          );
        })}
      </fieldset>

      <div className="recording-shape__footer">
        <div className="recording-shape__status">
          <span className="recording-shape__count">
            {intl.formatMessage(messages.count, { lessons: kept.length, minutes: keptMinutes })}
          </span>
          <span
            className={`recording-shape__saved${problem || saveState === 'failed' ? ' recording-shape__saved--problem' : ''}`}
            role="status"
          >
            {saveText}
          </span>
        </div>
        <Form.Checkbox
          checked={approved}
          disabled={building}
          className="recording-shape__approved"
          onChange={(event: ChangeEvent<HTMLInputElement>) => { setApproved(event.target.checked); setBuildError(''); }}
        >
          {intl.formatMessage(messages.approved)}
        </Form.Checkbox>
        {buildError && <Alert variant="danger" className="recording-shape__alert">{buildError}</Alert>}
        <div className="recording-shape__actions">
          <Button variant="primary" onClick={build} disabled={building}>
            {intl.formatMessage(building ? messages.creating : messages.create)}
          </Button>
        </div>
      </div>
    </section>
  );
};

export default ShapeCourseScreen;
