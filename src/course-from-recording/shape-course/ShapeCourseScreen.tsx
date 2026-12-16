import {
  Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState,
} from 'react';
import { createPortal } from 'react-dom';
import type { ChangeEvent, CSSProperties, ReactNode } from 'react';
import { camelCaseObject } from '@edx/frontend-platform';
import { useIntl } from '@edx/frontend-platform/i18n';
import {
  Alert, Button, Form, Icon, IconButton, Spinner, Toast,
} from '@openedx/paragon';
import {
  Add, CallMerge, CallSplit, Check, CheckCircle, Close, ContentCut, Error as ErrorIcon, ExpandLess, ExpandMore,
  FormatListBulleted, Headphones, MergeType, North, Pause, PlayArrow, Quiz, SelfImprovement, South, Subject, SwapVert,
  Undo,
} from '@openedx/paragon/icons';

import {
  apiErrorMessage, buildCourse, combineLessons, markRewriteSeen, moveLine, saveCourseDraft, splitLesson,
} from '../data/api';
import type {
  CourseDraft, DraftLesson, DraftQuestion, DraftSection, Job, LessonRewrite, TranscriptLine,
} from '../data/api';
import {
  DRAFT_LIMITS, existingSections, lessonMinutes, lessonsOf, shownSections, totalMinutes,
} from '../data/draft';
import { clock } from '../data/format';
import useServiceFile from '../data/useServiceFile';
import { SPEAKERS } from '../transcript/TranscriptScreen';
import MoreMenu from '../MoreMenu';
import type { MoreMenuItem } from '../MoreMenu';
import BinIcon from './BinIcon';
import messages from './messages';
import {
  canMergeUp, combineChoice, mergeUp, moveToNext, moveToPrevious, newSectionId, putRewritten, regroupChoices,
  startSectionAt,
} from './regroup';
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
// Where the page keeps the space under the steps (CourseFromRecordingPage's ASIDE_ID; not imported, so this screen
// doesn't depend on the page).
const OUTLINE_SLOT = 'course-from-recording-aside';

const isTransient = (error: unknown) => {
  const status = (error as { response?: { status?: number } })?.response?.status;
  return !status || status >= 500 || status === 429;
};

type Message = typeof messages.title;
type SaveState = 'saved' | 'saving' | 'failed';
type ListField = 'keyPoints' | 'reflection';
/**
 * What is playing: one of a lesson's recordings ('recitation', 'bo', 'translator', 'whole') or one transcript line
 * ('line').
 */
type Playing = { lesson: string, track: string };
const keyOf = ({ lesson, track }: Playing) => `${lesson}:${track}`;

const badQuestion = ({ question, options }: DraftQuestion) => {
  const texts = options.map((option) => option.trim());
  return !question.trim() || texts.includes('') || new Set(texts).size !== texts.length;
};

/** What stops a lesson being saved as it is: no title, or a practice question that doesn't work. */
const lessonProblem = (lesson: DraftLesson) => !lesson.title.trim() || lesson.mcq.some(badQuestion);

