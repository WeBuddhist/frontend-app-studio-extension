import type {
  CourseDraft, DraftLesson, DraftSection, Job,
} from './api';

/**
 * The longest texts and lists Studio takes in a draft (sherab-custom-plugin's CourseDraftSerializer). The
 * shaping screen stops at these instead of letting a save fail.
 */
export const DRAFT_LIMITS = {
  title: 255,
  summary: 5000,
  /** A key point or a reflection question. */
  item: 1000,
  /** Key points, reflection questions or practice questions per lesson. */
  items: 10,
  question: 1000,
  option: 500,
  explanation: 2000,
  /** Lessons in one section. */
  sectionLessons: 50,
  /** Sections in the draft. */
  sections: 30,
  /** Options of a practice question. */
  fewestOptions: 2,
  mostOptions: 6,
};

/** The id of the one section, when the author chose to add the recording as one. */
export const SINGLE_SECTION_ID = 'single';

export const lessonsOf = (draft: CourseDraft): DraftLesson[] => draft.sections.flatMap((section) => section.lessons);

/**
 * The sections as the author sees them: the suggested ones, or the one section of every lesson, titled with
 * the course title, when the author chose that.
 */
export const shownSections = (draft: Partial<CourseDraft>): DraftSection[] => (draft.singleSection
  ? [{
    id: SINGLE_SECTION_ID,
    title: draft.courseTitle ?? '',
    lessons: (draft.sections ?? []).flatMap((section) => section.lessons),
  }]
  : draft.sections ?? []);

/** The sections and lessons the course gets: only the lessons kept, and only sections that have any. */
export const keptSections = (draft: Partial<CourseDraft>): DraftSection[] => shownSections(draft)
  .map((section) => ({ ...section, lessons: section.lessons.filter((lesson) => lesson.include) }))
  .filter((section) => section.lessons.length > 0);

/** How many sections the course already had: the new ones are numbered after them, as Studio writes them. */
export const existingSections = (job: Pick<Job, 'courseContext'>): number => job.courseContext?.sections?.length ?? 0;

/**
 * The sections this job added that are still in the course, each with its id in Studio (``block``) and its number in
 * the outline today (the author may have moved or deleted some in Studio since). Where Studio didn't say, numbered as
 * they were written: after the sections the course already had.
 */
export const writtenSections = (
  job: Pick<Job, 'courseDraft' | 'courseContext' | 'courseSections' | 'sectionNumbers'>,
): { section: DraftSection; number: number; block?: string }[] => {
  const sections = keptSections(job.courseDraft);
  const numbers = job.sectionNumbers;
  if (!numbers || numbers.length !== sections.length) {
    const first = existingSections(job) + 1;
    return sections.map((section, index) => ({ section, number: first + index, block: job.courseSections?.[index] }));
  }
  return sections.flatMap((section, index) => {
    const number = numbers[index];
    return number ? [{ section, number, block: job.courseSections?.[index] }] : [];
  });
};

/** A finished job whose sections have all been deleted from the course since. */
export const allSectionsDeleted = (job: Pick<Job, 'status' | 'sectionNumbers'>): boolean => (
  job.status === 'course_ready'
  && Array.isArray(job.sectionNumbers)
  && job.sectionNumbers.length > 0
  && job.sectionNumbers.every((number) => number === null)
);

/** A lesson's length as shown: whole minutes, at least one. */
export const lessonMinutes = (lesson: DraftLesson): number => Math.max(1, Math.round(lesson.minutes));

/** The audio of these lessons together, in whole minutes. */
export const totalMinutes = (lessons: DraftLesson[]): number => Math.round(
  lessons.reduce((total, lesson) => total + lesson.minutes, 0),
);
