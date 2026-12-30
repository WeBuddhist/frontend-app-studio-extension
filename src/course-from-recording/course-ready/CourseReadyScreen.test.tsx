import { IntlProvider } from '@edx/frontend-platform/i18n';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { CourseDraft, DraftLesson, Job } from '../data/api';
import CourseReadyScreen from './CourseReadyScreen';
import messages from './messages';

const COURSE_ID = 'course-v1:Sherab+tspc12+2026';

const lesson = (id: string, title: string, minutes: number, include = true) => ({
  id, title, include, minutes, start: 0, end: minutes * 60, summary: '', keyPoints: [], mcq: [], reflection: [],
} as unknown as DraftLesson);

const draft: CourseDraft = {
  version: 1,
  courseTitle: 'སྤྱོད་འཇུག',
  sections: [
    { id: 's1', title: 'ལེའུ་དང་པོ།', lessons: [lesson('s1-l1', 'སྐྱབས་འགྲོ།', 9.4), lesson('s1-l2', 'སེམས་བསྐྱེད།', 11.2)] },
    // Every lesson of this section was switched off: it isn't in the course.
    { id: 's2', title: 'ལེའུ་གཉིས་པ།', lessons: [lesson('s2-l1', 'བསྔོ་བ།', 4.6, false)] },
  ],
};

const onAddAnother = jest.fn();

const renderScreen = (job: Partial<Job> = {}) => render(
  <IntlProvider locale="en">
    <CourseReadyScreen
      job={{ id: 'job-1', courseDraft: draft, ...job } as unknown as Job}
      courseId={COURSE_ID}
      onAddAnother={onAddAnother}
    />
  </IntlProvider>,
);

/** The sections listed, as they read: their number and title. */
const sectionTitles = () => [...document.querySelectorAll('.recording-ready__section-title')].map((one) => one.textContent);
const outlineLink = () => new URL(
  (screen.getByRole('link', { name: messages.openOutline.defaultMessage }) as HTMLAnchorElement).href,
);

it('says what was added to the course, and that learners can’t see it yet', () => {
  renderScreen();

  expect(screen.getByRole('heading', { name: messages.title.defaultMessage })).not.toBeNull();
  expect(screen.getByText(messages.intro.defaultMessage as string)).not.toBeNull();
  expect(screen.getByText('1 section, 2 subsections, 21 min of audio')).not.toBeNull();
});

it('lists the sections and lessons, with their length', () => {
  renderScreen();

  expect(sectionTitles()).toEqual(['Section 1: ལེའུ་དང་པོ།']); // not the one with every lesson switched off
  const row = screen.getByText('སེམས་བསྐྱེད།').closest('li') as HTMLElement;
  expect(within(row).getByText('11 min')).not.toBeNull();
});

it('gives less than a minute in seconds, not as a minute or none', () => {
  const short = { ...lesson('s1-l1', 'སྐྱབས་འགྲོ།', 0.2), start: 50.25, end: 60 };
  renderScreen({ courseDraft: { ...draft, sections: [{ ...draft.sections[0], lessons: [short] }] } });

  expect(within(screen.getByText('སྐྱབས་འགྲོ།').closest('li') as HTMLElement).getByText('10 s')).not.toBeNull();
  expect(screen.getByText('1 section, 1 subsection, 10 s of audio')).not.toBeNull();
});

it('opens the course outline', () => {
  renderScreen();
  expect(decodeURIComponent(outlineLink().pathname)).toMatch(new RegExp(`/course/${COURSE_ID.replace(/\+/g, '\\+')}$`));
  expect(outlineLink().search).toBe('');
});

it('opens the outline at the first section added that is still in the course', () => {
  const block = (id: string) => `block-v1:Sherab+tspc12+2026+type@chapter+block@${id}`;
  const twoSections = {
    ...draft,
    sections: [draft.sections[0], { ...draft.sections[1], lessons: [lesson('s2-l1', 'བསྔོ་བ།', 4.6)] }],
  };
  const courseSections = [block('one'), block('two')];
  const { unmount } = renderScreen({ courseDraft: twoSections, courseSections, sectionNumbers: [3, 4] });
  expect(outlineLink().searchParams.get('show')).toBe(block('one'));
  unmount();

  renderScreen({ courseDraft: twoSections, courseSections, sectionNumbers: [null, 3] });
  expect(outlineLink().searchParams.get('show')).toBe(block('two'));
});

it('numbers the sections after the ones the course already had', () => {
  renderScreen({ courseContext: { courseName: 'Demo', sections: [{ title: 'ཀ', lessons: [] }, { title: 'ཁ', lessons: [] }] } });
  expect(sectionTitles()).toEqual(['Section 3: ལེའུ་དང་པོ།']);
});

it('numbers the sections as they are in the outline today', () => {
  // Written as section 3, but two sections before it have been deleted since.
  renderScreen({
    courseContext: { courseName: 'Demo', sections: [{ title: 'ཀ', lessons: [] }, { title: 'ཁ', lessons: [] }] },
    sectionNumbers: [1],
  });
  expect(sectionTitles()).toEqual(['Section 1: ལེའུ་དང་པོ།']);
});

it('leaves out the sections deleted from the course since, and says so', () => {
  const twoSections = {
    ...draft,
    sections: [draft.sections[0], { ...draft.sections[1], lessons: [lesson('s2-l1', 'བསྔོ་བ།', 4.6)] }],
  };
  renderScreen({ courseDraft: twoSections, sectionNumbers: [null, 4] });

  expect(sectionTitles()).toEqual(['Section 4: ལེའུ་གཉིས་པ།']);
  expect(screen.getByText('1 section, 1 subsection, 5 min of audio')).not.toBeNull();
  expect(screen.getByText('1 section from this recording has been deleted from the course since.')).not.toBeNull();
});

it('shows one section when the author made the recording one section', () => {
  renderScreen({
    courseDraft: {
      ...draft,
      singleSection: true,
      sections: [draft.sections[0], { ...draft.sections[1], lessons: [lesson('s2-l1', 'བསྔོ་བ།', 4.6)] }],
    },
  });

  expect(sectionTitles()).toEqual(['Section 1: སྤྱོད་འཇུག']);
  expect(screen.getByText('1 section, 3 subsections, 25 min of audio')).not.toBeNull();
});

it('offers to add another recording', async () => {
  renderScreen();
  await userEvent.click(screen.getByRole('button', { name: messages.addAnother.defaultMessage }));
  expect(onAddAnother).toHaveBeenCalled();
});