/** What stops the draft from being saved (Studio would refuse it), or null. */
const problemOf = (draft: CourseDraft): Message | null => {
  if (draft.singleSection && !draft.courseTitle.trim()) { return messages.problemSectionTitle; }
  if (draft.singleSection && lessonsOf(draft).filter((lesson) => lesson.include).length > DRAFT_LIMITS.sectionLessons) {
    return messages.problemOneSectionTooBig;
  }
  if (!draft.singleSection && draft.sections.some((section) => section.lessons.length > DRAFT_LIMITS.sectionLessons)) {
    return messages.problemSectionTooBig;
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
   * Called with the job once the author asks SherabAI to combine or split subsections (it then shows the request).
   */
  onRewriteAsked: (job: Job) => void;
  /**
   * Called with the author's latest draft when the screen closes (e.g. to confirm Start over), so the page's
   * copy of the job is current if the screen opens again: it starts from that copy. ``handoff`` settles once
   * the save still under way when it closed is done; the page gives it to the screen opened next (``handoff``).
   */
  onDraftChange: (draft: CourseDraft, draftRevision: number, handoff: Promise<SaveHandoff>) => void;
  /** Called once SherabAI's lessons (request ``id``) are in the draft, so the page's copy doesn't offer them again. */
  onRewriteApplied?: (requestId: string) => void;
  /** The last screen's save, still under way when it closed: this one waits for it before saving. */
  handoff?: Promise<SaveHandoff> | null;
}

/** Where the last screen's saving ended: Studio's revision then, and whether changes were left unsaved. */
export interface SaveHandoff {
  revision: number;
  unsaved: boolean;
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
  job, onLinksExpired, onBuilt, onRewriteAsked, onDraftChange, onRewriteApplied, handoff,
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
  // After the sections are regrouped: the draft as it was, to put back with Undo, and what was done.
  const [undo, setUndo] = useState<{ draft: CourseDraft; message: string } | null>(null);
  // Subsections written again by SherabAI, combined or split. The first of two to combine, while the author confirms;
  // the subsection being split while its picker is open, and the line chosen to start its second part; while the
  // request is sent; and why the last one failed, shown under the subsections it was for.
  const [confirmCombine, setConfirmCombine] = useState<string | null>(null);
  // Cutting a subsection in its transcript: splitting it, or changing where the next one starts; and the line
  // chosen for the (new) next subsection to start with, once there is one.
  // The course outline beside the screen, under the steps (the page's ASIDE_ID), once that is on the page; and the
  // part of the screen to bring into view, once it is drawn (from the outline).
  const [aside, setAside] = useState<HTMLElement | null>(null);
  useEffect(() => { setAside(document.getElementById(OUTLINE_SLOT)); }, []);
  const [jumpTo, setJumpTo] = useState<string | null>(null);
  useEffect(() => {
    if (!jumpTo) { return; }
    const target = document.getElementById(jumpTo);
    target?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    setJumpTo(null);
  }, [jumpTo]);
  // Units the author has folded away (by unitId), so only their headers show.
  const [collapsedUnits, setCollapsedUnits] = useState<Set<string>>(() => new Set());
  // The line just chosen while cutting, and where it was on the screen: choosing moves the "starts here" line, so
  // the lines shift; the list scrolls back by as much, so the line chosen stays under the pointer.
  const cutAnchor = useRef<{ key: string; top: number } | null>(null);
  const [cutMode, setCutMode] = useState<{ lessonId: string; kind: 'split' | 'move'; line: number | null } | null>(null);
  const [asking, setAsking] = useState(false);
  const [rewriteError, setRewriteError] = useState<{
    kind: LessonRewrite['kind']; lessons: string[]; line?: number | null; message: string;
  } | null>(null);
  // A new section, whose title box gets the focus once it is on the screen.
  const [focusSection, setFocusSection] = useState<string | null>(null);
  // Shown for whichever lesson is open, once the author asks for it.
  const [showTranscript, setShowTranscript] = useState(false);
  const [playing, setPlaying] = useState<Playing | null>(null);
  // Where each recording was paused (seconds of the recording, by keyOf), to go on from there.
  const [resumeAt, setResumeAt] = useState<Record<string, number>>({});
  // Where in the recording the player is, to the half second, while something plays.
  const [position, setPosition] = useState(0);

  // SherabAI's suggestion as it was first made, for "Reset to suggestion"; and, for a subsection it wrote again
  // (combined, split or moved), what it wrote then.
  const suggestionFile = useServiceFile<object>(job.id, 'suggestion', job.downloads?.courseSuggestion);
  const suggested = useMemo(() => {
    const suggestion = suggestionFile.data ? camelCaseObject(suggestionFile.data) as CourseDraft : null;
    const lessons = (suggestion?.sections ?? []).flatMap((section) => section.lessons);
    const rewritten = (job.rewrittenTexts ?? []).map(({ id, text }) => [id, { id, ...text } as DraftLesson] as const);
    return new Map([...lessons.map((lesson) => [lesson.id, lesson] as const), ...rewritten]);
  }, [suggestionFile.data, job.rewrittenTexts]);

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
  // The link the player has. Studio signs a new link each time the page reads the job (every few seconds while
  // SherabAI writes, and when the window gets focus); a new src would stop what is playing, so the player takes a
  // new one only while nothing plays, or after its own link failed (expired).
  const [audioSrc, setAudioSrc] = useState(clean);

  // Saving: a moment after the last change the latest draft goes to Studio, one save at a time.
  const latest = useRef(draft);
  // Which save of the draft the page's copy follows: sent with each change, and moved on by each save (Studio
  // refuses a change from an older copy, e.g. another tab's).
  const revision = useRef(job.draftRevision ?? 0);
  const unsaved = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const running = useRef<Promise<boolean> | null>(null);
  const mounted = useRef(true);
  // SherabAI's lessons just put in the draft (their request's id), until a save has them.
  const awaitingSave = useRef<string | null>(null);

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
    const applied = awaitingSave.current;
    running.current = saveCourseDraft(job.id, forSaving(latest.current), revision.current).then((saved) => {
      revision.current = saved.draftRevision;
      if (applied && awaitingSave.current === applied) {
        awaitingSave.current = null;
        onRewriteApplied?.(applied);
        markRewriteSeen(job.id, applied).catch(() => {});
      }
      return true;
    }, (error) => {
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
    // The last screen closed while saving: wait for that save (as for one of this screen's own) and go on from the
    // revision it reached, saving what it couldn't.
    if (handoff) {
      const waiting = handoff.then((last) => {
        revision.current = last.revision;
        if (last.unsaved) {
          unsaved.current = true;
          setSaveState('failed');
        }
        return !last.unsaved;
      });
      running.current = waiting;
      waiting.then(() => {
        if (running.current === waiting) { running.current = null; }
        if (unsaved.current && mounted.current) { save(); }
      });
    }
    return () => {
      mounted.current = false;
      window.removeEventListener('beforeunload', warn);
      const draftNow = latest.current;
      // Finish saving (or wait for the save under way), then say where it ended.
      const lastSave = save().then((ok) => ({ revision: revision.current, unsaved: !ok || unsaved.current }));
      onDraftChange(draftNow, revision.current, lastSave);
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

  // Regrouping the sections (regroup.ts): saved like any change, with a notice to undo it.
  const regroup = (sections: DraftSection[], message: Message) => {
    setUndo({ draft: latest.current, message: intl.formatMessage(message) });
    change({ ...latest.current, sections });
  };
  const startSection = (lessonId: string) => {
    const id = newSectionId(latest.current.sections);
    regroup(startSectionAt(latest.current.sections, lessonId, id), messages.regroupedStart);
    setFocusSection(id);
  };
  // Undo puts back the sections and the subsections as they were before the action, but keeps any change made
  // since to a subsection or section title that is still there.
  const undoRegroup = () => {
    if (undo) {
      const now = latest.current;
      const lessons = new Map(lessonsOf(now).map((lesson) => [lesson.id, lesson]));
      const titles = new Map(now.sections.map((section) => [section.id, section.title]));
      change({
        ...now,
        sections: undo.draft.sections.map((section) => ({
          ...section,
          title: titles.get(section.id) ?? section.title,
          lessons: section.lessons.map((lesson) => lessons.get(lesson.id) ?? lesson),
        })),
      });
    }
    setUndo(null);
  };
  // Combining or splitting subsections. The request is the page's copy of the job, asked for again every few seconds
  // while SherabAI writes; once written, the new subsections go in place of the ones they replace (once per request),
  // with Undo.
  const request = job.lessonRewrite ?? null;
  const rewriting = request?.state === 'writing' ? request.lessons : null;
  const seenWriting = useRef<string | null>(null);
  const putIn = useRef(new Set<string>());
  useEffect(() => {
    if (!request) { return; }
    if (request.state === 'writing') {
      seenWriting.current = request.id;
    } else if (request.state === 'done' && request.result && !putIn.current.has(request.id)) {
      putIn.current.add(request.id);
      const sections = putRewritten(latest.current.sections, request.lessons, request.result);
      if (sections) {
        regroup(sections, {
          combine: messages.regroupedCombine, split: messages.regroupedSplit, move: messages.regroupedMoveLine,
        }[request.kind]);
        // Said once a save with them in it is done (see save): from then they are the page's (to keep or undo),
        // and the screen opened again doesn't put them in a second time. Not before: unsaved, they must still come
        // back if the author leaves.
        awaitingSave.current = request.id;
        save();
      }
    } else if (request.state === 'failed' && seenWriting.current === request.id) {
      // Only a failure this page saw coming: not an old one, when the page opens again.
      seenWriting.current = null;
      setRewriteError({
        kind: request.kind,
        lessons: request.lessons,
        line: request.line,
        message: request.error || intl.formatMessage(messages.rewriteError),
      });
    }
  }, [request?.id, request?.state]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Sends a request (``send``, given the latest draft), for ``asked``: what to show if it fails. */
  const ask = async (
    send: (draft: CourseDraft) => Promise<Job>,
    asked: { kind: LessonRewrite['kind']; lessons: string[]; line?: number },
  ) => {
    setConfirmCombine(null);
    setCutMode(null);
    setRewriteError(null);
    // An earlier Undo would now put back a draft the request can't follow.
    setUndo(null);
    if (open && asked.lessons.includes(open)) { setOpen(null); }
    setAsking(true);
    // The draft goes with the request, which takes its turn with the saves: one at a time, each following the
    // revision the one before reached (Studio refuses two from the same one).
    clearTimeout(timer.current);
    while (running.current) {
      await running.current; // eslint-disable-line no-await-in-loop
    }
    clearTimeout(timer.current);
    const sent = latest.current;
    const sending = send(forSaving(sent)).then((answer) => {
      revision.current = answer.draftRevision ?? revision.current;
      if (latest.current === sent) {
        unsaved.current = false;
        setSaveState('saved');
        setSaveError('');
      }
      return answer;
    });
    // A save asked for meanwhile waits for this, then goes on from its revision.
    const turn: Promise<boolean> = sending.then(() => true, () => true).then((done) => {
      if (running.current === turn) { running.current = null; }
      return done;
    });
    running.current = turn;
    try {
      const updated = await sending;
      seenWriting.current = updated.lessonRewrite?.id ?? null;
      onRewriteAsked(updated);
    } catch (error) {
      setRewriteError({ ...asked, message: apiErrorMessage(error, intl.formatMessage(messages.rewriteError)) });
    } finally {
      if (mounted.current) {
        setAsking(false);
        if (unsaved.current) { timer.current = setTimeout(() => { save(); }, SAVE_AFTER_MS); }
      }
    }
  };
  const askCombine = (firstId: string, secondId: string) => ask(
    (sent) => combineLessons(job.id, [firstId, secondId], sent, revision.current),
    { kind: 'combine', lessons: [firstId, secondId] },
  );
  const askSplit = (lessonId: string, line: number) => ask(
    (sent) => splitLesson(job.id, lessonId, line, sent, revision.current),
    { kind: 'split', lessons: [lessonId], line },
  );
  const askMove = (lessonId: string, nextId: string, line: number) => ask(
    (sent) => moveLine(job.id, lessonId, line, sent, revision.current),
    { kind: 'move', lessons: [lessonId, nextId], line },
  );

  useLayoutEffect(() => {
    const anchor = cutAnchor.current;
    cutAnchor.current = null;
    const row = anchor && document.querySelector<HTMLElement>(`[data-cut-line="${anchor.key}"]`);
    if (!anchor || !row) { return; }
    const shift = row.getBoundingClientRect().top - anchor.top;
    if (!shift) { return; }
    const list = row.closest<HTMLElement>('.recording-shape__cut-lines');
    if (list && list.scrollHeight > list.clientHeight) {
      list.scrollTop += shift;
    } else {
      window.scrollBy(0, shift);
    }
  }, [cutMode]);

  useEffect(() => {
    if (focusSection) {
      document.getElementById(`recording-shape-${focusSection}`)?.focus();
      setFocusSection(null);
    }
  }, [focusSection]);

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
  // Each row of a list the author reorders keeps its own id as it moves (not its place, which changes), so a row
  // dropped in its new place stays there rather than being animated back from its old one. By list ("lesson id:
  // field"); a list that gets longer or shorter some other way (Reset, Undo) has ids added or dropped at its end.
  const rowIds = useRef(new Map<string, string[]>());
  const lastRowId = useRef(0);
  const rowIdsFor = (lessonId: string, field: ListField | 'mcq', length: number) => {
    const list = `${lessonId}:${field}`;
    const ids = (rowIds.current.get(list) ?? []).slice(0, length);
    while (ids.length < length) {
      lastRowId.current += 1;
      ids.push(`${list}:${lastRowId.current}`);
    }
    rowIds.current.set(list, ids);
    return ids;
  };
  const moveRowId = (lessonId: string, field: ListField | 'mcq', from: number, to: number) => {
    const list = `${lessonId}:${field}`;
    rowIds.current.set(list, moved(rowIds.current.get(list) ?? [], from, to));
  };
  const removeRowId = (lessonId: string, field: ListField | 'mcq', index: number) => {
    const list = `${lessonId}:${field}`;
    rowIds.current.set(list, (rowIds.current.get(list) ?? []).filter((_, at) => at !== index));
  };

  const removeListItem = (lessonId: string, field: ListField, index: number) => {
    removeRowId(lessonId, field, index);
    updateLesson(lessonId, (lesson) => ({ [field]: lesson[field].filter((_, at) => at !== index) }));
  };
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
  const moveItem = (lessonId: string, field: ListField | 'mcq', index: number, by: number) => {
    moveRowId(lessonId, field, index, index + by);
    updateLesson(lessonId, (lesson) => (field === 'mcq'
      ? { mcq: moved(lesson.mcq, index, index + by) }
      : { [field]: moved(lesson[field], index, index + by) }));
  };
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
    if (clean !== audioSrc && (!playing || refreshed.current)) {
      setAudioSrc(clean);
    }
  }, [clean, playing]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (wanted.current && refreshed.current) {
      playPieces(wanted.current.key, wanted.current.pieces, wanted.current.from);
    }
  }, [audioSrc]); // eslint-disable-line react-hooks/exhaustive-deps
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
    if (rewriting) {
      setBuildError(intl.formatMessage(messages.waitForRewrite));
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
  // The header folds the unit away or opens it again: the whole band is the button, with a chevron at its end.
  const toggleUnit = (id: string) => setCollapsedUnits((before) => {
    const after = new Set(before);
    if (after.has(id)) { after.delete(id); } else { after.add(id); }
    return after;
  });
  const unitCard = ({
    id, number, name, icon, note = null, count = null, empty = false, children,
  }: {
    id: string, number: number, name: Message, icon: typeof Headphones, note?: Message | null,
    count?: number | null, empty?: boolean, children: ReactNode,
  }) => {
    const collapsed = collapsedUnits.has(id);
    const classes = [
      'recording-shape__unit',
      empty ? 'recording-shape__unit--empty' : '',
      collapsed ? 'recording-shape__unit--collapsed' : '',
    ];
    return (
      <section className={classes.filter(Boolean).join(' ')} aria-labelledby={`${id}-heading`}>
        <div className="recording-shape__unit-head">
          <Icon src={icon} className="recording-shape__unit-icon" />
          <h3 id={`${id}-heading`} className="recording-shape__unit-name">
            <button
              type="button"
              className="recording-shape__unit-toggle"
              aria-expanded={!collapsed}
              aria-controls={`${id}-body`}
              onClick={() => toggleUnit(id)}
            >
              <span className="recording-shape__unit-label">{intl.formatMessage(messages.unitLabel, { number })}</span>
              {/* Read out as "Unit 1 Listen". */}
              {' '}
              <span className="recording-shape__unit-title">
                {intl.formatMessage(name)}
                {count !== null && countOf(count)}
              </span>
              <Icon src={collapsed ? ExpandMore : ExpandLess} className="recording-shape__unit-chevron" />
            </button>
          </h3>
          {note && !collapsed && <p className="recording-shape__unit-note">{intl.formatMessage(note)}</p>}
          {empty && <p className="recording-shape__unit-empty">{intl.formatMessage(messages.unitLeftOut)}</p>}
        </div>
        {!collapsed && <div id={`${id}-body`} className="recording-shape__unit-body">{children}</div>}
      </section>
    );
  };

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
    const ids = rowIdsFor(lesson.id, field, lesson[field].length);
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
            onClick: () => {
              removeRowId(lesson.id, 'mcq', index);
              updateLesson(lesson.id, (current) => ({ mcq: current.mcq.filter((_, at) => at !== index) }));
            },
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
    const ids = rowIdsFor(lesson.id, 'mcq', lesson.mcq.length);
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

  // A subsection's number in its section in the course (as "Subsection 2" over its title), or 1.
  const placeOf = (lessonId: string) => {
    // As the rows are numbered: in the section shown (the one section, when the recording is written as one).
    const section = shownSections(draft).find((item) => item.lessons.some((one) => one.id === lessonId));
    const keptHere = (section?.lessons ?? []).filter((one) => one.include);
    return Math.max(1, keptHere.findIndex((one) => one.id === lessonId) + 1);
  };

  /** A length in words for the author: '45 s', or '2:05'. */
  const lengthOf = (seconds: number) => {
    const rounded = Math.max(0, Math.round(seconds));
    return rounded < 60 ? `${rounded} s` : clock(rounded);
  };

  // A transcript line's time, which plays and pauses it: it plays its voice's recording of ``owner`` (the subsection
  // the line is in) from there, the same recording as the players over the transcript, so the two go together (one
  // shows what the other plays, and pausing either pauses both). While the line is being heard it shows ⏸.
  // A line the teacher didn't say (the translator, chanting, a pause), as a part: who and how long. Chanting
  // matched well to a prayer text shows the prayer as written, as the course will; what speech-to-text heard of
  // chanting is rough, so it isn't shown here.
  const partWords = (line: TranscriptLine, textClass: string) => {
    const speaker = SPEAKERS[line.speaker];
    const who = speaker ? intl.formatMessage(speaker) : line.speaker;
    if (line.prayer && !line.prayer.weak) {
      return (
        <span className="recording-shape__transcript-prayer">
          <span className="recording-shape__transcript-skipped">
            {intl.formatMessage(messages.transcriptPrayer, { speaker: who, name: line.prayer.name })}
          </span>
          <span className={`${textClass} recording-shape__transcript-prayer-text`} lang="bo">{line.prayer.text}</span>
        </span>
      );
    }
    return (
      <span className="recording-shape__transcript-skipped">
        {intl.formatMessage(messages.transcriptPart, { speaker: who, duration: partLength(line) })}
      </span>
    );
  };

  const lineTime = (owner: DraftLesson, line: TranscriptLine, index: number) => {
    const time = clock(line.start);
    if (!clean) { return <span className="recording-shape__transcript-time">{time}</span>; }
    // Its own voice's recording at this line (not, say, the teacher's going past the translator's line).
    const heard = playing?.lesson === owner.id && index === nowLine
      && (playing.track === trackOf(line.speaker) || playing.track === 'line');
    return (
      <button
        type="button"
        className={`recording-shape__transcript-time${heard ? ' recording-shape__transcript-time--active' : ''}`}
        aria-label={intl.formatMessage(heard ? messages.pauseAt : messages.playFrom, { time })}
        onClick={() => (heard ? player.current?.pause() : playLine(owner, line))}
      >
        <Icon src={heard ? Pause : PlayArrow} />
        {time}
      </button>
    );
  };

  /** Numbers ``from`` to ``to``. */
  const range = (from: number, to: number) => (
    Array.from({ length: Math.max(0, to - from + 1) }, (_, at) => from + at)
  );

  // Cutting a subsection, as a step of its own over its transcript: splitting it (``next`` undefined: its lines
  // only) or changing where the next subsection starts (its lines, then the next one's). The author picks the line
  // the (new) next subsection starts with: a "✂ Subsection 3 starts here" line goes over it, and a bar at the left
  // of each line shows which subsection it ends up in. Then the two lengths, and Split / Move the line, or Cancel.
  const cutEditor = (lesson: DraftLesson, next: DraftLesson | undefined, place: number) => {
    const lines = transcript.data ?? [];
    const edits = job.transcriptEdits ?? {};
    const moving = Boolean(next);
    const lastLine = next ? next.lastLine : lesson.lastLine;
    const end = next ? next.end : lesson.end;
    const chosen = cutMode?.line ?? null;
    // Where the next subsection starts: the line chosen, or (moving) where it starts now.
    const boundary = chosen ?? (next ? next.firstLine : null);
    const changed = next ? boundary !== next.firstLine : boundary !== null;
    const said = (index: number) => (
      lines[index]?.speaker === 'teacher' && Boolean((edits[index] ?? lines[index]?.text ?? '').trim())
    );
    let blocked = '';
    if (rewriting || asking) {
      blocked = intl.formatMessage(messages.rewriteBusy);
    } else if (problem) {
      blocked = intl.formatMessage(problem);
    }
    const headingId = `recording-shape-${lesson.id}-cut`;
    const at = boundary !== null ? lines[boundary]?.start ?? lesson.start : null;
    return (
      <div className="recording-shape__cut-editor" role="group" aria-labelledby={headingId}>
        <div className="recording-shape__cut-head">
          <p id={headingId} className="recording-shape__cut-title">
            {moving
              ? intl.formatMessage(messages.cutMoveTitle, { number: place + 1 })
              : intl.formatMessage(messages.cutSplitTitle, { current: place })}
          </p>
          <p className="recording-shape__cut-help">
            {intl.formatMessage(moving ? messages.cutMoveHelp : messages.cutSplitHelp, {
              current: place, number: place + 1,
            })}
          </p>
        </div>
        <ol className="recording-shape__cut-lines">
          <li className="recording-shape__cut-part" aria-hidden="true">
            {intl.formatMessage(messages.cutPart, { number: place })}
          </li>
          {range(lesson.firstLine, lastLine).map((index) => {
            const line = lines[index];
            if (!line) { return null; }
            const time = clock(line.start);
            const isBoundary = index === boundary;
            // Any line the teacher says can start the next subsection, but the first (nothing would be left above)
            // and the one it starts with already.
            const choosable = said(index) && index > lesson.firstLine && !isBoundary;
            let owner = '';
            if (boundary !== null) { owner = index >= boundary ? 'second' : 'first'; }
            const words = line.text === null || line.speaker !== 'teacher'
              ? partWords(line, 'recording-shape__cut-text')
              : <span className="recording-shape__cut-text" lang="bo">{edits[index] ?? line.text}</span>;
            return (
              <Fragment key={index}>
                {isBoundary && (
                  <li className="recording-shape__cut-divider" aria-hidden="true">
                    <Icon src={ContentCut} className="recording-shape__cut-divider-icon" />
                    <span>{intl.formatMessage(messages.cutStartsHere, { number: place + 1 })}</span>
                  </li>
                )}
                <li
                  data-cut-line={`${lesson.id}:${index}`}
                  className={[
                    'recording-shape__cut-line',
                    owner ? `recording-shape__cut-line--${owner}` : '',
                    isBoundary ? 'recording-shape__cut-line--chosen' : '',
                  ].filter(Boolean).join(' ')}
                >
                  {lineTime(next && index >= next.firstLine ? next : lesson, line, index)}
                  {choosable ? (
                    <button
                      type="button"
                      className="recording-shape__cut-choose"
                      aria-pressed={isBoundary}
                      aria-label={intl.formatMessage(messages.cutLine, { number: place + 1, time })}
                      onClick={(event) => {
                        const top = event.currentTarget.closest('li')?.getBoundingClientRect().top;
                        cutAnchor.current = top === undefined ? null : { key: `${lesson.id}:${index}`, top };
                        setCutMode({ lessonId: lesson.id, kind: moving ? 'move' : 'split', line: index });
                      }}
                    >
                      {words}
                      <span className="recording-shape__cut-hint" aria-hidden="true">
                        {intl.formatMessage(messages.cutStartHere)}
                      </span>
                    </button>
                  ) : (
                    <div
                      className={`recording-shape__cut-choose recording-shape__cut-choose--${isBoundary ? 'start' : 'fixed'}`}
                    >
                      {words}
                      {/* The line chosen, where "Start here" is on the others: where the next one starts now. */}
                      {isBoundary && (
                        <span className="recording-shape__cut-current">
                          <Icon src={Check} className="recording-shape__cut-current-icon" />
                          {intl.formatMessage(changed ? messages.cutNewStart : messages.cutStartsNow)}
                        </span>
                      )}
                    </div>
                  )}
                </li>
              </Fragment>
            );
          })}
        </ol>
        <div className="recording-shape__cut-actions">
          <span className="recording-shape__cut-summary">
            {blocked || (changed && at !== null ? intl.formatMessage(messages.cutSummary, {
              current: place,
              number: place + 1,
              first: lengthOf(at - lesson.start),
              second: lengthOf(end - at),
            }) : '')}
          </span>
          <Button variant="tertiary" size="sm" onClick={() => setCutMode(null)}>
            {intl.formatMessage(messages.resetCancel)}
          </Button>
          <Button
            variant="primary"
            size="sm"
            iconBefore={moving ? SwapVert : ContentCut}
            disabled={!changed || Boolean(blocked) || boundary === null}
            onClick={() => {
              if (boundary === null) { return; }
              if (next) {
                askMove(lesson.id, next.id, boundary);
              } else {
                askSplit(lesson.id, boundary);
              }
            }}
          >
            {intl.formatMessage(moving ? messages.cutMoveYes : messages.cutSplitYes)}
          </Button>
        </div>
      </div>
    );
  };

  // What was said in the lesson, read-only: the author's corrections in, the parts not written down as short rows.
  // A line's time plays its voice from there; while the lesson plays, the line being heard is marked. Over it, the
  // two ways to cut the subsection, each opening the transcript as a step of its own (cutEditor).
  const transcriptPanel = (lesson: DraftLesson) => {
    if (transcript.isError || !job.downloads?.transcriptJson) {
      return <p className="recording-shape__transcript-note">{intl.formatMessage(messages.transcriptError)}</p>;
    }
    if (!transcript.data) {
      return <p className="recording-shape__transcript-note">{intl.formatMessage(messages.transcriptLoading)}</p>;
    }
    const lines = transcript.data;
    const edits = job.transcriptEdits ?? {};
    const place = placeOf(lesson.id);
    const following = combineChoice(draft.sections, lesson.id);
    const next = following?.allowed ? lessonsOf(draft).find((item) => item.id === following.nextId) : undefined;
    if (cutMode?.lessonId === lesson.id && (cutMode.kind === 'split' || next)) {
      return cutEditor(lesson, cutMode.kind === 'move' ? next : undefined, place);
    }
    const section = draft.sections.find((item) => item.lessons.some((one) => one.id === lesson.id));
    // One subsection more must still fit its section (switched-off ones count, as in Studio's check) and, as one
    // section, all the kept ones too.
    const full = (section?.lessons.length ?? 0) >= DRAFT_LIMITS.sectionLessons
      || (draft.singleSection && kept.length >= DRAFT_LIMITS.sectionLessons);
    // What stops both tools; a full section stops only the split.
    let busy = '';
    if (rewriting || asking) {
      busy = intl.formatMessage(messages.rewriteBusy);
    } else if (problem) {
      // The draft goes with the request, so it must be one Studio would save.
      busy = intl.formatMessage(problem);
    }
    const blocked = busy || (full ? intl.formatMessage(messages.sectionFull, { max: DRAFT_LIMITS.sectionLessons }) : '');
    return (
      <>
        {lesson.include && (
          // The ways to edit the subsection with its transcript, as two cards under a heading: an icon, the tool's
          // name and what it does. Each opens the transcript as a step of its own (cutEditor).
          <div className="recording-shape__cut-tools" role="group" aria-labelledby={`recording-shape-${lesson.id}-tools`}>
            <p id={`recording-shape-${lesson.id}-tools`} className="recording-shape__cut-tools-label">
              {intl.formatMessage(messages.cutToolsLabel)}
            </p>
            <div className="recording-shape__cut-tool-list">
              {[
                {
                  key: 'split' as const,
                  icon: ContentCut,
                  name: intl.formatMessage(messages.cutSplitButton),
                  does: intl.formatMessage(messages.cutSplitDoes),
                  disabled: Boolean(blocked),
                },
                ...(next ? [{
                  key: 'move' as const,
                  icon: SwapVert,
                  name: intl.formatMessage(messages.cutMoveButton, { number: place + 1 }),
                  does: intl.formatMessage(messages.cutMoveDoes, { number: place + 1 }),
                  // Moving the line adds no subsection, so a full section doesn't stop it.
                  disabled: Boolean(busy),
                }] : []),
              ].map((tool) => (
                <button
                  key={tool.key}
                  type="button"
                  className="recording-shape__cut-tool"
                  disabled={tool.disabled}
                  aria-label={tool.name}
                  aria-describedby={`recording-shape-${lesson.id}-${tool.key}-does`}
                  onClick={() => setCutMode({ lessonId: lesson.id, kind: tool.key, line: null })}
                >
                  <Icon src={tool.icon} className="recording-shape__cut-tool-icon" />
                  <span className="recording-shape__cut-tool-text">
                    <span className="recording-shape__cut-tool-name">{tool.name}</span>
                    <span id={`recording-shape-${lesson.id}-${tool.key}-does`} className="recording-shape__cut-tool-does">
                      {tool.does}
                    </span>
                  </span>
                </button>
              ))}
            </div>
            {blocked && <p className="recording-shape__cut-blocked">{blocked}</p>}
          </div>
        )}
        <ol className="recording-shape__transcript" ref={transcriptList}>
          {range(lesson.firstLine, lesson.lastLine).map((index) => {
            const line = lines[index];
            const now = index === nowLine;
            const part = line.text === null || line.speaker !== 'teacher';
            const classes = [
              'recording-shape__transcript-line',
              part && !(line.prayer && !line.prayer.weak) ? 'recording-shape__transcript-line--skipped' : '',
              now ? 'recording-shape__transcript-line--now' : '',
            ];
            return (
              <li key={index} className={classes.filter(Boolean).join(' ')} aria-current={now ? 'true' : undefined}>
                {lineTime(lesson, line, index)}
                {part
                  ? partWords(line, 'recording-shape__transcript-text')
                  : <span className="recording-shape__transcript-text" lang="bo">{edits[index] ?? line.text}</span>}
              </li>
            );
          })}
        </ol>
      </>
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

  // The lesson's recordings as the course will have them: the chanting and prayers, the teacher's Tibetan and the
  // translator's part, each on its own (worked out from who speaks when in the transcript). Without the transcript,
  // the lesson as recorded.
  const lessonPlayers = (lesson: DraftLesson) => {
    if (!clean) { return null; }
    if (!transcript.data && !transcript.isError && job.downloads?.transcriptJson) {
      return <p className="recording-shape__unit-note">{intl.formatMessage(messages.tracksLoading)}</p>;
    }
    const tracks = transcript.data ? lessonTracks(transcript.data, lesson) : null;
    const rows = tracks
      ? [
        tracks.recitation && trackRow(
          lesson,
          'recitation',
          intl.formatMessage(messages.trackRecitation),
          tracks.recitation,
        ),
        tracks.bo && trackRow(lesson, 'bo', intl.formatMessage(messages.trackTeacher), tracks.bo),
        tracks.translator && trackRow(
          lesson,
          'translator',
          intl.formatMessage(messages.trackTranslator),
          tracks.translator,
        ),
      ]
      : [trackRow(lesson, 'whole', intl.formatMessage(messages.trackWhole), [{ start: lesson.start, end: lesson.end }])];
    // The prayers the course will show with the chanting: those the chanting in the lesson matched well.
    const prayerNames = transcript.data ? [...new Set(transcript.data
      .filter((line) => line.prayer && !line.prayer.weak && line.start >= lesson.start && line.start < lesson.end)
      .map((line) => line.prayer!.name))] : [];
    return (
      <div className="recording-shape__tracks">
        <ul className="recording-shape__track-list">{rows}</ul>
        {prayerNames.length > 0 && (
          <p className="recording-shape__unit-note recording-shape__prayers-note">
            {intl.formatMessage(messages.prayersNote, { names: prayerNames.join(', ') })}
          </p>
        )}
        <p className="recording-shape__unit-note">{intl.formatMessage(messages.tracksNote)}</p>
      </div>
    );
  };

  // An open subsection as the units it becomes in the course, in their order, so the author can see what is on
  // which unit: Listen (the audio and the teacher's words), Key points (the main content, then the key points),
  // Check (the practice questions) and Reflect (the reflection questions). The main content is the draft's
  // `summary`: the lesson's teaching written out, not a summary of it.
  const UNITS = ['listen', 'keypoints', 'check', 'reflect'];
  const lessonUnits = (lesson: DraftLesson) => {
    const unitId = (name: string) => `recording-shape-${lesson.id}-${name}`;
    const ids = UNITS.map(unitId);
    const allCollapsed = ids.every((id) => collapsedUnits.has(id));
    // What the course writer leaves out: a unit with nothing in it (blank key points and reflections don't count).
    const keyPointsEmpty = !lesson.summary.trim() && !lesson.keyPoints.some((point) => point.trim());
    const reflectEmpty = !lesson.reflection.some((question) => question.trim());
    return (
      <>
        {/* All four units folded away, or all opened again, at once. */}
        <div className="recording-shape__details-tools">
          <button
            type="button"
            className="recording-shape__fold-all"
            onClick={() => setCollapsedUnits((before) => {
              const after = new Set(before);
              ids.forEach((id) => (allCollapsed ? after.delete(id) : after.add(id)));
              return after;
            })}
          >
            {intl.formatMessage(allCollapsed ? messages.expandAllUnits : messages.collapseAllUnits)}
            <Icon src={allCollapsed ? ExpandMore : ExpandLess} className="recording-shape__fold-all-icon" />
          </button>
        </div>
        {unitCard({
          id: unitId('listen'),
          number: 1,
          name: messages.unitListen,
          icon: Headphones,
          children: (
            <>
              {lessonPlayers(lesson)}
              {/* The transcript as a part of the unit of its own: a framed row saying what it is and what can be
                  done in it, the whole row opening it (Show / Hide); open, the lines and the ways to cut below. */}
              <div className={`recording-shape__transcript-box${showTranscript ? ' recording-shape__transcript-box--open' : ''}`}>
                <button
                  type="button"
                  className="recording-shape__transcript-head"
                  aria-expanded={showTranscript}
                  aria-controls={`recording-shape-${lesson.id}-transcript`}
                  aria-label={intl.formatMessage(showTranscript ? messages.hideTranscript : messages.showTranscript)}
                  onClick={() => {
                    setWantTranscript(true);
                    setShowTranscript(!showTranscript);
                    setCutMode(null);
                  }}
                >
                  <Icon src={Subject} className="recording-shape__transcript-head-icon" />
                  <span className="recording-shape__transcript-head-text">
                    <span className="recording-shape__transcript-head-title">
                      {intl.formatMessage(messages.transcriptTitle)}
                    </span>
                    <span className="recording-shape__transcript-head-note">
                      {intl.formatMessage(lesson.include ? messages.transcriptNoteCut : messages.transcriptNote)}
                    </span>
                  </span>
                  <span className="recording-shape__transcript-head-action" aria-hidden="true">
                    {intl.formatMessage(showTranscript ? messages.transcriptHide : messages.transcriptShow)}
                    <Icon src={showTranscript ? ExpandLess : ExpandMore} />
                  </span>
                </button>
                {showTranscript && (
                  <div id={`recording-shape-${lesson.id}-transcript`} className="recording-shape__transcript-body">
                    {transcriptPanel(lesson)}
                  </div>
                )}
              </div>
            </>
          ),
        })}
        {unitCard({
          id: unitId('keypoints'),
          number: 2,
          name: messages.unitKeyPoints,
          icon: FormatListBulleted,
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
          icon: Quiz,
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
          icon: SelfImprovement,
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

  // A lesson's ⋯ menu: moving it between sections (not while the recording is made one section), and Reset.
  const lessonMenu = (lesson: DraftLesson, suggestion: DraftLesson | undefined): MoreMenuItem[] => {
    const items: MoreMenuItem[] = [];
    const sectionFull = intl.formatMessage(messages.sectionFull, { max: DRAFT_LIMITS.sectionLessons });
    if (!draft.singleSection) {
      const { start, previous, next } = regroupChoices(draft.sections, lesson.id);
      if (start) {
        items.push({
          label: intl.formatMessage(messages.startSection),
          description: start.allowed
            ? intl.formatMessage(messages.startSectionDescription)
            : intl.formatMessage(messages.tooManySections, { max: DRAFT_LIMITS.sections }),
          icon: CallSplit,
          flipIcon: true, // branching down: this subsection and the ones below
          disabled: !start.allowed,
          onClick: () => startSection(lesson.id),
        });
      }
      if (previous) {
        items.push({
          label: intl.formatMessage(messages.moveToPrevious),
          description: previous.allowed ? intl.formatMessage(messages.moveToPreviousDescription) : sectionFull,
          icon: North,
          disabled: !previous.allowed,
          onClick: () => regroup(moveToPrevious(latest.current.sections, lesson.id), messages.regroupedMove),
        });
      }
      if (next) {
        items.push({
          label: intl.formatMessage(messages.moveToNext),
          description: next.allowed ? intl.formatMessage(messages.moveToNextDescription) : sectionFull,
          icon: South,
          disabled: !next.allowed,
          onClick: () => regroup(moveToNext(latest.current.sections, lesson.id), messages.regroupedMove),
        });
      }
    }
    const combine = combineChoice(draft.sections, lesson.id);
    if (combine) {
      let reason = '';
      if (rewriting || asking) {
        reason = intl.formatMessage(messages.rewriteBusy);
      } else if (!combine.allowed) {
        reason = intl.formatMessage(messages.combineKeptOnly);
      } else if (problem) {
        // Studio takes the draft with the request, so it must be one Studio would save.
        reason = intl.formatMessage(problem);
      }
      items.push({
        label: intl.formatMessage(messages.combineNext),
        description: reason || intl.formatMessage(messages.combineNextDescription),
        icon: CallMerge,
        flipIcon: true, // joining down: with the subsection below
        disabled: Boolean(reason),
        onClick: () => setConfirmCombine(lesson.id),
      });
    }
    if (suggestion) {
      items.push({
        label: intl.formatMessage(messages.reset),
        description: intl.formatMessage(messages.resetDescription),
        icon: Undo,
        disabled: sameText(lesson, suggestion),
        onClick: () => setConfirmReset(lesson.id),
      });
    }
    return items;
  };

  // ``place`` is the subsection's place in its section in the course, or null when it is switched off.
  const lessonRow = (lesson: DraftLesson, number: number, place: number | null) => {
    // One SherabAI is writing again (combining or splitting): locked as it is until the new ones take its place.
    const locked = rewriting?.includes(lesson.id) ?? false;
    const isOpen = open === lesson.id && !locked;
    const suggestion = suggested.get(lesson.id);
    const combineWith = combineChoice(draft.sections, lesson.id);
    const nextLesson = combineWith ? lessonsOf(draft).find((item) => item.id === combineWith.nextId) : undefined;
    const classes = [
      'recording-shape__lesson',
      lesson.include ? '' : 'recording-shape__lesson--off',
      isOpen ? 'recording-shape__lesson--open' : '',
      locked ? 'recording-shape__lesson--combining' : '',
    ];
    return (
      <li key={lesson.id} id={`recording-shape-lesson-${lesson.id}`} className={classes.filter(Boolean).join(' ')}>
        {/* As "Section 1" over a section: which subsection of the section this becomes. */}
        <span className="recording-shape__lesson-label" aria-hidden="true">
          {place === null
            ? intl.formatMessage(messages.subsectionNotAdded)
            : intl.formatMessage(messages.subsectionLabel, { number: place })}
        </span>
        <div className="recording-shape__lesson-head">
          <Form.Checkbox
            checked={lesson.include}
            disabled={locked}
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
            disabled={locked}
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
            disabled={locked}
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
          {/* The lesson's rare actions, out of the way: which section it is in, and back to SherabAI's suggestion. */}
          {!locked && lessonMenu(lesson, suggestion).length > 0 && (
            <MoreMenu
              id={`recording-shape-${lesson.id}-more`}
              label={intl.formatMessage(messages.lessonMore, { title: lesson.title })}
              className="recording-shape__more"
              items={lessonMenu(lesson, suggestion)}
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
        {locked && rewriting?.[0] === lesson.id && (
          <div className="recording-shape__combining" role="status">
            <Spinner animation="border" size="sm" className="recording-shape__combining-spinner" />
            {intl.formatMessage({
              combine: messages.combining, split: messages.splitting, move: messages.moving,
            }[request?.kind ?? 'combine'])}
          </div>
        )}
        {confirmCombine === lesson.id && nextLesson && !rewriting && (
          // As "Reset to suggestion": under the row, Cancel, then the button that goes ahead.
          <div className="recording-shape__confirm" role="group">
            <span>
              {intl.formatMessage(messages.combineConfirm, { first: lesson.title, second: nextLesson.title })}
            </span>
            <Button variant="tertiary" size="sm" onClick={() => setConfirmCombine(null)}>
              {intl.formatMessage(messages.resetCancel)}
            </Button>
            <Button
              variant="primary"
              size="sm"
              iconBefore={CallMerge}
              // Joining down, as in the ⋯ menu: with the subsection below.
              className="recording-shape__icon-down"
              disabled={asking}
              onClick={() => askCombine(lesson.id, nextLesson.id)}
            >
              {intl.formatMessage(messages.combineYes)}
            </Button>
          </div>
        )}
        {rewriteError?.lessons[0] === lesson.id && (
          <div className="recording-shape__combine-error" role="alert">
            <Icon src={ErrorIcon} className="recording-shape__field-error-icon" />
            <span className="recording-shape__combine-error-text">{rewriteError.message}</span>
            {rewriteError.kind === 'combine' && nextLesson?.id === rewriteError.lessons[1] && (
              <Button variant="link" size="sm" onClick={() => askCombine(lesson.id, nextLesson.id)}>
                {intl.formatMessage(messages.rewriteTryAgain)}
              </Button>
            )}
            {rewriteError.kind === 'split' && rewriteError.line != null && (
              <Button variant="link" size="sm" onClick={() => askSplit(lesson.id, rewriteError.line as number)}>
                {intl.formatMessage(messages.rewriteTryAgain)}
              </Button>
            )}
            {rewriteError.kind === 'move' && rewriteError.line != null && nextLesson?.id === rewriteError.lessons[1] && (
              <Button
                variant="link"
                size="sm"
                onClick={() => askMove(lesson.id, nextLesson.id, rewriteError.line as number)}
              >
                {intl.formatMessage(messages.rewriteTryAgain)}
              </Button>
            )}
            <IconButton
              src={Close}
              iconAs={Icon}
              size="sm"
              alt={intl.formatMessage(messages.rewriteDismiss)}
              onClick={() => setRewriteError(null)}
            />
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

  // The course outline, beside the screen under the steps: each section (its number in the course, or that it is
  // not added) and its subsections (their number in the section), switched-off ones greyed, a mark on any with a
  // problem or being written again, the open one marked. A section brings it into view; a subsection opens it too.
  const openFromOutline = (lessonId: string) => {
    if (open !== lessonId) {
      if (playing && playing.lesson !== lessonId) { player.current?.pause(); }
      setOpen(lessonId);
      setWantTranscript(true);
    }
    setJumpTo(`recording-shape-lesson-${lessonId}`);
  };
  const outline = () => {
    let number = existing;
    return (
      <nav className="recording-outline" aria-label={intl.formatMessage(messages.outlineLabel)}>
        <p className="recording-outline__title">{intl.formatMessage(messages.outlineTitle)}</p>
        <ol className="recording-outline__sections">
          {sections.map((section) => {
            const added = section.lessons.some((lesson) => lesson.include);
            if (added) { number += 1; }
            let place = 0;
            return (
              <li key={section.id} className="recording-outline__section">
                <button
                  type="button"
                  className={`recording-outline__section-button${added ? '' : ' recording-outline__section-button--off'}`}
                  onClick={() => setJumpTo(`recording-shape-section-${section.id}`)}
                >
                  <span className="recording-outline__section-label">
                    {intl.formatMessage(added ? messages.sectionLabel : messages.outlineNotAdded, { number })}
                    {!section.title.trim() && <Icon src={ErrorIcon} className="recording-outline__problem" />}
                  </span>
                  <span className="recording-outline__name" lang="bo">
                    {section.title.trim() || intl.formatMessage(messages.outlineNoTitle)}
                  </span>
                </button>
                <ol className="recording-outline__lessons">
                  {section.lessons.map((lesson) => {
                    if (lesson.include) { place += 1; }
                    const isOpen = open === lesson.id;
                    const classes = [
                      'recording-outline__lesson',
                      lesson.include ? '' : 'recording-outline__lesson--off',
                      isOpen ? 'recording-outline__lesson--open' : '',
                    ];
                    return (
                      <li key={lesson.id}>
                        <button
                          type="button"
                          className={classes.filter(Boolean).join(' ')}
                          aria-current={isOpen ? 'true' : undefined}
                          onClick={() => openFromOutline(lesson.id)}
                        >
                          <span className="recording-outline__number">{lesson.include ? place : '–'}</span>
                          <span className="recording-outline__name" lang="bo">
                            {lesson.title.trim() || intl.formatMessage(messages.outlineNoTitle)}
                          </span>
                          {rewriting?.includes(lesson.id) && (
                            <Spinner animation="border" size="sm" className="recording-outline__busy" />
                          )}
                          {!rewriting?.includes(lesson.id) && lessonProblem(lesson) && (
                            <Icon src={ErrorIcon} className="recording-outline__problem" />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </li>
            );
          })}
        </ol>
      </nav>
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
        <p className="recording-shape__intro">
          {intl.formatMessage(messages.intro)}
          {/* Adding to a course that has sections: where these go. */}
          {existing > 0 && ` ${intl.formatMessage(messages.addedAfter, { count: existing })}`}
        </p>
      </header>

      {audioSrc && (
        // Heard a lesson at a time, from its play button or a transcript line's time; no controls of its own.
        // eslint-disable-next-line jsx-a11y/media-has-caption
        <audio
          ref={player}
          preload="none"
          src={audioSrc}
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
        {sections.map((section, sectionIndex) => {
          const added = section.lessons.some((lesson) => lesson.include);
          const merge = canMergeUp(sections, section.id);
          if (added) { sectionNumber += 1; }
          let place = 0;
          return (
            <div key={section.id} id={`recording-shape-section-${section.id}`} className="recording-shape__section">
              <Form.Group controlId={`recording-shape-${section.id}`} className="recording-shape__section-head">
                <div className="recording-shape__section-top">
                  <Form.Label className={`recording-shape__section-label${added ? '' : ' recording-shape__section-label--off'}`}>
                    {added
                      ? intl.formatMessage(messages.sectionLabel, { number: sectionNumber })
                      : intl.formatMessage(messages.sectionNotAdded)}
                  </Form.Label>
                  {/* Merging into the section above: the one way to remove a section (its subsections stay). */}
                  {!draft.singleSection && merge && (
                    <MoreMenu
                      id={`recording-shape-${section.id}-more`}
                      label={intl.formatMessage(messages.sectionMore, { number: sectionIndex + 1 })}
                      className="recording-shape__section-more"
                      items={[{
                        label: intl.formatMessage(messages.mergeUp),
                        description: merge.allowed
                          ? intl.formatMessage(messages.mergeUpDescription)
                          : intl.formatMessage(messages.sectionFull, { max: DRAFT_LIMITS.sectionLessons }),
                        icon: MergeType,
                        disabled: !merge.allowed,
                        onClick: () => regroup(mergeUp(latest.current.sections, section.id), messages.regroupedMerge),
                      }]}
                    />
                  )}
                </div>
                <Form.Control
                  lang="bo"
                  value={section.title}
                  maxLength={DRAFT_LIMITS.title}
                  className={`recording-shape__section-title${section.title.trim() ? '' : ' recording-shape__section-title--missing'}`}
                  aria-invalid={!section.title.trim()}
                  aria-describedby={section.title.trim() ? undefined : `recording-shape-${section.id}-missing`}
                  onChange={(event: ChangeEvent<HTMLInputElement>) => setSectionTitle(section.id, event.target.value)}
                />
                {/* Said right at the empty box, not only in the footer. */}
                {!section.title.trim() && (
                  <p id={`recording-shape-${section.id}-missing`} className="recording-shape__field-error">
                    <Icon src={ErrorIcon} className="recording-shape__field-error-icon" />
                    {intl.formatMessage(messages.sectionTitleMissing)}
                  </p>
                )}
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
            {(problem || saveState !== 'saving') && (
              <Icon
                src={problem || saveState === 'failed' ? ErrorIcon : CheckCircle}
                className="recording-shape__saved-icon"
              />
            )}
            {saveText}
          </span>
        </div>
        {/* One slim row: what is kept and whether it is saved at the left; the review tick and the button at the
            right; a problem creating it under both. */}
        <div className="recording-shape__actions">
          <Form.Checkbox
            checked={approved}
            disabled={building}
            className="recording-shape__approved"
            onChange={(event: ChangeEvent<HTMLInputElement>) => { setApproved(event.target.checked); setBuildError(''); }}
          >
            {intl.formatMessage(messages.approved)}
          </Form.Checkbox>
          <Button variant="primary" size="sm" className="recording-shape__create" onClick={build} disabled={building}>
            {intl.formatMessage(building ? messages.creating : messages.create)}
          </Button>
        </div>
        {buildError && <Alert variant="danger" className="recording-shape__alert">{buildError}</Alert>}
      </div>

      {aside && createPortal(outline(), aside)}

      {/* After regrouping the sections: what was done, and a way back. */}
      <Toast
        className="recording-toast"
        show={undo !== null}
        onClose={() => setUndo(null)}
        action={{ label: intl.formatMessage(messages.undo), onClick: undoRegroup }}
      >
        {undo?.message ?? ''}
      </Toast>
    </section>
  );
};

export default ShapeCourseScreen;
