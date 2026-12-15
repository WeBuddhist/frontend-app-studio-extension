import { IntlProvider } from '@edx/frontend-platform/i18n';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { CourseDraft, DraftLesson, Job } from '../data/api';
import CourseReadyScreen from './CourseReadyScreen';
import messages from './messages';

const COURSE_ID = 'course-v1:Sherab+tspc12+2026';

const lesson = (id: string, title: string, minutes: number, include = true) => ({
  id, title, include, minutes, summary: '', keyPoints: [], mcq: [], reflection: [],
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

it('says what was added to the course, and that nothing is published', () => {
  renderScreen();

  expect(screen.getByRole('heading', { name: messages.title.defaultMessage })).not.toBeNull();
  expect(screen.getByText(messages.intro.defaultMessage as string)).not.toBeNull();
  expect(document.querySelector('.recording-ready__stats')?.textContent).toBe('Sections1Subsections2Audio21 min');
});

it('lists the sections and lessons as drafts in the outline', () => {
  renderScreen();

  expect(screen.getByText('Section 1: ལེའུ་དང་པོ།')).not.toBeNull();
  expect(screen.queryByText(/ལེའུ་གཉིས་པ།/)).toBeNull();
  const row = screen.getByText('སེམས་བསྐྱེད།').closest('li') as HTMLElement;
  expect(within(row).getByText('11 min of audio')).not.toBeNull();
  expect(screen.getAllByText(messages.draft.defaultMessage as string)).toHaveLength(2);
});

it('opens the course outline', () => {
  renderScreen();
  const link = screen.getByRole('link', { name: messages.openOutline.defaultMessage });
  expect(link.getAttribute('href')).toMatch(new RegExp(`/course/${COURSE_ID.replace(/\+/g, '\\+')}$`));
});

it('numbers the sections after the ones the course already had', () => {
  renderScreen({ courseContext: { courseName: 'Demo', sections: [{ title: 'ཀ', lessons: [] }, { title: 'ཁ', lessons: [] }] } });
  expect(screen.getByText('Section 3: ལེའུ་དང་པོ།')).not.toBeNull();
});

it('numbers the sections as they are in the outline today', () => {
  // Written as section 3, but two sections before it have been deleted since.
  renderScreen({
    courseContext: { courseName: 'Demo', sections: [{ title: 'ཀ', lessons: [] }, { title: 'ཁ', lessons: [] }] },
    sectionNumbers: [1],
  });
  expect(screen.getByText('Section 1: ལེའུ་དང་པོ།')).not.toBeNull();
});

it('leaves out the sections deleted from the course since, and says so', () => {
  const twoSections = {
    ...draft,
    sections: [draft.sections[0], { ...draft.sections[1], lessons: [lesson('s2-l1', 'བསྔོ་བ།', 4.6)] }],
  };
  renderScreen({ courseDraft: twoSections, sectionNumbers: [null, 4] });

  expect(screen.queryByText(/ལེའུ་དང་པོ།/)).toBeNull();
  expect(screen.getByText('Section 4: ལེའུ་གཉིས་པ།')).not.toBeNull();
  expect(document.querySelector('.recording-ready__stats')?.textContent).toBe('Sections1Subsections1Audio5 min');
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

  expect(screen.getByText('Section 1: སྤྱོད་འཇུག')).not.toBeNull();
  expect(screen.queryByText(/ལེའུ་དང་པོ།/)).toBeNull();
  expect(document.querySelector('.recording-ready__stats')?.textContent).toBe('Sections1Subsections3Audio25 min');
});

it('offers to add another recording', async () => {
  renderScreen();
  await userEvent.click(screen.getByRole('button', { name: messages.addAnother.defaultMessage }));
  expect(onAddAnother).toHaveBeenCalled();
});
