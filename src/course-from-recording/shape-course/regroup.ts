import type { DraftLesson, DraftSection } from '../data/api';
import { DRAFT_LIMITS } from '../data/draft';

/**
 * Changing which section a subsection (a draft lesson) is in. The lessons always keep the order of the teaching:
 * a section is split at a lesson, merged into the one above it, or a lesson crosses the line between two
 * neighbouring sections. No section is ever left empty (one that loses its last lesson goes), and no lesson is
 * added or removed. Studio checks the same (sherab-custom-plugin's draft_lessons).
 */

/** Where a lesson is: its section's index and its own index in that section, or null. */
const find = (sections: DraftSection[], lessonId: string) => {
  for (let at = 0; at < sections.length; at += 1) {
    const index = sections[at].lessons.findIndex((lesson) => lesson.id === lessonId);
    if (index !== -1) { return { at, index }; }
  }
  return null;
};

const withoutEmpty = (sections: DraftSection[]) => sections.filter((section) => section.lessons.length > 0);

/** What can be done with a lesson: each null when it doesn't apply, or whether the limits allow it. */
export interface RegroupChoices {
  /** Start a new section at this lesson (not the first of its section). */
  start: { allowed: boolean } | null;
  /** Move it to the end of the section above (only the first of a section, not in the first section). */
  previous: { allowed: boolean } | null;
  /** Move it to the start of the section below (only the last of a section, not in the last section). */
  next: { allowed: boolean } | null;
}

export const regroupChoices = (sections: DraftSection[], lessonId: string): RegroupChoices => {
  const place = find(sections, lessonId);
  if (!place) { return { start: null, previous: null, next: null }; }
  const { at, index } = place;
  const section = sections[at];
  const isFirst = index === 0;
  const isLast = index === section.lessons.length - 1;
  return {
    start: isFirst ? null : { allowed: sections.length < DRAFT_LIMITS.sections },
    previous: isFirst && at > 0
      ? { allowed: sections[at - 1].lessons.length < DRAFT_LIMITS.sectionLessons }
      : null,
    next: isLast && at < sections.length - 1
      ? { allowed: sections[at + 1].lessons.length < DRAFT_LIMITS.sectionLessons }
      : null,
  };
};

/** The section's lessons from ``lessonId`` on become a new section (id ``newId``, no title yet) under it. */
export const startSectionAt = (sections: DraftSection[], lessonId: string, newId: string): DraftSection[] => {
  const place = find(sections, lessonId);
  if (!place || place.index === 0) { return sections; }
  const { at, index } = place;
  const section = sections[at];
  return [
    ...sections.slice(0, at),
    { ...section, lessons: section.lessons.slice(0, index) },
    { id: newId, title: '', lessons: section.lessons.slice(index) },
    ...sections.slice(at + 1),
  ];
};

/** The first lesson of a section joins the end of the section above. */
export const moveToPrevious = (sections: DraftSection[], lessonId: string): DraftSection[] => {
  const place = find(sections, lessonId);
  if (!place || place.index !== 0 || place.at === 0) { return sections; }
  const { at } = place;
  const [lesson, ...rest] = sections[at].lessons;
  return withoutEmpty(sections.map((section, i) => {
    if (i === at - 1) { return { ...section, lessons: [...section.lessons, lesson] }; }
    if (i === at) { return { ...section, lessons: rest }; }
    return section;
  }));
};

/** The last lesson of a section joins the start of the section below. */
export const moveToNext = (sections: DraftSection[], lessonId: string): DraftSection[] => {
  const place = find(sections, lessonId);
  if (!place || place.at === sections.length - 1) { return sections; }
  const { at, index } = place;
  if (index !== sections[at].lessons.length - 1) { return sections; }
  const lesson = sections[at].lessons[index];
  return withoutEmpty(sections.map((section, i) => {
    if (i === at) { return { ...section, lessons: section.lessons.slice(0, index) }; }
    if (i === at + 1) { return { ...section, lessons: [lesson, ...section.lessons] }; }
    return section;
  }));
};

/** Whether a section can be merged into the one above: not the first, and within a section's limit. */
export const canMergeUp = (sections: DraftSection[], sectionId: string): { allowed: boolean } | null => {
  const at = sections.findIndex((section) => section.id === sectionId);
  if (at <= 0) { return null; }
  return { allowed: sections[at - 1].lessons.length + sections[at].lessons.length <= DRAFT_LIMITS.sectionLessons };
};

/** A section's lessons join the end of the section above; its title goes. */
export const mergeUp = (sections: DraftSection[], sectionId: string): DraftSection[] => {
  const at = sections.findIndex((section) => section.id === sectionId);
  if (at <= 0) { return sections; }
  return sections.flatMap((section, i) => {
    if (i === at - 1) { return [{ ...section, lessons: [...section.lessons, ...sections[at].lessons] }]; }
    if (i === at) { return []; }
    return [section];
  });
};

/** An id for a new section, unlike every section's and lesson's (Studio takes up to 32 characters). */
export const newSectionId = (sections: DraftSection[]): string => {
  const taken = new Set(sections.flatMap((section) => [section.id, ...section.lessons.map((lesson) => lesson.id)]));
  let n = sections.length + 1;
  while (taken.has(`section-${n}`)) { n += 1; }
  return `section-${n}`;
};

/**
 * Combining the subsection ``lessonId`` with the next one in its section (written again as one by SherabAI): the
 * next one's id, or null when it is the last of its section. Both must be kept (``allowed``).
 */
export const combineChoice = (sections: DraftSection[], lessonId: string) => {
  const section = sections.find((item) => item.lessons.some((lesson) => lesson.id === lessonId));
  if (!section) { return null; }
  const at = section.lessons.findIndex((lesson) => lesson.id === lessonId);
  const next = section.lessons[at + 1];
  if (!next) { return null; }
  return { nextId: next.id, allowed: section.lessons[at].include && next.include };
};

/**
 * ``lessons`` (written again by SherabAI) in place of the subsections ``ids``: one combined in place of two side by
 * side in a section, or two in place of one split. Null when those are no longer there as they were.
 */
export const putRewritten = (
  sections: DraftSection[],
  ids: string[],
  lessons: DraftLesson[],
): DraftSection[] | null => {
  if (ids.length === 2) {
    const choice = combineChoice(sections, ids[0]);
    if (!choice || choice.nextId !== ids[1]) { return null; }
  }
  const section = sections.find((item) => item.lessons.some((lesson) => lesson.id === ids[0]));
  if (!section) { return null; }
  return sections.map((item) => {
    if (item !== section) { return item; }
    const next = [...item.lessons];
    next.splice(next.findIndex((lesson) => lesson.id === ids[0]), ids.length, ...lessons);
    return { ...item, lessons: next };
  });
};
