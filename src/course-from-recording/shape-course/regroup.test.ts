import type { DraftLesson, DraftSection } from '../data/api';
import {
  canMergeUp, combineChoice, mergeUp, moveToNext, moveToPrevious, newSectionId, putRewritten, regroupChoices,
  startSectionAt,
} from './regroup';

const lesson = (id: string) => ({ id, include: true } as DraftLesson);
const section = (id: string, ...lessons: string[]): DraftSection => ({ id, title: id, lessons: lessons.map(lesson) });
const shape = (sections: DraftSection[]) => sections.map((s) => `${s.id}:${s.lessons.map((l) => l.id).join(',')}`);

const SECTIONS = [section('A', 'a1', 'a2', 'a3'), section('B', 'b1')];

it('offers only what keeps the order of the teaching', () => {
  expect(regroupChoices(SECTIONS, 'a1')).toEqual({ start: null, previous: null, next: null });
  expect(regroupChoices(SECTIONS, 'a2')).toEqual({ start: { allowed: true }, previous: null, next: null });
  expect(regroupChoices(SECTIONS, 'a3')).toEqual({ start: { allowed: true }, previous: null, next: { allowed: true } });
  expect(regroupChoices(SECTIONS, 'b1')).toEqual({ start: null, previous: { allowed: true }, next: null });
  expect(canMergeUp(SECTIONS, 'A')).toBeNull();
  expect(canMergeUp(SECTIONS, 'B')).toEqual({ allowed: true });
});

it('starts a new section at a lesson', () => {
  expect(shape(startSectionAt(SECTIONS, 'a2', 'N'))).toEqual(['A:a1', 'N:a2,a3', 'B:b1']);
  expect(startSectionAt(SECTIONS, 'a2', 'N')[1].title).toBe('');
  expect(startSectionAt(SECTIONS, 'a1', 'N')).toBe(SECTIONS); // already first: nothing to split
});

it('moves a lesson across the line between two sections, dropping a section left empty', () => {
  expect(shape(moveToNext(SECTIONS, 'a3'))).toEqual(['A:a1,a2', 'B:a3,b1']);
  expect(shape(moveToPrevious(SECTIONS, 'b1'))).toEqual(['A:a1,a2,a3,b1']);
  expect(moveToNext(SECTIONS, 'a2')).toBe(SECTIONS); // not the last of its section
});

it('merges a section into the one above', () => {
  expect(shape(mergeUp(SECTIONS, 'B'))).toEqual(['A:a1,a2,a3,b1']);
  expect(mergeUp(SECTIONS, 'A')).toBe(SECTIONS);
});

it('keeps to Studio’s limits', () => {
  const full = [section('A', ...Array.from({ length: 50 }, (_, n) => `a${n}`)), section('B', 'b1')];
  expect(regroupChoices(full, 'b1').previous).toEqual({ allowed: false });
  expect(canMergeUp(full, 'B')).toEqual({ allowed: false });
  const many = Array.from({ length: 30 }, (_, n) => section(`S${n}`, `l${n}a`, `l${n}b`));
  expect(regroupChoices(many, 'l0b').start).toEqual({ allowed: false });
});

it('gives a new section an id no section or lesson has', () => {
  expect(newSectionId([section('section-3', 'section-4'), section('B', 'b1')])).toBe('section-5');
});

it('combines a subsection only with the next one in its section, both kept', () => {
  expect(combineChoice(SECTIONS, 'a1')).toEqual({ nextId: 'a2', allowed: true });
  expect(combineChoice(SECTIONS, 'a3')).toBeNull(); // the last of its section
  expect(combineChoice(SECTIONS, 'b1')).toBeNull();
  expect(combineChoice(SECTIONS, 'zz')).toBeNull();
  const off = [{ ...SECTIONS[0], lessons: [lesson('a1'), { ...lesson('a2'), include: false }] }];
  expect(combineChoice(off, 'a1')).toEqual({ nextId: 'a2', allowed: false });
});

it('puts subsections written again in place of the ones they replace, if those are still there', () => {
  expect(shape(putRewritten(SECTIONS, ['a2', 'a3'], [lesson('c')]) as DraftSection[])).toEqual(['A:a1,c', 'B:b1']);
  expect(putRewritten(moveToNext(SECTIONS, 'a3'), ['a2', 'a3'], [lesson('c')])).toBeNull(); // in two sections now
  expect(shape(putRewritten(SECTIONS, ['a2'], [lesson('p'), lesson('q')]) as DraftSection[]))
    .toEqual(['A:a1,p,q,a3', 'B:b1']);
  expect(putRewritten(SECTIONS, ['zz'], [lesson('p')])).toBeNull();
});
