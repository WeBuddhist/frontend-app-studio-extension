import {
  useEffect, useMemo, useRef, useState,
} from 'react';
import type { ChangeEvent } from 'react';
import { camelCaseObject } from '@edx/frontend-platform';
import { useIntl } from '@edx/frontend-platform/i18n';
import {
  Alert, Button, Form, Icon, IconButton,
} from '@openedx/paragon';
import {
  Add, ArrowDownward, ArrowUpward, Close, PlayArrow, Stop,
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
import messages from './messages';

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
 * switch lessons off, and edit each lesson's summary, key points and questions, or make the recording one
 * section. Questions and options can be added, and items reordered; a lesson can go back to SherabAI's suggestion,
 * and be listened to or read in the transcript. Sections are numbered as in the course outline, after any the
 * course already has. Where a lesson starts and ends can't change here. Changes are saved as the author goes; once
 * the teacher has reviewed the outline, "Create draft course" cuts the lesson audio and adds the course to Studio,
 * unpublished.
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
  const [transcriptOpen, setTranscriptOpen] = useState<string | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);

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

  // Listening: one player for the screen, stopped at the end of the lesson being heard. The audio link expires
  // after an hour; if it has, the page fetches a fresh one and the lesson plays from the start (once: a second
  // failure is not an expired link).
  const player = useRef<HTMLAudioElement>(null);
  const playEnd = useRef<number | null>(null);
  const wanted = useRef<DraftLesson | null>(null);
  const refreshed = useRef(false);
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
  // Never the right answer's option (its button is disabled), so the right answer stays on the same text.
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

  const listen = (lesson: DraftLesson) => {
    const audio = player.current;
    if (!audio) { return; }
    wanted.current = lesson;
    playEnd.current = lesson.end;
    audio.currentTime = lesson.start;
    setPlaying(lesson.id);
    audio.play().catch(() => {});
  };
  useEffect(() => {
    if (wanted.current && refreshed.current) { listen(wanted.current); }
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

  // ↑ and ↓ for an item of a list: none past either end.
  const moveButtons = (lesson: DraftLesson, field: ListField | 'mcq', index: number, length: number, name: string) => (
    <>
      {index > 0 && (
        <IconButton
          src={ArrowUpward}
          iconAs={Icon}
          size="sm"
          alt={intl.formatMessage(messages.moveUp, { item: name })}
          onClick={() => moveItem(lesson.id, field, index, -1)}
        />
      )}
      {index < length - 1 && (
        <IconButton
          src={ArrowDownward}
          iconAs={Icon}
          size="sm"
          alt={intl.formatMessage(messages.moveDown, { item: name })}
          onClick={() => moveItem(lesson.id, field, index, 1)}
        />
      )}
    </>
  );

  // A list of short texts (key points, reflection questions), each with a Remove button, and an Add button.
  const textList = (lesson: DraftLesson, field: ListField, legend: Message, item: Message, add: Message) => (
    <fieldset className="recording-shape__group">
      <legend className="recording-shape__legend">{intl.formatMessage(legend)}</legend>
      {lesson[field].map((value, index) => {
        const name = intl.formatMessage(item, { number: index + 1 });
        return (
          // eslint-disable-next-line react/no-array-index-key
          <div key={index} className="recording-shape__item">
            <Form.Control
              lang="bo"
              value={value}
              maxLength={DRAFT_LIMITS.item}
              placeholder={name}
              aria-label={name}
              onChange={(event: ChangeEvent<HTMLInputElement>) => (
                setListItem(lesson.id, field, index, event.target.value)
              )}
            />
            {moveButtons(lesson, field, index, lesson[field].length, name)}
            <IconButton
              src={Close}
              iconAs={Icon}
              size="sm"
              alt={intl.formatMessage(messages.remove, { item: name })}
              onClick={() => removeListItem(lesson.id, field, index)}
            />
          </div>
        );
      })}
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
    </fieldset>
  );

  const questionEditor = (lesson: DraftLesson, question: DraftQuestion, index: number) => {
    const number = index + 1;
    return (
      // eslint-disable-next-line react/no-array-index-key
      <div key={index} className="recording-shape__question">
        <div className="recording-shape__item">
          <Form.Control
            lang="bo"
            value={question.question}
            maxLength={DRAFT_LIMITS.question}
            aria-label={intl.formatMessage(messages.question, { number })}
            onChange={(event: ChangeEvent<HTMLInputElement>) => (
              updateQuestion(lesson.id, index, { question: event.target.value })
            )}
          />
          {moveButtons(lesson, 'mcq', index, lesson.mcq.length, intl.formatMessage(messages.questionItem, { number }))}
          <IconButton
            src={Close}
            iconAs={Icon}
            size="sm"
            alt={intl.formatMessage(messages.removeQuestion, { number })}
            onClick={() => updateLesson(lesson.id, (current) => ({ mcq: current.mcq.filter((_, at) => at !== index) }))}
          />
        </div>
        <ol className="recording-shape__options">
          {question.options.map((option, optionIndex) => (
            // eslint-disable-next-line react/no-array-index-key
            <li key={optionIndex} className="recording-shape__option">
              <input
                type="radio"
                name={`recording-shape-${lesson.id}-q${index}`}
                checked={question.answer === optionIndex}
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
              {question.options.length > DRAFT_LIMITS.fewestOptions && (
                <IconButton
                  src={Close}
                  iconAs={Icon}
                  size="sm"
                  disabled={question.answer === optionIndex}
                  alt={intl.formatMessage(
                    question.answer === optionIndex ? messages.keepRightAnswer : messages.removeOption,
                    { number: optionIndex + 1, question: number },
                  )}
                  onClick={() => removeOption(lesson.id, index, optionIndex)}
                />
              )}
            </li>
          ))}
        </ol>
        {question.options.length < DRAFT_LIMITS.mostOptions && (
          <Button
            variant="link"
            size="sm"
            iconBefore={Add}
            className="recording-shape__add"
            onClick={() => addOption(lesson.id, index)}
          >
            {intl.formatMessage(messages.addOption)}
          </Button>
        )}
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
      </div>
    );
  };

  // What was said in the lesson, read-only: the author's corrections in, the parts not written down as short rows.
  const transcriptPanel = (lesson: DraftLesson) => {
    if (transcript.isError || !job.downloads?.transcriptJson) {
      return <p className="recording-shape__transcript-note">{intl.formatMessage(messages.transcriptError)}</p>;
    }
    if (!transcript.data) {
      return <p className="recording-shape__transcript-note">{intl.formatMessage(messages.transcriptLoading)}</p>;
    }
    const edits = job.transcriptEdits ?? {};
    return (
      <ol className="recording-shape__transcript">
        {transcript.data.slice(lesson.firstLine, lesson.lastLine + 1).map((line, at) => {
          const index = lesson.firstLine + at;
          if (line.text === null) {
            const speaker = SPEAKERS[line.speaker];
            return (
              <li key={index} className="recording-shape__transcript-line recording-shape__transcript-line--skipped">
                <span className="recording-shape__transcript-time">{clock(line.start)}</span>
                <span>
                  {intl.formatMessage(messages.transcriptPart, {
                    speaker: speaker ? intl.formatMessage(speaker) : line.speaker,
                    duration: partLength(line),
                  })}
                </span>
              </li>
            );
          }
          return (
            <li key={index} className="recording-shape__transcript-line">
              <span className="recording-shape__transcript-time">{clock(line.start)}</span>
              <span lang="bo">{edits[index] ?? line.text}</span>
            </li>
          );
        })}
      </ol>
    );
  };

  const lessonRow = (lesson: DraftLesson, number: number) => {
    const isOpen = open === lesson.id;
    const suggestion = suggested.get(lesson.id);
    const classes = ['recording-shape__lesson', lesson.include ? '' : 'recording-shape__lesson--off'];
    return (
      <li key={lesson.id} className={classes.filter(Boolean).join(' ')}>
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
          {clean && (
            <IconButton
              src={playing === lesson.id ? Stop : PlayArrow}
              iconAs={Icon}
              size="sm"
              alt={playing === lesson.id
                ? intl.formatMessage(messages.stop)
                : intl.formatMessage(messages.listen, { title: lesson.title })}
              onClick={() => (playing === lesson.id ? player.current?.pause() : listen(lesson))}
            />
          )}
          <span className="recording-shape__minutes">
            {intl.formatMessage(messages.minutes, { minutes: lessonMinutes(lesson) })}
          </span>
          <Button
            variant="tertiary"
            size="sm"
            aria-expanded={isOpen}
            aria-label={isOpen ? undefined : intl.formatMessage(messages.editLesson, { title: lesson.title })}
            onClick={() => setOpen(isOpen ? null : lesson.id)}
          >
            {intl.formatMessage(isOpen ? messages.close : messages.edit)}
          </Button>
        </div>
        {!isOpen && lesson.summary && (
          <p className="recording-shape__preview" lang="bo">{lesson.summary}</p>
        )}
        {isOpen && (
          <div className="recording-shape__details">
            <div className="recording-shape__lesson-tools">
              <Button
                variant="link"
                size="sm"
                aria-expanded={transcriptOpen === lesson.id}
                onClick={() => {
                  setWantTranscript(true);
                  setTranscriptOpen(transcriptOpen === lesson.id ? null : lesson.id);
                }}
              >
                {intl.formatMessage(transcriptOpen === lesson.id ? messages.hideTranscript : messages.showTranscript)}
              </Button>
              {suggestion && confirmReset !== lesson.id && (
                <Button
                  variant="link"
                  size="sm"
                  disabled={sameText(lesson, suggestion)}
                  onClick={() => setConfirmReset(lesson.id)}
                >
                  {intl.formatMessage(messages.reset)}
                </Button>
              )}
            </div>
            {suggestion && confirmReset === lesson.id && (
              <div className="recording-shape__confirm" role="group">
                <span>{intl.formatMessage(messages.resetConfirm)}</span>
                <Button variant="primary" size="sm" onClick={() => resetLesson(lesson.id)}>
                  {intl.formatMessage(messages.resetYes)}
                </Button>
                <Button variant="tertiary" size="sm" onClick={() => setConfirmReset(null)}>
                  {intl.formatMessage(messages.resetCancel)}
                </Button>
              </div>
            )}
            {transcriptOpen === lesson.id && transcriptPanel(lesson)}
            <Form.Group controlId={`recording-shape-${lesson.id}-summary`}>
              <Form.Label className="recording-shape__legend">{intl.formatMessage(messages.summary)}</Form.Label>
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
            {textList(lesson, 'keyPoints', messages.keyPoints, messages.keyPoint, messages.addKeyPoint)}
            <fieldset className="recording-shape__group">
              <legend className="recording-shape__legend">{intl.formatMessage(messages.questions)}</legend>
              {lesson.mcq.map((question, index) => questionEditor(lesson, question, index))}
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
            </fieldset>
            {textList(lesson, 'reflection', messages.reflection, messages.reflectionQuestion, messages.addReflection)}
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
      <header>
        <h2 id="recording-shape-title" className="recording-shape__title">{intl.formatMessage(messages.title)}</h2>
        <p className="recording-shape__intro">{intl.formatMessage(messages.intro)}</p>
        {existing > 0 && (
          <p className="recording-shape__intro">{intl.formatMessage(messages.addedAfter, { count: existing })}</p>
        )}
        {clean && <p className="recording-shape__listen-note">{intl.formatMessage(messages.listenNote)}</p>}
      </header>

      {clean && (
        // Heard a lesson at a time, from its ▶ button; no controls of its own.
        // eslint-disable-next-line jsx-a11y/media-has-caption
        <audio
          ref={player}
          preload="none"
          src={clean}
          hidden
          onTimeUpdate={(event) => {
            if (playEnd.current !== null && event.currentTarget.currentTime >= playEnd.current) {
              event.currentTarget.pause();
            }
          }}
          onPlaying={() => { wanted.current = null; refreshed.current = false; }}
          onPause={() => { playEnd.current = null; setPlaying(null); }}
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
          return (
            <div key={section.id} className="recording-shape__section">
              <Form.Group controlId={`recording-shape-${section.id}`} className="recording-shape__section-head">
                <Form.Label className="recording-shape__section-label">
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
                  return lessonRow(lesson, lessonNumber);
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
