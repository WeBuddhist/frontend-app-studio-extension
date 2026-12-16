import { IntlProvider } from '@edx/frontend-platform/i18n';
import {
  act, fireEvent, render, screen, waitFor, within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import * as api from '../data/api';
import ShapeCourseScreen from './ShapeCourseScreen';
import type { SaveHandoff } from './ShapeCourseScreen';
import messages from './messages';

jest.mock('../data/api', () => ({
  ...jest.requireActual('../data/api'),
  saveCourseDraft: jest.fn(),
  buildCourse: jest.fn(),
  combineLessons: jest.fn(),
  splitLesson: jest.fn(),
  moveLine: jest.fn(),
  markRewriteSeen: jest.fn(),
}));

const mockedApi = api as jest.Mocked<typeof api>;

const text = (message: { defaultMessage?: string }) => message.defaultMessage as string;

const lesson = (id: string, title: string, minutes: number, include = true): api.DraftLesson => ({
  id,
  title,
  include,
  firstLine: 0,
  lastLine: 1,
  start: 0,
  end: minutes * 60,
  minutes,
  summary: `${title}་གྱི་བསྡུས་དོན།`,
  keyPoints: ['གནད་དང་པོ།', 'གནད་གཉིས་པ།'],
  mcq: [{
    question: 'སྐྱབས་གནས་གང་ཡིན།', options: ['སངས་རྒྱས།', 'དཀོན་མཆོག་གསུམ།', 'བླ་མ།'], answer: 1, explanation: 'རྒྱུ་མཚན།',
  }],
  reflection: ['བསམ་ཞིབ།'],
});

const draft = (): api.CourseDraft => ({
  version: 1,
  courseTitle: 'སྤྱོད་འཇུག',
  sections: [
    { id: 's1', title: 'ལེའུ་དང་པོ།', lessons: [lesson('s1-l1', 'སྐྱབས་འགྲོ།', 9.4), lesson('s1-l2', 'སེམས་བསྐྱེད།', 11.2)] },
    { id: 's2', title: 'ལེའུ་གཉིས་པ།', lessons: [lesson('s2-l1', 'བསྔོ་བ།', 4.6)] },
  ],
});

const job = { id: 'job-1', status: 'course_draft_ready', courseDraft: draft() } as unknown as api.Job;

const onDraftChange = jest.fn();
const onLinksExpired = jest.fn();
const onRewriteAsked = jest.fn();
const onRewriteApplied = jest.fn();

type Extra = { handoff?: Promise<SaveHandoff> | null };

const screenFor = (value: api.Job, onBuilt: jest.Mock, client: QueryClient, extra: Extra = {}) => (
  <IntlProvider locale="en">
    <QueryClientProvider client={client}>
      <ShapeCourseScreen
        job={value}
        onLinksExpired={onLinksExpired}
        onBuilt={onBuilt}
        onRewriteAsked={onRewriteAsked}
        onDraftChange={onDraftChange}
        onRewriteApplied={onRewriteApplied}
        handoff={extra.handoff}
      />
    </QueryClientProvider>
  </IntlProvider>
);

const renderScreen = (changes: Partial<api.Job> = {}, extra: Extra = {}) => {
  const onBuilt = jest.fn();
  const client = new QueryClient();
  const { unmount, rerender } = render(screenFor({ ...job, ...changes }, onBuilt, client, extra));
  return Object.assign(onBuilt, {
    unmount,
    // The page hands the screen a newer copy of the job, e.g. with fresh links.
    update: (more: Partial<api.Job>) => rerender(screenFor({ ...job, ...changes, ...more }, onBuilt, client, extra)),
  });
};

const lessonRow = (title: string) => screen.getByDisplayValue(title).closest('li') as HTMLElement;
const lastSaved = () => mockedApi.saveCourseDraft.mock.calls[mockedApi.saveCourseDraft.mock.calls.length - 1][1];

beforeEach(() => {
  jest.resetAllMocks();
  mockedApi.markRewriteSeen.mockResolvedValue(undefined);
  mockedApi.saveCourseDraft.mockImplementation(async (_id, saved, revision = 0) => (
    { courseDraft: saved, draftRevision: revision + 1 }
  ));
});

it('shows the sections and subsections, with their length; the content only once one is opened', () => {
  renderScreen();

  expect(screen.getByRole('heading', { name: text(messages.title) })).not.toBeNull();
  expect(screen.getByDisplayValue('ལེའུ་དང་པོ།')).not.toBeNull();
  expect(screen.getByText('Section 2')).not.toBeNull();
  expect(within(lessonRow('སེམས་བསྐྱེད།')).getByText('11 min')).not.toBeNull();
  // A closed subsection is one line: its main content shows once it is opened for review.
  expect(screen.queryByDisplayValue('སྐྱབས་འགྲོ།་གྱི་བསྡུས་དོན།')).toBeNull();
  expect(screen.queryByText('སྐྱབས་འགྲོ།་གྱི་བསྡུས་དོན།')).toBeNull();
  expect(screen.getByText('3 subsections · 25 min of audio')).not.toBeNull();
});

it('saves a renamed lesson a moment after typing', async () => {
  const user = userEvent.setup();
  renderScreen();

  const title = screen.getByRole('textbox', { name: 'Title of subsection 2' });
  await user.clear(title);
  await user.type(title, 'བྱང་ཆུབ་སེམས།');

  await waitFor(() => expect(mockedApi.saveCourseDraft).toHaveBeenCalled(), { timeout: 2000 });
  expect(mockedApi.saveCourseDraft).toHaveBeenCalledTimes(1); // once, after the typing stopped
  expect(lastSaved().sections[0].lessons[1].title).toBe('བྱང་ཆུབ་སེམས།');
  expect(await screen.findByText(text(messages.saved))).not.toBeNull();
});

it('switching a lesson off leaves it out of the count', async () => {
  const user = userEvent.setup();
  renderScreen();

  await user.click(within(lessonRow('བསྔོ་བ།')).getByRole('checkbox'));

  expect(screen.getByText('2 subsections · 21 min of audio')).not.toBeNull();
  await waitFor(() => expect(mockedApi.saveCourseDraft).toHaveBeenCalled(), { timeout: 2000 });
  expect(lastSaved().sections[1].lessons[0].include).toBe(false);
});

it('edits a lesson’s questions, key points and reflection questions', async () => {
  const user = userEvent.setup();
  renderScreen();

  await user.click(screen.getByRole('button', { name: 'Review the subsection “སྐྱབས་འགྲོ།”' }));
  const row = lessonRow('སྐྱབས་འགྲོ།');
  await user.click(within(row).getByRole('radio', { name: 'Option 3 is the right answer' }));
  await user.click(within(row).getByRole('button', { name: 'Remove Key point 1' }));
  await user.click(within(row).getByRole('button', { name: text(messages.addReflection) }));
  await user.type(within(row).getByRole('textbox', { name: 'Reflection question 2' }), 'བསམ་ཞིབ་གསར་པ།');
  await user.click(within(row).getByRole('button', { name: text(messages.addKeyPoint) })); // left empty

  await waitFor(() => expect(lastSaved()?.sections[0].lessons[0].reflection).toHaveLength(2), { timeout: 2000 });
  const saved = lastSaved().sections[0].lessons[0];
  expect(saved.mcq[0].answer).toBe(2);
  expect(saved.keyPoints).toEqual(['གནད་གཉིས་པ།']); // the empty key point isn't sent
  expect(saved.reflection).toEqual(['བསམ་ཞིབ།', 'བསམ་ཞིབ་གསར་པ།']);
});

it('doesn’t save a lesson without a title, and says why', async () => {
  const user = userEvent.setup();
  renderScreen();

  await user.clear(screen.getByRole('textbox', { name: 'Title of subsection 1' }));

  expect(screen.getByRole('status').textContent).toBe(text(messages.problemLessonTitle));
  await new Promise((resolve) => { setTimeout(resolve, 1000); });
  expect(mockedApi.saveCourseDraft).not.toHaveBeenCalled();

  await user.click(screen.getByLabelText(text(messages.approved)));
  await user.click(screen.getByRole('button', { name: text(messages.create) }));
  expect(screen.getByRole('alert').textContent).toBe(text(messages.problemLessonTitle));
  expect(mockedApi.buildCourse).not.toHaveBeenCalled();
});

it('making the course needs the teacher’s review and a lesson', async () => {
  const user = userEvent.setup();
  renderScreen();

  await user.click(screen.getByRole('button', { name: text(messages.create) }));
  expect(screen.getByRole('alert').textContent).toBe(text(messages.approveFirst));

  for (const title of ['སྐྱབས་འགྲོ།', 'སེམས་བསྐྱེད།', 'བསྔོ་བ།']) {
    // eslint-disable-next-line no-await-in-loop
    await user.click(within(lessonRow(title)).getByRole('checkbox'));
  }
  await user.click(screen.getByLabelText(text(messages.approved)));
  await user.click(screen.getByRole('button', { name: text(messages.create) }));
  expect(screen.getByRole('alert').textContent).toBe(text(messages.keepOne));
  expect(mockedApi.buildCourse).not.toHaveBeenCalled();
});

it('saves the last changes, then makes the course', async () => {
  const user = userEvent.setup();
  const order: string[] = [];
  mockedApi.saveCourseDraft.mockImplementation(async (_id, saved) => {
    order.push('save');
    return { courseDraft: saved, draftRevision: 1 };
  });
  mockedApi.buildCourse.mockImplementation(async () => {
    order.push('build');
    return { ...job, status: 'queued', courseApproved: true } as api.Job;
  });
  const onBuilt = renderScreen();

  await user.type(screen.getByRole('textbox', { name: 'Title of subsection 3' }), '།');
  await user.click(screen.getByLabelText(text(messages.approved)));
  await user.click(screen.getByRole('button', { name: text(messages.create) }));

  await waitFor(() => expect(onBuilt).toHaveBeenCalledWith(expect.objectContaining({ courseApproved: true })));
  expect(order).toEqual(['save', 'build']);
  expect(lastSaved().sections[1].lessons[0].title).toBe('བསྔོ་བ།།');
});

it('says when the course could not be started, and lets the author try again', async () => {
  const user = userEvent.setup();
  mockedApi.buildCourse.mockRejectedValue({ response: { data: { error: 'This course has already been created.' } } });
  renderScreen();

  await user.click(screen.getByLabelText(text(messages.approved)));
  await user.click(screen.getByRole('button', { name: text(messages.create) }));

  expect(await screen.findByText('This course has already been created.')).not.toBeNull();
  expect(screen.getByRole('button', { name: text(messages.create) })).toHaveProperty('disabled', false);
});

it('hands the page the latest draft when the screen closes', async () => {
  const user = userEvent.setup();
  const { unmount } = renderScreen();

  await user.type(screen.getByRole('textbox', { name: 'Title of subsection 3' }), '།');
  unmount();

  expect(onDraftChange.mock.calls[0][0].sections[1].lessons[0].title).toBe('བསྔོ་བ།།');
  expect(lastSaved().sections[1].lessons[0].title).toBe('བསྔོ་བ།།'); // and sends it
  // Once sent, where it ended, for the screen opened next to go on from.
  await expect(onDraftChange.mock.calls[0][2]).resolves.toEqual({ revision: 1, unsaved: false });
});

describe('opened again while the last screen was still saving', () => {
  it('waits for that save, then goes on from the revision it reached', async () => {
    const user = userEvent.setup();
    let finish: (ended: SaveHandoff) => void = () => {};
    renderScreen({ draftRevision: 4 }, { handoff: new Promise((resolve) => { finish = resolve; }) });

    await user.type(screen.getByRole('textbox', { name: 'Title of subsection 3' }), 'ཀ');
    await new Promise((resolve) => { setTimeout(resolve, 1200); });
    expect(mockedApi.saveCourseDraft).not.toHaveBeenCalled();

    finish({ revision: 6, unsaved: false });
    await waitFor(() => expect(mockedApi.saveCourseDraft).toHaveBeenCalledTimes(1));
    expect(mockedApi.saveCourseDraft.mock.calls[0][2]).toBe(6);
  });

  it('saves what that screen couldn’t', async () => {
    renderScreen({ draftRevision: 4 }, { handoff: Promise.resolve({ revision: 6, unsaved: true }) });
    await waitFor(() => expect(mockedApi.saveCourseDraft).toHaveBeenCalledTimes(1));
    expect(mockedApi.saveCourseDraft.mock.calls[0][2]).toBe(6);
  });
});

describe('a save that fails', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const typeAndWait = async (milliseconds: number) => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await user.type(screen.getByRole('textbox', { name: 'Title of subsection 3' }), '།');
    await act(async () => { jest.advanceTimersByTime(milliseconds); });
  };

  it('is tried again by itself when Studio couldn’t be reached', async () => {
    mockedApi.saveCourseDraft.mockRejectedValueOnce(new Error('Network Error'));
    renderScreen();

    await typeAndWait(1000);
    expect(screen.getByRole('status').textContent).toBe(text(messages.saveError));

    await act(async () => { jest.advanceTimersByTime(5000); });
    expect(mockedApi.saveCourseDraft).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('status').textContent).toBe(text(messages.saved));
  });

  it('shows Studio’s reason when it refused, wherever in the draft it is, and waits for a change', async () => {
    mockedApi.saveCourseDraft.mockRejectedValue({
      response: { status: 400, data: { sections: [{}, { lessons: [{ summary: ['Too long.'] }] }] } },
    });
    renderScreen();

    await typeAndWait(1000);
    expect(screen.getByRole('status').textContent).toBe('Too long.');

    await act(async () => { jest.advanceTimersByTime(10000); });
    expect(mockedApi.saveCourseDraft).toHaveBeenCalledTimes(1);
  });
});

it('stops at what Studio takes: text lengths, and ten key points', async () => {
  const user = userEvent.setup();
  renderScreen();

  expect(screen.getByRole('textbox', { name: 'Title of subsection 1' }).getAttribute('maxlength')).toBe('255');
  await user.click(screen.getByRole('button', { name: 'Review the subsection “སྐྱབས་འགྲོ།”' }));
  const row = lessonRow('སྐྱབས་འགྲོ།');
  for (let added = 0; added < 8; added += 1) {
    // eslint-disable-next-line no-await-in-loop
    await user.click(within(row).getByRole('button', { name: text(messages.addKeyPoint) }));
  }
  expect(within(row).getAllByRole('textbox', { name: /^Key point/ })).toHaveLength(10);
  expect(within(row).queryByRole('button', { name: text(messages.addKeyPoint) })).toBeNull();
});

it('locks the draft while the course is being created', async () => {
  const user = userEvent.setup();
  mockedApi.buildCourse.mockReturnValue(new Promise(() => {}));
  renderScreen();

  await user.click(screen.getByLabelText(text(messages.approved)));
  await user.click(screen.getByRole('button', { name: text(messages.create) }));

  await waitFor(() => expect(mockedApi.buildCourse).toHaveBeenCalled());
  // Disabled by the fieldset around the draft.
  expect(screen.getByRole('textbox', { name: 'Title of subsection 1' }).matches(':disabled')).toBe(true);
  expect(screen.getByLabelText(text(messages.approved))).toHaveProperty('disabled', true);
});

describe('a course that already has sections', () => {
  const courseContext = { courseName: 'Demo', sections: [{ title: 'ཀ', lessons: [] }, { title: 'ཁ', lessons: [] }] };

  it('numbers the new sections after them, and says so', () => {
    renderScreen({ courseContext });

    expect(screen.getByText('Section 3')).not.toBeNull();
    expect(screen.getByText('Section 4')).not.toBeNull();
    expect(screen.getByText(/It’s added after the 2 sections already in this course\.$/)).not.toBeNull();
  });

  it('gives no number to a section with no lesson kept', async () => {
    const user = userEvent.setup();
    renderScreen({ courseContext });

    await user.click(within(lessonRow('བསྔོ་བ།')).getByRole('checkbox'));

    expect(screen.getByText('Section 3')).not.toBeNull();
    expect(screen.queryByText('Section 4')).toBeNull();
    expect(screen.getByText(text(messages.sectionNotAdded))).not.toBeNull();
  });
});

describe('making the recording one section', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const oneSection = () => screen.getByRole('switch', { name: text(messages.oneSection) });

  it('says how many sections the recording is in, and merges them into one titled with the course title', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderScreen();
    expect(screen.getByText('This recording is in 2 sections.')).not.toBeNull();

    await user.click(oneSection());

    expect(screen.getByDisplayValue('སྤྱོད་འཇུག')).not.toBeNull();
    expect(screen.queryByDisplayValue('ལེའུ་དང་པོ།')).toBeNull();
    expect(screen.queryByText('Section 2')).toBeNull();
    expect(screen.getByDisplayValue('བསྔོ་བ།')).not.toBeNull(); // every lesson, in order

    await act(async () => { jest.advanceTimersByTime(800); });
    // Saved as the author's choice: the suggested sections stay, to switch back to.
    expect(lastSaved().singleSection).toBe(true);
    expect(lastSaved().sections).toHaveLength(2);
  });

  it('renames the one section through the course title, and switches back', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderScreen();
    await user.click(oneSection());

    await user.type(screen.getByDisplayValue('སྤྱོད་འཇུག'), 'ཆེན་མོ།');
    await act(async () => { jest.advanceTimersByTime(800); });
    expect(lastSaved().courseTitle).toBe('སྤྱོད་འཇུགཆེན་མོ།');

    await user.click(oneSection());
    expect(screen.getByDisplayValue('ལེའུ་དང་པོ།')).not.toBeNull();
    expect(screen.getByText('Section 2')).not.toBeNull();
  });

  it('can’t be saved without a title', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderScreen();
    await user.click(oneSection());

    await user.clear(screen.getByDisplayValue('སྤྱོད་འཇུག'));
    await act(async () => { jest.advanceTimersByTime(800); });

    expect(screen.getByRole('status').textContent).toBe(text(messages.problemSectionTitle));
  });

  it('is only possible for at most fifty kept lessons', () => {
    const many = Array.from({ length: 51 }, (_, n) => lesson(`l${n}`, `སློབ་ཚན་${n}`, 1));
    renderScreen({
      courseDraft: {
        ...draft(),
        sections: [{ id: 's1', title: 'ཀ', lessons: many.slice(0, 25) }, { id: 's2', title: 'ཁ', lessons: many.slice(25) }],
      },
    });

    expect((oneSection() as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByText('One section can hold at most 50 subsections. Switch some off to make it one section.')).not.toBeNull();
  });

  it('isn’t offered when SherabAI made one section', () => {
    renderScreen({ courseDraft: { ...draft(), sections: [draft().sections[0]] } });
    expect(screen.queryByRole('switch', { name: text(messages.oneSection) })).toBeNull();
  });
});

describe('practice questions', () => {
  const openLesson = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('button', { name: 'Review the subsection “སྐྱབས་འགྲོ།”' }));
    return lessonRow('སྐྱབས་འགྲོ།');
  };

  it('adds a question, saved once it is filled in', async () => {
    const user = userEvent.setup();
    renderScreen();
    const row = await openLesson(user);

    await user.click(within(row).getByRole('button', { name: text(messages.addQuestion) }));
    // Empty, it can't be saved yet, and the screen says why.
    expect(screen.getByText(text(messages.problemQuestion))).not.toBeNull();

    await user.type(within(row).getByRole('textbox', { name: 'Question 2' }), 'དྲི་བ་གསར་པ།');
    for (const [number, option] of [[1, 'ཀ'], [2, 'ཁ'], [3, 'ག'], [4, 'ང']] as const) {
      // eslint-disable-next-line no-await-in-loop
      await user.type(within(row).getByRole('textbox', { name: `Question 2, option ${number}` }), option);
    }
    await user.click(within(row).getAllByRole('radio', { name: 'Option 3 is the right answer' })[1]);

    await waitFor(() => expect(lastSaved()?.sections[0].lessons[0].mcq).toHaveLength(2), { timeout: 2000 });
    expect(lastSaved().sections[0].lessons[0].mcq[1]).toEqual({
      question: 'དྲི་བ་གསར་པ།', options: ['ཀ', 'ཁ', 'ག', 'ང'], answer: 2, explanation: '',
    });
  });

  it('stops at ten questions', async () => {
    const user = userEvent.setup();
    const many = draft();
    many.sections[0].lessons[0].mcq = Array.from({ length: 10 }, (_, at) => ({
      question: `q${at}`, options: ['a', 'b'], answer: 0, explanation: '',
    }));
    renderScreen({ courseDraft: many });
    const row = await openLesson(user);
    expect(within(row).queryByRole('button', { name: text(messages.addQuestion) })).toBeNull();
  });

  it('removes and adds options, keeping the same right answer', async () => {
    const user = userEvent.setup();
    renderScreen();
    const row = await openLesson(user);

    // The right answer (option 2) can't be removed: it has no ×.
    expect(within(row).getByRole('button', { name: 'Remove option 3 of question 1' })).not.toBeNull();
    expect(within(row).queryByRole('button', { name: 'Remove option 2 of question 1' })).toBeNull();

    await user.click(within(row).getByRole('button', { name: 'Remove option 1 of question 1' }));
    // Two options left: none can be removed.
    expect(within(row).queryByRole('button', { name: /^Remove option/ })).toBeNull();

    await user.click(within(row).getByRole('button', { name: text(messages.addOption) }));
    await user.type(within(row).getByRole('textbox', { name: 'Question 1, option 3' }), 'ཆོས།');

    await waitFor(() => expect(lastSaved()?.sections[0].lessons[0].mcq[0].options).toHaveLength(3), { timeout: 2000 });
    const question = lastSaved().sections[0].lessons[0].mcq[0];
    expect(question.options).toEqual(['དཀོན་མཆོག་གསུམ།', 'བླ་མ།', 'ཆོས།']);
    expect(question.options[question.answer]).toBe('དཀོན་མཆོག་གསུམ།');
  });

  it('stops at six options', async () => {
    const user = userEvent.setup();
    const many = draft();
    many.sections[0].lessons[0].mcq[0].options = ['ཀ', 'ཁ', 'ག', 'ང', 'ཅ', 'ཆ'];
    renderScreen({ courseDraft: many });
    const row = await openLesson(user);
    expect(within(row).queryByRole('button', { name: text(messages.addOption) })).toBeNull();
  });
});

it('shows an open lesson as the pages it becomes, and says when a page will be left out', async () => {
  const user = userEvent.setup();
  renderScreen();
  await user.click(screen.getByRole('button', { name: 'Review the subsection “སྐྱབས་འགྲོ།”' }));
  const row = lessonRow('སྐྱབས་འགྲོ།');

  // In the course's order, each holding its own part of the lesson.
  expect(within(row).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
    'Unit 1 Listen', 'Unit 2 Key points', 'Unit 3 Check1 of 10', 'Unit 4 Reflect1 of 10',
  ]);
  const page = (name: string) => within(row).getByRole('region', { name: new RegExp(`^Unit \\d+ ${name}`) });
  expect(within(page('Listen')).getByRole('button', { name: text(messages.showTranscript) })).not.toBeNull();
  expect(within(page('Key points')).getByRole('textbox', { name: text(messages.mainContent) })).not.toBeNull();
  expect(within(page('Key points')).getByRole('textbox', { name: 'Key point 1' })).not.toBeNull();
  expect(within(page('Check')).getByRole('textbox', { name: 'Question 1' })).not.toBeNull();
  expect(within(page('Reflect')).getByRole('textbox', { name: 'Reflection question 1' })).not.toBeNull();
  expect(within(row).queryByText(text(messages.unitLeftOut))).toBeNull();

  // With no reflection questions, the Reflect page won't be written.
  await user.click(within(page('Reflect')).getByRole('button', { name: 'Remove Reflection question 1' }));
  expect(within(page('Reflect')).getByText(text(messages.unitLeftOut))).not.toBeNull();
});

describe('reordering by dragging', () => {
  // jsdom lays nothing out: each element is put 40px below the one before it, in a tall list.
  beforeEach(() => {
    jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rect(this: Element) {
      // The lesson and each list's group: tall enough to hold their rows.
      const tall = this.tagName === 'LI' || this.getAttribute('role') === 'group';
      const top = tall ? 0 : Array.from(this.parentElement?.children ?? []).indexOf(this) * 40;
      const height = tall ? 2000 : 40;
      return {
        x: 0, y: top, top, left: 0, bottom: top + height, right: 600, width: 600, height, toJSON: () => ({}),
      } as DOMRect;
    });
  });
  afterEach(() => {
    (Element.prototype.getBoundingClientRect as jest.Mock).mockRestore();
  });

  const openFirst = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('button', { name: 'Review the subsection “སྐྱབས་འགྲོ།”' }));
    return lessonRow('སྐྱབས་འགྲོ།');
  };

  it('moves a key point from the keyboard, saying where it went', async () => {
    const user = userEvent.setup();
    renderScreen();
    const row = await openFirst(user);
    expect(within(row).getByRole('button', { name: 'Drag question 1 to reorder' })).not.toBeNull();

    // The row that moves is the same element in its new place (not the first row given the second one's text), so
    // it isn't animated back to where it came from.
    const movedRow = within(row).getByRole('textbox', { name: 'Key point 1' }).closest('.recording-shape__item');
    within(row).getByRole('button', { name: 'Drag Key point 1 to reorder' }).focus();
    await user.keyboard('[Space]');
    // Picked up, and (straight after) over its own place.
    expect(await screen.findByText(/^(Picked up Key point 1, place|Key point 1 moved to place) 1 of 2\.$/)).not.toBeNull();
    await user.keyboard('[ArrowDown]');
    expect(await screen.findByText('Key point 1 moved to place 2 of 2.')).not.toBeNull();
    await user.keyboard('[Space]');
    expect(await screen.findByText('Key point 1 dropped in place 2 of 2.')).not.toBeNull();

    await waitFor(() => expect(mockedApi.saveCourseDraft).toHaveBeenCalled(), { timeout: 2000 });
    expect(lastSaved().sections[0].lessons[0].keyPoints).toEqual(['གནད་གཉིས་པ།', 'གནད་དང་པོ།']);
    const second = within(row).getByRole('textbox', { name: 'Key point 2' });
    expect(second.closest('.recording-shape__item')).toBe(movedRow);
    expect(second).toHaveProperty('value', 'གནད་དང་པོ།');
  });

  it('puts the row back when the move is cancelled', async () => {
    const user = userEvent.setup();
    renderScreen();
    const row = await openFirst(user);

    within(row).getByRole('button', { name: 'Drag Key point 1 to reorder' }).focus();
    await user.keyboard('[Space]');
    await user.keyboard('[ArrowDown]');
    await user.keyboard('[Escape]');
    expect(await screen.findByText('Moving cancelled. Key point 1 is back in place 1 of 2.')).not.toBeNull();

    await new Promise((resolve) => { setTimeout(resolve, 1000); });
    expect(mockedApi.saveCourseDraft).not.toHaveBeenCalled();
    expect(within(row).getByRole('textbox', { name: 'Key point 1' })).toHaveProperty('value', 'གནད་དང་པོ།');
  });
});

describe('resetting a lesson to SherabAI’s suggestion', () => {
  const SUGGESTION_URL = 'https://s3.example/suggestion.json';
  // The service's own copy, as it wrote it: snake_case.
  const suggestion = {
    version: 1,
    course_title: 'སྤྱོད་འཇུག',
    sections: draft().sections.map((section) => ({
      id: section.id,
      title: section.title,
      lessons: section.lessons.map((one) => ({
        id: one.id,
        title: one.title,
        include: true,
        first_line: one.firstLine,
        last_line: one.lastLine,
        start: one.start,
        end: one.end,
        minutes: one.minutes,
        summary: one.summary,
        key_points: one.keyPoints,
        mcq: one.mcq,
        reflection: one.reflection,
      })),
    })),
  };

  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => suggestion }) as jest.Mock;
  });

  it('asks first, then puts the lesson’s text back, keeping whether it is kept', async () => {
    const user = userEvent.setup();
    renderScreen({ downloads: { courseSuggestion: SUGGESTION_URL } });
    await user.click(screen.getByRole('button', { name: 'Review the subsection “སྐྱབས་འགྲོ།”' }));
    const row = lessonRow('སྐྱབས་འགྲོ།');

    // In the lesson's ⋯ menu; unchanged, there is nothing to reset.
    await user.click(await within(row).findByRole('button', { name: 'More for “སྐྱབས་འགྲོ།”' }));
    expect(within(row).getByRole('button', { name: text(messages.reset) })).toHaveProperty('disabled', true);
    expect(global.fetch).toHaveBeenCalledWith(SUGGESTION_URL);
    await user.keyboard('[Escape]');

    await user.type(within(row).getByRole('textbox', { name: 'Title of subsection 1' }), 'ཆེན་པོ།');
    await user.click(within(row).getByRole('button', { name: 'Remove Key point 1' }));
    await user.click(within(row).getByRole('checkbox'));
    await user.click(within(row).getByRole('button', { name: /^More for “སྐྱབས་འགྲོ།/ }));
    await user.click(within(row).getByRole('button', { name: text(messages.reset) }));
    expect(within(row).getByText(text(messages.resetConfirm))).not.toBeNull();
    await user.click(within(row).getByRole('button', { name: text(messages.resetYes) }));

    expect(within(row).getByDisplayValue('སྐྱབས་འགྲོ།')).not.toBeNull();
    await waitFor(() => expect(lastSaved()?.sections[0].lessons[0].keyPoints).toHaveLength(2), { timeout: 2000 });
    const saved = lastSaved().sections[0].lessons[0];
    expect(saved.title).toBe('སྐྱབས་འགྲོ།');
    expect(saved.include).toBe(false); // still switched off
  });

  it('cancelling keeps the changes', async () => {
    const user = userEvent.setup();
    renderScreen({ downloads: { courseSuggestion: SUGGESTION_URL } });
    await user.click(screen.getByRole('button', { name: 'Review the subsection “སྐྱབས་འགྲོ།”' }));
    const row = lessonRow('སྐྱབས་འགྲོ།');
    await within(row).findByRole('button', { name: /^More for “སྐྱབས་འགྲོ།/ });

    await user.type(within(row).getByRole('textbox', { name: 'Title of subsection 1' }), 'ཆེན་པོ།');
    await user.click(within(row).getByRole('button', { name: /^More for “སྐྱབས་འགྲོ།/ }));
    await user.click(within(row).getByRole('button', { name: text(messages.reset) }));
    await user.click(within(row).getByRole('button', { name: text(messages.resetCancel) }));

    expect(within(row).getByDisplayValue('སྐྱབས་འགྲོ།ཆེན་པོ།')).not.toBeNull();
  });

  it('isn’t offered without the suggestion', async () => {
    const user = userEvent.setup();
    renderScreen();
    await user.click(screen.getByRole('button', { name: 'Review the subsection “སྐྱབས་འགྲོ།”' }));
    await user.click(within(lessonRow('སྐྱབས་འགྲོ།')).getByRole('button', { name: /^More for/ }));
    expect(screen.queryByRole('button', { name: text(messages.reset) })).toBeNull();
  });
});

describe('regrouping the subsections into sections', () => {
  const sectionShape = (saved: api.CourseDraft) => saved.sections.map(
    (section) => `${section.title}:${section.lessons.map((one) => one.id).join(',')}`,
  );
  const openMenu = async (user: ReturnType<typeof userEvent.setup>, title: string) => {
    await user.click(within(lessonRow(title)).getByRole('button', { name: `More for “${title}”` }));
  };

  it('starts a new section at a subsection, its title box ready to type in', async () => {
    const user = userEvent.setup();
    renderScreen();

    await openMenu(user, 'སེམས་བསྐྱེད།');
    await user.click(screen.getByRole('button', { name: text(messages.startSection) }));

    expect(screen.getByText(text(messages.regroupedStart))).not.toBeNull();
    const title = document.activeElement as HTMLInputElement;
    expect(title.value).toBe('');
    // Saved once the new section has a title (Studio refuses one without).
    expect(screen.getByText(text(messages.problemSectionTitle))).not.toBeNull();
    // Also said at the empty box itself.
    expect(title.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(title.getAttribute('aria-describedby') ?? '')?.textContent)
      .toBe(text(messages.sectionTitleMissing));
    await user.type(title, 'ལེའུ་གསར་པ།');
    expect(screen.queryByText(text(messages.sectionTitleMissing))).toBeNull();
    await waitFor(() => expect(sectionShape(lastSaved())).toEqual([
      'ལེའུ་དང་པོ།:s1-l1', 'ལེའུ་གསར་པ།:s1-l2', 'ལེའུ་གཉིས་པ།:s2-l1',
    ]), { timeout: 2000 });
  });

  it('moves a subsection to the next or previous section, only across the line between them', async () => {
    const user = userEvent.setup();
    renderScreen();

    // The first subsection of the first section can't move anywhere.
    await openMenu(user, 'སྐྱབས་འགྲོ།');
    for (const move of [messages.startSection, messages.moveToPrevious, messages.moveToNext]) {
      expect(screen.queryByRole('button', { name: text(move) })).toBeNull();
    }
    await user.keyboard('[Escape]');
    await openMenu(user, 'སེམས་བསྐྱེད།');
    expect(screen.queryByRole('button', { name: text(messages.moveToPrevious) })).toBeNull();
    await user.click(screen.getByRole('button', { name: text(messages.moveToNext) }));
    await waitFor(() => expect(sectionShape(lastSaved())).toEqual([
      'ལེའུ་དང་པོ།:s1-l1', 'ལེའུ་གཉིས་པ།:s1-l2,s2-l1',
    ]), { timeout: 2000 });

    await openMenu(user, 'སེམས་བསྐྱེད།');
    await user.click(screen.getByRole('button', { name: text(messages.moveToPrevious) }));
    await waitFor(() => expect(sectionShape(lastSaved())).toEqual([
      'ལེའུ་དང་པོ།:s1-l1,s1-l2', 'ལེའུ་གཉིས་པ།:s2-l1',
    ]), { timeout: 2000 });
  });

  it('merges a section into the one above, and Undo puts it back', async () => {
    const user = userEvent.setup();
    renderScreen();

    expect(screen.queryByRole('button', { name: 'More for section 1' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'More for section 2' }));
    await user.click(screen.getByRole('button', { name: text(messages.mergeUp) }));
    expect(screen.queryByDisplayValue('ལེའུ་གཉིས་པ།')).toBeNull();
    expect(screen.getByText(text(messages.regroupedMerge))).not.toBeNull();

    await user.click(screen.getByRole('button', { name: text(messages.undo) }));
    expect(screen.getByDisplayValue('ལེའུ་གཉིས་པ།')).not.toBeNull();
    await waitFor(() => expect(sectionShape(lastSaved())).toEqual([
      'ལེའུ་དང་པོ།:s1-l1,s1-l2', 'ལེའུ་གཉིས་པ།:s2-l1',
    ]), { timeout: 2000 });
  });

  it('isn’t offered while the recording is made one section', async () => {
    const user = userEvent.setup();
    renderScreen({ courseDraft: { ...draft(), singleSection: true } });
    expect(screen.queryByRole('button', { name: /^More for section/ })).toBeNull();
    // Only combining with the next subsection is left in the menu.
    await openMenu(user, 'སྐྱབས་འགྲོ།');
    expect(screen.queryByRole('button', { name: text(messages.startSection) })).toBeNull();
    expect(screen.getByRole('button', { name: text(messages.combineNext) })).not.toBeNull();
  });
});

describe('combining two subsections with SherabAI', () => {
  const COMBINED: api.DraftLesson = {
    ...lesson('c0-1', 'སྐྱབས་འགྲོ་དང་སེམས་བསྐྱེད།', 20.6), summary: 'བསྡུས་དོན་གསར་པ།',
  };
  const asked = (state: api.LessonRewrite['state'], more: Partial<api.LessonRewrite> = {}) => ({
    lessonRewrite: {
      id: 'request-1',
      kind: 'combine',
      lessons: ['s1-l1', 's1-l2'],
      originals: draft().sections[0].lessons,
      state,
      error: '',
      result: state === 'done' ? [COMBINED] : null,
      ...more,
    } as api.LessonRewrite,
  });
  const askToCombine = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(within(lessonRow('སྐྱབས་འགྲོ།')).getByRole('button', { name: /^More for/ }));
    await user.click(screen.getByRole('button', { name: text(messages.combineNext) }));
  };

  it('asks first, then sends the two with the draft, and locks them while SherabAI writes', async () => {
    const user = userEvent.setup();
    const shown = renderScreen();
    mockedApi.combineLessons.mockResolvedValue({ ...job, ...asked('writing') });

    // A change made just before goes with the request.
    await user.type(screen.getByRole('textbox', { name: 'Title of subsection 3' }), 'ཆེན་པོ།');
    await askToCombine(user);
    const row = lessonRow('སྐྱབས་འགྲོ།');
    expect(within(row).getByText(/will write “སྐྱབས་འགྲོ།” and “སེམས་བསྐྱེད།” as one new subsection/)).not.toBeNull();
    await user.click(within(row).getByRole('button', { name: text(messages.combineYes) }));

    await waitFor(() => expect(onRewriteAsked).toHaveBeenCalled());
    const [jobId, pair, sent] = mockedApi.combineLessons.mock.calls[0];
    expect([jobId, pair]).toEqual(['job-1', ['s1-l1', 's1-l2']]);
    expect(sent.sections[1].lessons[0].title).toBe('བསྔོ་བ།ཆེན་པོ།');

    // The page hands the screen the job with the request.
    shown.update(asked('writing'));
    expect(within(row).getByRole('status').textContent).toContain(text(messages.combining));
    expect(within(row).getByRole('textbox')).toHaveProperty('disabled', true);
    expect(within(lessonRow('སེམས་བསྐྱེད།')).getByRole('checkbox')).toHaveProperty('disabled', true);
    expect(within(row).queryByRole('button', { name: /^More for/ })).toBeNull();
    // The rest can still change, but nothing else is combined, and the course waits for it.
    await user.click(within(lessonRow('བསྔོ་བ།ཆེན་པོ།')).getByRole('button', { name: /^More for/ }));
    expect(screen.queryByRole('button', { name: text(messages.combineNext) })).toBeNull(); // last of its section
    await user.keyboard('[Escape]');
    await user.click(screen.getByRole('checkbox', { name: /teacher or their office has reviewed/ }));
    await user.click(screen.getByRole('button', { name: text(messages.create) }));
    expect(screen.getByText(text(messages.waitForRewrite))).not.toBeNull();
    expect(mockedApi.buildCourse).not.toHaveBeenCalled();
  });

  it('puts the combined subsection in place of the two, saved at once, and Undo brings them back', async () => {
    const user = userEvent.setup();
    const shown = renderScreen(asked('writing'));

    shown.update(asked('done'));

    expect(screen.getByDisplayValue('སྐྱབས་འགྲོ་དང་སེམས་བསྐྱེད།')).not.toBeNull();
    expect(screen.queryByDisplayValue('སེམས་བསྐྱེད།')).toBeNull();
    expect(screen.getByText(text(messages.regroupedCombine))).not.toBeNull();
    await waitFor(() => expect(mockedApi.saveCourseDraft).toHaveBeenCalledTimes(1));
    expect(lastSaved().sections[0].lessons.map((one) => one.id)).toEqual(['c0-1']);

    await user.click(screen.getByRole('button', { name: text(messages.undo) }));
    expect(screen.getByDisplayValue('སེམས་བསྐྱེད།')).not.toBeNull();
    await waitFor(() => expect(lastSaved().sections[0].lessons.map((one) => one.id)).toEqual(['s1-l1', 's1-l2']), {
      timeout: 2000,
    });
    // Once only: the same answer again changes nothing.
    shown.update({ ...asked('done'), courseSections: [] });
    expect(screen.getByDisplayValue('སེམས་བསྐྱེད།')).not.toBeNull();
  });

  it('says why when SherabAI couldn’t, with a way to try again', async () => {
    const user = userEvent.setup();
    const shown = renderScreen(asked('writing'));
    mockedApi.combineLessons.mockResolvedValue({ ...job, ...asked('writing', { id: 'request-2' }) });

    shown.update(asked('failed', { error: 'The AI model is busy.' }));

    const row = lessonRow('སྐྱབས་འགྲོ།');
    expect(within(row).getByRole('alert').textContent).toContain('The AI model is busy.');
    expect(within(row).getByRole('textbox')).toHaveProperty('disabled', false);
    await user.click(within(row).getByRole('button', { name: text(messages.rewriteTryAgain) }));
    await waitFor(() => expect(mockedApi.combineLessons).toHaveBeenCalledTimes(1));
    expect(within(row).queryByRole('alert')).toBeNull();
  });

  it('doesn’t show an old failure when the screen opens', () => {
    renderScreen(asked('failed', { error: 'The AI model is busy.' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('says why it can’t be asked: a subsection switched off, or Studio refusing', async () => {
    const user = userEvent.setup();
    renderScreen();
    mockedApi.combineLessons.mockRejectedValue({ response: { data: { error: 'Reload the page.' } } });

    await user.click(within(lessonRow('སེམས་བསྐྱེད།')).getByRole('checkbox'));
    await askToCombine(user);
    expect(screen.getByRole('button', { name: text(messages.combineNext) })).toHaveProperty('disabled', true);
    expect(screen.getByText(text(messages.combineKeptOnly))).not.toBeNull();
    await user.keyboard('[Escape]');

    await user.click(within(lessonRow('སེམས་བསྐྱེད།')).getByRole('checkbox'));
    await askToCombine(user);
    await user.click(screen.getByRole('button', { name: text(messages.combineYes) }));
    expect((await screen.findByRole('alert')).textContent).toContain('Reload the page.');
    expect(onRewriteAsked).not.toHaveBeenCalled();
  });
});

describe('listening to a lesson’s recordings', () => {
  const CLEAN_URL = 'https://s3.example/clean.flac';
  const TRANSCRIPT_URL = 'https://s3.example/transcript.json';
  // The teacher and the translator take turns.
  const LINES: api.TranscriptLine[] = [
    {
      start: 600, end: 630, speaker: 'teacher', text: 'ཀ།', warnings: [],
    },
    {
      start: 630, end: 660, speaker: 'translator', text: null, warnings: [],
    },
    {
      start: 660, end: 700, speaker: 'teacher', text: 'ཁ།', warnings: [],
    },
    {
      start: 700, end: 720, speaker: 'translator', text: null, warnings: [],
    },
  ];
  const listening = (downloads: Partial<api.Job['downloads']> = { clean: CLEAN_URL, transcriptJson: TRANSCRIPT_URL }) => {
    const value = draft();
    value.sections[0].lessons = [{
      ...lesson('s1-l1', 'སེམས་བསྐྱེད།', 2), start: 600, end: 720, firstLine: 0, lastLine: 3,
    }];
    return { courseDraft: value, downloads } as Partial<api.Job>;
  };
  const listenPage = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('button', { name: 'Review the subsection “སེམས་བསྐྱེད།”' }));
    return within(lessonRow('སེམས་བསྐྱེད།')).getByRole('region', { name: /^Unit 1 Listen/ });
  };

  beforeEach(() => {
    jest.spyOn(window.HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    jest.spyOn(window.HTMLMediaElement.prototype, 'pause').mockImplementation(function stop(this: HTMLMediaElement) {
      this.dispatchEvent(new Event('pause'));
    });
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => LINES }) as jest.Mock;
  });

  it('plays the teacher and the translator each on their own, skipping the other voice', async () => {
    const user = userEvent.setup();
    renderScreen(listening());
    const audio = document.querySelector('audio') as HTMLAudioElement;
    expect(audio.getAttribute('src')).toBe(CLEAN_URL);
    const page = await listenPage(user);

    // The teacher's turns (30 s and 40 s) and the translator's (30 s and 20 s), with the cut's short silence.
    const teacher = await within(page).findByRole('button', { name: 'Play “Teacher, in Tibetan”, 0:00 of 1:11' });
    expect(within(page).getByRole('button', { name: 'Play “Translator”, 0:00 of 0:51' })).not.toBeNull();

    await user.click(teacher);
    expect(audio.currentTime).toBe(600);
    expect(window.HTMLMediaElement.prototype.play).toHaveBeenCalled();
    expect(within(page).getByRole('button', { name: 'Pause “Teacher, in Tibetan”, 0:00 of 1:11' })).not.toBeNull();

    // At the end of the teacher's turn, on past the translator to the teacher's next one…
    audio.currentTime = 630.1;
    act(() => { audio.dispatchEvent(new Event('timeupdate')); });
    expect(audio.currentTime).toBe(660);
    expect(window.HTMLMediaElement.prototype.pause).not.toHaveBeenCalled();

    // …and stopped at the end of the last, to start over next time.
    audio.currentTime = 700.2;
    act(() => { audio.dispatchEvent(new Event('timeupdate')); });
    expect(window.HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    expect(within(page).getByRole('button', { name: 'Play “Teacher, in Tibetan”, 0:00 of 1:11' })).not.toBeNull();

    // The translator's recording starts at the translator's first turn.
    await user.click(within(page).getByRole('button', { name: /^Play “Translator”/ }));
    expect(audio.currentTime).toBe(630);
  });

  it('goes on from where it was paused', async () => {
    const user = userEvent.setup();
    renderScreen(listening());
    const audio = document.querySelector('audio') as HTMLAudioElement;
    const page = await listenPage(user);

    await user.click(await within(page).findByRole('button', { name: /^Play “Teacher, in Tibetan”/ }));
    audio.currentTime = 615;
    act(() => { audio.dispatchEvent(new Event('timeupdate')); });
    await user.click(within(page).getByRole('button', { name: 'Pause “Teacher, in Tibetan”, 0:15 of 1:11' }));

    const play = within(page).getByRole('button', { name: 'Play “Teacher, in Tibetan”, 0:15 of 1:11' });
    audio.currentTime = 0;
    await user.click(play);
    expect(audio.currentTime).toBe(615);
  });

  it('moves through a recording with its position bar, playing or not', async () => {
    const user = userEvent.setup();
    renderScreen(listening());
    const audio = document.querySelector('audio') as HTMLAudioElement;
    const page = await listenPage(user);
    const bar = await within(page).findByRole('slider', { name: 'Where in “Teacher, in Tibetan”' });
    expect(bar.getAttribute('aria-valuetext')).toBe('0:00 of 1:11');

    // Not playing: 35 s into the teacher's recording is 4.4 s into the teacher's second turn.
    fireEvent.change(bar, { target: { value: '35' } });
    expect(bar.getAttribute('aria-valuetext')).toBe('0:35 of 1:11');
    await user.click(within(page).getByRole('button', { name: /^Play “Teacher, in Tibetan”/ }));
    expect(audio.currentTime).toBeCloseTo(664.4);

    // Playing: straight there.
    fireEvent.change(bar, { target: { value: '10' } });
    expect(audio.currentTime).toBe(610);
  });

  it('stops when its lesson is closed, as its player is then out of sight', async () => {
    const user = userEvent.setup();
    renderScreen(listening());
    const page = await listenPage(user);
    await user.click(await within(page).findByRole('button', { name: /^Play “Translator”/ }));
    await user.click(within(lessonRow('སེམས་བསྐྱེད།')).getByRole('button', { name: text(messages.close) }));
    expect(window.HTMLMediaElement.prototype.pause).toHaveBeenCalled();
  });

  it('gets a fresh link when the old one has expired, and plays again', async () => {
    const user = userEvent.setup();
    const { update } = renderScreen(listening());
    const audio = document.querySelector('audio') as HTMLAudioElement;
    const page = await listenPage(user);

    await user.click(await within(page).findByRole('button', { name: /^Play “Translator”/ }));
    act(() => { audio.dispatchEvent(new Event('error')); });
    expect(onLinksExpired).toHaveBeenCalledTimes(1);

    const play = window.HTMLMediaElement.prototype.play as jest.Mock;
    play.mockClear();
    audio.currentTime = 0;
    update({ downloads: { clean: `${CLEAN_URL}?fresh`, transcriptJson: TRANSCRIPT_URL } });

    await waitFor(() => expect(play).toHaveBeenCalled());
    expect(audio.currentTime).toBe(630);
  });

  it('keeps playing when the page brings a fresh link, and takes it once stopped', async () => {
    const user = userEvent.setup();
    const { update } = renderScreen(listening());
    const audio = document.querySelector('audio') as HTMLAudioElement;
    const page = await listenPage(user);
    await user.click(await within(page).findByRole('button', { name: /^Play “Teacher, in Tibetan”/ }));

    // Studio signs a new link each time the page reads the job: a new src would stop what is playing.
    update({ downloads: { clean: `${CLEAN_URL}?again`, transcriptJson: TRANSCRIPT_URL } });
    expect(audio.getAttribute('src')).toBe(CLEAN_URL);

    await user.click(within(page).getByRole('button', { name: /^Pause “Teacher, in Tibetan”/ }));
    expect(audio.getAttribute('src')).toBe(`${CLEAN_URL}?again`);
  });

  it('plays the chanting and prayers on their own, before the teacher', async () => {
    // Prayers open the lesson; the teacher starts at 620.
    const chanted = [
      {
        start: 600, end: 620, speaker: 'chanting', text: null, warnings: [],
      },
      ...LINES.map((line, index) => (index === 0 ? { ...line, start: 620 } : line)),
    ];
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => chanted }) as jest.Mock;
    const user = userEvent.setup();
    renderScreen(listening());
    const page = await listenPage(user);

    const prayers = await within(page).findByRole('button', { name: 'Play “Chanting and prayers”, 0:00 of 0:20' });
    expect(within(page).getAllByRole('button', { name: /^Play “/ })[0]).toBe(prayers); // the first row
    // The teacher's track no longer has the prayers: 10 s and 40 s, with the cut's short silence.
    expect(within(page).getByRole('button', { name: 'Play “Teacher, in Tibetan”, 0:00 of 0:51' })).not.toBeNull();

    await user.click(prayers);
    expect((document.querySelector('audio') as HTMLAudioElement).currentTime).toBe(600);
  });

  it('names the prayers shown with the chanting, good matches only', async () => {
    const chanted = [
      {
        start: 600,
        end: 610,
        speaker: 'chanting',
        text: 'ཀ།',
        warnings: [],
        prayer: {
          name: 'Refuge', text: 'སངས་རྒྱས།', score: 0.9, weak: false,
        },
      },
      {
        start: 610,
        end: 620,
        speaker: 'chanting',
        text: 'ཁ།',
        warnings: ['prayer: weak match'],
        prayer: {
          name: 'Dedication', text: 'བསྔོ།', score: 0.4, weak: true,
        },
      },
      ...LINES.map((line, index) => (index === 0 ? { ...line, start: 620 } : line)),
    ];
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => chanted }) as jest.Mock;
    const user = userEvent.setup();
    renderScreen(listening());
    const page = await listenPage(user);

    expect(await within(page).findByText('Prayers shown with the chanting: Refuge')).not.toBeNull();
  });

  it('has no chanting row when no one chants', async () => {
    const user = userEvent.setup();
    renderScreen(listening());
    const page = await listenPage(user);
    await within(page).findByRole('button', { name: /^Play “Teacher, in Tibetan”/ });
    expect(within(page).queryByRole('button', { name: /^Play “Chanting and prayers”/ })).toBeNull();
    expect(within(page).queryByText(/^Prayers shown with the chanting/)).toBeNull();
  });

  it('plays the lesson as recorded when the voices can’t be told apart', async () => {
    const user = userEvent.setup();
    renderScreen(listening({ clean: CLEAN_URL }));
    const page = await listenPage(user);
    await user.click(within(page).getByRole('button', { name: 'Play “Teacher and translator”, 0:00 of 2:00' }));
    expect((document.querySelector('audio') as HTMLAudioElement).currentTime).toBe(600);
  });

  it('has nothing to play without the cleaned recording, and shows each lesson’s length', async () => {
    const user = userEvent.setup();
    renderScreen(listening({ transcriptJson: TRANSCRIPT_URL }));
    expect(document.querySelector('audio')).toBeNull();
    expect(within(lessonRow('སེམས་བསྐྱེད།')).getByText('2 min')).not.toBeNull();
    const page = await listenPage(user);
    expect(within(page).queryByRole('button', { name: /^Play “/ })).toBeNull();
  });
});

describe('a lesson’s transcript', () => {
  const TRANSCRIPT_URL = 'https://s3.example/transcript.json';
  const LINES: api.TranscriptLine[] = [
    {
      start: 0, end: 4, speaker: 'teacher', text: 'ཀ་ཁ།', warnings: [],
    },
    {
      start: 4, end: 49, speaker: 'translator', text: null, warnings: [],
    },
    {
      start: 49, end: 53, speaker: 'teacher', text: 'ག་ང།', warnings: [],
    },
    {
      start: 53, end: 60, speaker: 'teacher', text: 'Next lesson', warnings: [],
    },
  ];

  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => LINES }) as jest.Mock;
  });

  it('shows what was said in the lesson, with the author’s corrections', async () => {
    const user = userEvent.setup();
    const value = draft();
    value.sections[0].lessons[0] = { ...value.sections[0].lessons[0], firstLine: 0, lastLine: 2 };
    value.sections[0].lessons[1] = { ...value.sections[0].lessons[1], firstLine: 3, lastLine: 3 };
    renderScreen({
      courseDraft: value,
      downloads: { transcriptJson: TRANSCRIPT_URL },
      transcriptEdits: { 2: 'ག་ང་ཅ།' },
    });
    // Not loaded until a lesson is opened (its Listen page tells the voices apart from it).
    expect(global.fetch).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Review the subsection “སྐྱབས་འགྲོ།”' }));
    const row = lessonRow('སྐྱབས་འགྲོ།');
    await user.click(within(row).getByRole('button', { name: text(messages.showTranscript) }));

    expect(await within(row).findByText('ཀ་ཁ།')).not.toBeNull();
    expect(within(row).getByText('Translator · 45 s')).not.toBeNull();
    expect(within(row).getByText('ག་ང་ཅ།')).not.toBeNull(); // corrected
    expect(within(row).queryByText('Next lesson')).toBeNull(); // another lesson's line
    expect(global.fetch).toHaveBeenCalledWith(TRANSCRIPT_URL);

    await user.click(within(row).getByRole('button', { name: text(messages.hideTranscript) }));
    expect(within(row).queryByText('ཀ་ཁ།')).toBeNull();
  });

  it('shows chanting as a part, or as the prayer it matched well, never what speech-to-text heard', async () => {
    const chanted: api.TranscriptLine[] = [
      {
        start: 0,
        end: 8,
        speaker: 'chanting',
        text: 'བྱང་ཆུབ་སེམས་མཆོད།',
        warnings: [],
        prayer: {
          name: 'Dedication', text: 'བྱང་ཆུབ་སེམས་མཆོག་རིན་པོ་ཆེ། །\nམ་སྐྱེས་པ་རྣམས།', score: 0.9, weak: false,
        },
      },
      {
        start: 8,
        end: 15,
        speaker: 'chanting',
        text: 'ཀ་ཁ་ག',
        warnings: ['prayer: weak match'],
        prayer: {
          name: 'Refuge', text: 'སངས་རྒྱས།', score: 0.4, weak: true,
        },
      },
      ...LINES.slice(2),
    ];
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => chanted }) as jest.Mock;
    const user = userEvent.setup();
    const value = draft();
    value.sections[0].lessons[0] = { ...value.sections[0].lessons[0], firstLine: 0, lastLine: 2 };
    value.sections[0].lessons[1] = { ...value.sections[0].lessons[1], firstLine: 3, lastLine: 3 };
    renderScreen({ courseDraft: value, downloads: { transcriptJson: TRANSCRIPT_URL } });
    await user.click(screen.getByRole('button', { name: 'Review the subsection “སྐྱབས་འགྲོ།”' }));
    const row = lessonRow('སྐྱབས་འགྲོ།');
    await user.click(within(row).getByRole('button', { name: text(messages.showTranscript) }));

    expect(await within(row).findByText('Chanting or prayers · Dedication')).not.toBeNull();
    const prayer = within(row).getByText(/^བྱང་ཆུབ་སེམས་མཆོག་རིན་པོ་ཆེ།/);
    expect(prayer.textContent).toBe('བྱང་ཆུབ་སེམས་མཆོག་རིན་པོ་ཆེ། །\nམ་སྐྱེས་པ་རྣམས།'); // its verse lines kept
    expect(prayer.closest('li')?.className).not.toContain('--skipped');
    // A weak match is a part, like the translator; what was heard is shown for neither.
    expect(within(row).getByText('Chanting or prayers · 7 s').closest('li')?.className).toContain('--skipped');
    expect(within(row).queryByText('བྱང་ཆུབ་སེམས་མཆོད།')).toBeNull();
    expect(within(row).queryByText('ཀ་ཁ་ག')).toBeNull();
    expect(within(row).queryByText('སངས་རྒྱས།')).toBeNull();
  });

  it('plays from a line’s time and marks the line being heard', async () => {
    jest.spyOn(window.HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const user = userEvent.setup();
    const value = draft();
    value.sections[0].lessons[0] = {
      ...value.sections[0].lessons[0], firstLine: 0, lastLine: 2, start: 0, end: 53,
    };
    value.sections[0].lessons[1] = {
      ...value.sections[0].lessons[1], firstLine: 3, lastLine: 3, start: 53, end: 60,
    };
    renderScreen({ courseDraft: value, downloads: { transcriptJson: TRANSCRIPT_URL, clean: 'https://s3.example/clean.flac' } });
    await user.click(screen.getByRole('button', { name: 'Review the subsection “སྐྱབས་འགྲོ།”' }));
    const row = lessonRow('སྐྱབས་འགྲོ།');
    await user.click(within(row).getByRole('button', { name: text(messages.showTranscript) }));
    await within(row).findByText('ཀ་ཁ།');
    const audio = document.querySelector('audio') as HTMLAudioElement;

    await user.click(within(row).getByRole('button', { name: 'Play from 0:49' }));
    expect(audio.currentTime).toBe(49);
    expect(window.HTMLMediaElement.prototype.play).toHaveBeenCalled();
    const marked = () => row.querySelector('[aria-current="true"]')?.textContent;
    expect(marked()).toContain('ག་ང།');
    // The teacher's recording from there: its second turn, after the first (4 s) and the silence between.
    expect(within(row).getByRole('button', { name: 'Pause “Teacher, in Tibetan”, 0:05 of 0:09' })).not.toBeNull();

    audio.currentTime = 10;
    act(() => { audio.dispatchEvent(new Event('timeupdate')); });
    expect(marked()).toContain('Translator');

    // A translator's line plays the translator's recording.
    await user.click(within(row).getByRole('button', { name: 'Play from 0:04' }));
    expect(audio.currentTime).toBe(4);
    expect(within(row).getByRole('button', { name: /^Pause “Translator”/ })).not.toBeNull();
  });

  it('plays and pauses from a line, together with the player over the transcript', async () => {
    jest.spyOn(window.HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    jest.spyOn(window.HTMLMediaElement.prototype, 'pause').mockImplementation(function stop(this: HTMLMediaElement) {
      this.dispatchEvent(new Event('pause'));
    });
    const user = userEvent.setup();
    const value = draft();
    value.sections[0].lessons[0] = {
      ...value.sections[0].lessons[0], firstLine: 0, lastLine: 2, start: 0, end: 53,
    };
    value.sections[0].lessons[1] = {
      ...value.sections[0].lessons[1], firstLine: 3, lastLine: 3, start: 53, end: 60,
    };
    renderScreen({ courseDraft: value, downloads: { transcriptJson: TRANSCRIPT_URL, clean: 'https://s3.example/clean.flac' } });
    await user.click(screen.getByRole('button', { name: 'Review the subsection “སྐྱབས་འགྲོ།”' }));
    const row = lessonRow('སྐྱབས་འགྲོ།');
    await user.click(within(row).getByRole('button', { name: text(messages.showTranscript) }));
    await within(row).findByText('ཀ་ཁ།');

    await user.click(within(row).getByRole('button', { name: 'Play from 0:49' }));
    // The line shows it is playing, and so does the teacher's player over the transcript.
    expect(within(row).getByRole('button', { name: 'Pause, playing from 0:49' })).not.toBeNull();
    expect(within(row).getByRole('button', { name: /^Pause “Teacher, in Tibetan”/ })).not.toBeNull();

    // Pausing the line pauses the recording (not starting it again).
    await user.click(within(row).getByRole('button', { name: 'Pause, playing from 0:49' }));
    expect(window.HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    expect(within(row).getByRole('button', { name: 'Play from 0:49' })).not.toBeNull();
    expect(within(row).getByRole('button', { name: /^Play “Teacher, in Tibetan”/ })).not.toBeNull();

    // And pausing the player over the transcript shows on the line too.
    await user.click(within(row).getByRole('button', { name: 'Play from 0:49' }));
    await user.click(within(row).getByRole('button', { name: /^Pause “Teacher, in Tibetan”/ }));
    expect(within(row).getByRole('button', { name: 'Play from 0:49' })).not.toBeNull();
  });

  it('says so when the transcript can’t be loaded', async () => {
    const user = userEvent.setup();
    renderScreen();
    await user.click(screen.getByRole('button', { name: 'Review the subsection “སྐྱབས་འགྲོ།”' }));
    const row = lessonRow('སྐྱབས་འགྲོ།');
    await user.click(within(row).getByRole('button', { name: text(messages.showTranscript) }));
    expect(within(row).getByText(text(messages.transcriptError))).not.toBeNull();
  });
});

describe('cutting in the transcript: splitting a subsection, or moving where the next one starts', () => {
  const TRANSCRIPT_URL = 'https://s3.example/transcript.json';
  // s1-l1 is lines 0-3 (the teacher, the translator, the teacher twice); s1-l2 lines 4-6, the teacher on each.
  const LINES: api.TranscriptLine[] = [
    {
      start: 0, end: 10, speaker: 'teacher', text: 'ཀ་ཁ།', warnings: [],
    },
    {
      start: 10, end: 20, speaker: 'translator', text: null, warnings: [],
    },
    {
      start: 20, end: 30, speaker: 'teacher', text: 'ག་ང།', warnings: [],
    },
    {
      start: 30, end: 40, speaker: 'teacher', text: 'ཅ་ཆ།', warnings: [],
    },
    {
      start: 40, end: 50, speaker: 'teacher', text: 'ཇ་ཉ།', warnings: [],
    },
    {
      start: 50, end: 60, speaker: 'teacher', text: 'ཏ་ཐ།', warnings: [],
    },
    {
      start: 60, end: 70, speaker: 'teacher', text: 'ད་ན།', warnings: [],
    },
  ];
  const cuttable = (): Partial<api.Job> => {
    const value = draft();
    value.sections[0].lessons[0] = {
      ...value.sections[0].lessons[0], firstLine: 0, lastLine: 3, start: 0, end: 40,
    };
    value.sections[0].lessons[1] = {
      ...value.sections[0].lessons[1], firstLine: 4, lastLine: 6, start: 40, end: 70,
    };
    return { courseDraft: value, downloads: { transcriptJson: TRANSCRIPT_URL } as api.Job['downloads'] };
  };
  const writing = (kind: api.LessonRewrite['kind'], state: api.LessonRewrite['state'], result: api.DraftLesson[] = []) => ({
    lessonRewrite: {
      id: 'request-1',
      kind,
      lessons: kind === 'split' ? ['s1-l1'] : ['s1-l1', 's1-l2'],
      originals: [],
      line: 2,
      state,
      error: '',
      result: state === 'done' ? result : null,
    } as api.LessonRewrite,
  });
  const openTranscript = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('button', { name: 'Review the subsection “སྐྱབས་འགྲོ།”' }));
    const row = lessonRow('སྐྱབས་འགྲོ།');
    await user.click(within(row).getByRole('button', { name: text(messages.showTranscript) }));
    await within(row).findByText('ཀ་ཁ།');
    return row;
  };

  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => LINES }) as jest.Mock;
  });

  it('isn’t in the subsection’s menu: the Listen unit says where it is', async () => {
    const user = userEvent.setup();
    renderScreen(cuttable());
    await user.click(within(lessonRow('སྐྱབས་འགྲོ།')).getByRole('button', { name: /^More for/ }));
    expect(screen.queryByRole('button', { name: /Split/ })).toBeNull();
    await user.keyboard('[Escape]');
    await user.click(screen.getByRole('button', { name: 'Review the subsection “སྐྱབས་འགྲོ།”' }));
    expect(within(lessonRow('སྐྱབས་འགྲོ།')).getByText(text(messages.transcriptNoteCut))).not.toBeNull();
    // The transcript itself is only what was said, with the two ways to cut over it.
    const row = lessonRow('སྐྱབས་འགྲོ།');
    await user.click(within(row).getByRole('button', { name: text(messages.showTranscript) }));
    await within(row).findByText('ཀ་ཁ།');
    expect(within(row).queryByText('ད་ན།')).toBeNull(); // the next subsection's
  });

  it('splits the subsection: choose the line the new one starts with, see both lengths, then Split', async () => {
    const user = userEvent.setup();
    renderScreen(cuttable());
    mockedApi.splitLesson.mockResolvedValue({ ...job, ...writing('split', 'writing') });
    const row = await openTranscript(user);

    await user.click(within(row).getByRole('button', { name: text(messages.cutSplitButton) }));
    const editor = within(row).getByRole('group', { name: 'Split subsection 1 in two' });
    // Only this subsection's lines; any the teacher says can start the new one, but the first.
    expect(within(editor).getAllByRole('button', { name: /^Start subsection 2 here/ })
      .map((one) => one.getAttribute('aria-label'))).toEqual([
      'Start subsection 2 here: 0:20', 'Start subsection 2 here: 0:30',
    ]);
    expect(within(editor).getByRole('button', { name: text(messages.cutSplitYes) })).toHaveProperty('disabled', true);

    await user.click(within(editor).getByRole('button', { name: 'Start subsection 2 here: 0:20' }));
    expect(within(editor).getByText('Subsection 2 starts here')).not.toBeNull();
    expect(within(editor).getByText(/^Subsection 1: 20 s · Subsection 2: 20 s\. SherabAI writes both again/)).not.toBeNull();
    await user.click(within(editor).getByRole('button', { name: text(messages.cutSplitYes) }));

    await waitFor(() => expect(onRewriteAsked).toHaveBeenCalled());
    expect(mockedApi.splitLesson.mock.calls[0].slice(0, 3)).toEqual(['job-1', 's1-l1', 2]);
  });

  it('changes where the next subsection starts: shown where it starts now, moved earlier or later', async () => {
    const user = userEvent.setup();
    renderScreen(cuttable());
    mockedApi.moveLine.mockResolvedValue({ ...job, ...writing('move', 'writing') });
    const row = await openTranscript(user);

    await user.click(within(row).getByRole('button', { name: 'Change where subsection 2 starts' }));
    const editor = within(row).getByRole('group', { name: 'Change where subsection 2 starts' });
    // Both subsections' lines, the line where the next one starts now marked; nothing to move yet.
    expect(within(editor).getByText('Subsection 2 starts here')).not.toBeNull();
    expect(within(editor).getByText('ད་ན།')).not.toBeNull();
    const move = within(editor).getByRole('button', { name: text(messages.cutMoveYes) });
    expect(move).toHaveProperty('disabled', true);

    await user.click(within(editor).getByRole('button', { name: 'Start subsection 2 here: 0:50' })); // later
    expect(within(editor).getByText(/^Subsection 1: 50 s · Subsection 2: 20 s\./)).not.toBeNull();
    await user.click(within(editor).getByRole('button', { name: 'Start subsection 2 here: 0:30' })); // earlier
    await user.click(move);

    await waitFor(() => expect(mockedApi.moveLine).toHaveBeenCalled());
    expect(mockedApi.moveLine.mock.calls[0].slice(0, 3)).toEqual(['job-1', 's1-l1', 3]);
  });

  it('only offers to split when the next subsection is switched off, and not in a full section', async () => {
    const user = userEvent.setup();
    const value = cuttable();
    const { sections } = value.courseDraft as api.CourseDraft;
    sections[0].lessons[1].include = false;
    sections[0].lessons.push(...Array.from({ length: 48 }, (_, n) => ({
      ...lesson(`m${n}`, `ཚན་${n}`, 1), include: false, firstLine: 7 + n, lastLine: 7 + n,
    })));
    renderScreen(value);
    const row = await openTranscript(user);

    expect(within(row).queryByRole('button', { name: /^Change where/ })).toBeNull();
    expect(within(row).getByRole('button', { name: text(messages.cutSplitButton) })).toHaveProperty('disabled', true);
    expect(within(row).getByText('A section can hold at most 50 subsections')).not.toBeNull();
  });

  it('as one section: numbers as the rows do, and a full section stops only the split', async () => {
    const user = userEvent.setup();
    const value = cuttable();
    const shaped = value.courseDraft as api.CourseDraft;
    shaped.singleSection = true;
    // A section before, so these are subsections 2 and 3 of the one; and room in the one, but not in theirs.
    shaped.sections.unshift({ id: 's0', title: 'སྔོན།', lessons: [lesson('s0-l1', 'སྔོན་མ།', 1)] });
    shaped.sections[1].lessons.push(...Array.from({ length: 48 }, (_, n) => ({
      ...lesson(`m${n}`, `ཚན་${n}`, 1), include: false, firstLine: 7 + n, lastLine: 7 + n,
    })));
    renderScreen(value);
    const row = await openTranscript(user);

    expect(within(row).getByRole('button', { name: text(messages.cutSplitButton) })).toHaveProperty('disabled', true);
    expect(within(row).getByRole('button', { name: 'Change where subsection 3 starts' })).toHaveProperty('disabled', false);
  });

  it('doesn’t offer the line the next subsection starts with already, and keeps offering the others', async () => {
    const user = userEvent.setup();
    renderScreen(cuttable());
    const row = await openTranscript(user);
    await user.click(within(row).getByRole('button', { name: 'Change where subsection 2 starts' }));
    const editor = within(row).getByRole('group', { name: 'Change where subsection 2 starts' });
    const offered = () => within(editor).getAllByRole('button', { name: /^Start subsection 2 here/ })
      .map((one) => one.getAttribute('aria-label')?.replace('Start subsection 2 here: ', ''));

    // Subsection 2 starts at 0:40 now: choosing it would change nothing, so it shows it is the one.
    expect(offered()).toEqual(['0:20', '0:30', '0:50', '1:00']);
    expect(within(editor).getByText(text(messages.cutStartsNow))).not.toBeNull();
    await user.click(within(editor).getByRole('button', { name: 'Start subsection 2 here: 0:50' }));
    // Chosen once is enough; and the line it started with before can be chosen again, to go back.
    expect(offered()).toEqual(['0:20', '0:30', '0:40', '1:00']);
    expect(within(editor).getByText(text(messages.cutNewStart))).not.toBeNull();
    expect(within(editor).getByRole('button', { name: text(messages.cutMoveYes) })).toHaveProperty('disabled', false);
  });

  it('Cancel goes back to the transcript', async () => {
    const user = userEvent.setup();
    renderScreen(cuttable());
    const row = await openTranscript(user);
    await user.click(within(row).getByRole('button', { name: text(messages.cutSplitButton) }));
    await user.click(within(row).getByRole('button', { name: text(messages.resetCancel) }));
    expect(within(row).queryByRole('group', { name: /^Split subsection/ })).toBeNull();
    expect(within(row).getByRole('button', { name: text(messages.cutSplitButton) })).not.toBeNull();
  });

  it('locks the two while SherabAI writes, then puts them in with Undo', async () => {
    const user = userEvent.setup();
    const shown = renderScreen({ ...cuttable(), ...writing('move', 'writing') });
    expect(within(lessonRow('སྐྱབས་འགྲོ།')).getByRole('status').textContent).toContain(text(messages.moving));
    expect(within(lessonRow('སེམས་བསྐྱེད།')).getByRole('checkbox')).toHaveProperty('disabled', true);

    const moved = [
      { ...lesson('p0-2', 'སྐྱབས་འགྲོའི་ངོ་བོ།', 0.5), firstLine: 0, lastLine: 2 },
      { ...lesson('p3-6', 'སྐྱབས་ཡུལ།', 0.7), firstLine: 3, lastLine: 6 },
    ];
    shown.update({ ...cuttable(), ...writing('move', 'done', moved) });

    expect(screen.getByDisplayValue('སྐྱབས་འགྲོའི་ངོ་བོ།')).not.toBeNull();
    expect(screen.getByText(text(messages.regroupedMoveLine))).not.toBeNull();
    await waitFor(() => expect(lastSaved()?.sections[0].lessons.map((one) => one.id)).toEqual(['p0-2', 'p3-6']));
    await user.click(screen.getByRole('button', { name: text(messages.undo) }));
    expect(screen.getByDisplayValue('སེམས་བསྐྱེད།')).not.toBeNull();
  });
});

describe('keeping the editing features out of each other’s way', () => {
  const COMBINED: api.DraftLesson = lesson('c0-1', 'སྐྱབས་འགྲོ་དང་སེམས་བསྐྱེད།', 20.6);
  const combined = (state: api.LessonRewrite['state']) => ({
    lessonRewrite: {
      id: 'request-1',
      kind: 'combine',
      lessons: ['s1-l1', 's1-l2'],
      originals: draft().sections[0].lessons,
      state,
      error: '',
      result: state === 'done' ? [COMBINED] : null,
    } as api.LessonRewrite,
  });
  const many = (count: number) => Array.from({ length: count }, (_, n) => lesson(`m${n}`, `ཚན་${n}`, 1));

  it('Undo takes back only the combining, keeping what was changed since', async () => {
    const user = userEvent.setup();
    const shown = renderScreen(combined('writing'));
    shown.update(combined('done'));
    // Studio is told the page has them, so opened again it doesn't put them in a second time.
    await waitFor(() => expect(mockedApi.markRewriteSeen).toHaveBeenCalledWith('job-1', 'request-1'));

    await user.type(screen.getByRole('textbox', { name: 'Title of subsection 2' }), 'ཆེན་པོ།'); // བསྔོ་བ།, section 2
    await user.click(screen.getByRole('button', { name: text(messages.undo) }));

    expect(screen.getByDisplayValue('སེམས་བསྐྱེད།')).not.toBeNull();
    expect(screen.queryByDisplayValue('སྐྱབས་འགྲོ་དང་སེམས་བསྐྱེད།')).toBeNull();
    expect(screen.getByDisplayValue('བསྔོ་བ།ཆེན་པོ།')).not.toBeNull(); // kept
  });

  it('tells the page and Studio the lessons are in only once they are saved', async () => {
    const user = userEvent.setup();
    const shown = renderScreen(combined('writing'));
    // A draft Studio wouldn't take: the combined lessons go in, but can't be saved yet.
    await user.clear(screen.getByRole('textbox', { name: 'Title of subsection 3' }));
    shown.update(combined('done'));
    expect(screen.getByDisplayValue('སྐྱབས་འགྲོ་དང་སེམས་བསྐྱེད།')).not.toBeNull();
    await new Promise((resolve) => { setTimeout(resolve, 100); });
    expect(mockedApi.markRewriteSeen).not.toHaveBeenCalled();
    expect(onRewriteApplied).not.toHaveBeenCalled();

    // Said once the draft is fixed and saved with them (two subsections now: the one cleared is the second).
    await user.type(screen.getByRole('textbox', { name: 'Title of subsection 2' }), 'ཀ');
    await waitFor(() => expect(onRewriteApplied).toHaveBeenCalledWith('request-1'), { timeout: 2000 });
    expect(lastSaved().sections[0].lessons.map((one) => one.id)).toEqual(['c0-1']);
    expect(mockedApi.markRewriteSeen).toHaveBeenCalledWith('job-1', 'request-1');
  });

  it('tells the page the lessons are in once saved, so opened again it doesn’t put them in twice', async () => {
    const shown = renderScreen(combined('writing'));
    shown.update(combined('done'));
    await waitFor(() => expect(onRewriteApplied).toHaveBeenCalledWith('request-1'));
    expect(mockedApi.markRewriteSeen).toHaveBeenCalledWith('job-1', 'request-1');
  });

  it('saves a change made while a request is on its way after it, from the revision it reached', async () => {
    const user = userEvent.setup();
    renderScreen({ draftRevision: 4 });
    let answer: (value: api.Job) => void = () => {};
    mockedApi.combineLessons.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    await user.click(within(lessonRow('སྐྱབས་འགྲོ།')).getByRole('button', { name: /^More for/ }));
    await user.click(screen.getByRole('button', { name: text(messages.combineNext) }));
    await user.click(within(lessonRow('སྐྱབས་འགྲོ།')).getByRole('button', { name: text(messages.combineYes) }));
    expect(mockedApi.combineLessons.mock.calls[0][3]).toBe(4);

    await user.type(screen.getByRole('textbox', { name: 'Title of subsection 3' }), 'ཀ');
    await new Promise((resolve) => { setTimeout(resolve, 1200); });
    expect(mockedApi.saveCourseDraft).not.toHaveBeenCalled(); // not alongside it, from the same revision

    await act(async () => { answer({ ...job, ...combined('writing'), draftRevision: 5 }); });
    await waitFor(() => expect(mockedApi.saveCourseDraft).toHaveBeenCalledTimes(1), { timeout: 2000 });
    expect(mockedApi.saveCourseDraft.mock.calls[0][2]).toBe(5);
  });

  it('sends which save it follows, and says so when another copy saved since', async () => {
    const user = userEvent.setup();
    renderScreen({ draftRevision: 4 });
    const title = screen.getByRole('textbox', { name: 'Title of subsection 3' });

    await user.type(title, 'ཀ');
    await waitFor(() => expect(mockedApi.saveCourseDraft).toHaveBeenCalledTimes(1), { timeout: 2000 });
    expect(mockedApi.saveCourseDraft.mock.calls[0][2]).toBe(4);
    await user.type(title, 'ཁ');
    await waitFor(() => expect(mockedApi.saveCourseDraft).toHaveBeenCalledTimes(2), { timeout: 2000 });
    expect(mockedApi.saveCourseDraft.mock.calls[1][2]).toBe(5);

    mockedApi.saveCourseDraft.mockRejectedValue({
      response: { status: 409, data: { error: 'This course was changed in another tab.', stale: true } },
    });
    await user.type(title, 'ག');
    expect(await screen.findByText('This course was changed in another tab.')).not.toBeNull();
    await new Promise((resolve) => { setTimeout(resolve, 1500); });
    expect(mockedApi.saveCourseDraft).toHaveBeenCalledTimes(3); // not tried again by itself
  });

  it('won’t save a section over the limit', () => {
    const value = draft();
    value.sections[1].lessons = [...value.sections[1].lessons, ...many(50)];
    renderScreen({ courseDraft: value });
    expect(screen.getAllByText(text(messages.problemSectionTooBig)).length).toBeGreaterThan(0);
  });
});

describe('folding a subsection’s units away', () => {
  const openFirst = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('button', { name: 'Review the subsection “སྐྱབས་འགྲོ།”' }));
    return lessonRow('སྐྱབས་འགྲོ།');
  };
  const unitButton = (row: HTMLElement, name: string) => within(row).getByRole('button', { name: new RegExp(`^Unit \\d+ ${name}`) });

  it('folds one unit away by its header, and opens it again', async () => {
    const user = userEvent.setup();
    renderScreen();
    const row = await openFirst(user);
    const keyPoints = unitButton(row, 'Key points');
    expect(keyPoints.getAttribute('aria-expanded')).toBe('true');
    expect(within(row).getByRole('textbox', { name: 'Key point 1' })).not.toBeNull();

    await user.click(keyPoints);

    expect(keyPoints.getAttribute('aria-expanded')).toBe('false');
    expect(within(row).queryByRole('textbox', { name: 'Key point 1' })).toBeNull();
    // The others stay open.
    expect(within(row).getByRole('textbox', { name: 'Reflection question 1' })).not.toBeNull();

    await user.click(keyPoints);
    expect(within(row).getByRole('textbox', { name: 'Key point 1' })).not.toBeNull();
  });

  it('folds all four away at once, and opens them all again', async () => {
    const user = userEvent.setup();
    renderScreen();
    const row = await openFirst(user);

    await user.click(within(row).getByRole('button', { name: text(messages.collapseAllUnits) }));

    for (const name of ['Listen', 'Key points', 'Check', 'Reflect']) {
      expect(unitButton(row, name).getAttribute('aria-expanded')).toBe('false');
    }
    expect(within(row).queryByRole('textbox')).not.toBeNull(); // the subsection's own title
    expect(within(row).queryByRole('textbox', { name: 'Key point 1' })).toBeNull();

    await user.click(within(row).getByRole('button', { name: text(messages.expandAllUnits) }));
    expect(unitButton(row, 'Check').getAttribute('aria-expanded')).toBe('true');
    expect(within(row).getByRole('textbox', { name: 'Key point 1' })).not.toBeNull();
  });
});

describe('resetting a subsection SherabAI wrote again', () => {
  it('puts back what SherabAI wrote when it combined, split or moved it', async () => {
    const user = userEvent.setup();
    const value = draft();
    const combinedLesson = { ...lesson('c0-1', 'སྐྱབས་འགྲོ་དང་སེམས་བསྐྱེད།', 20.6), title: 'མིང་གསར་པ།' }; // renamed since
    value.sections[0].lessons = [combinedLesson];
    renderScreen({
      courseDraft: value,
      rewrittenTexts: [{
        id: 'c0-1',
        text: {
          title: 'སྐྱབས་འགྲོ་དང་སེམས་བསྐྱེད།', summary: 'ས།', keyPoints: ['ཀ'], mcq: [], reflection: ['ཁ'],
        },
      }],
    });
    const row = lessonRow('མིང་གསར་པ།');

    await user.click(within(row).getByRole('button', { name: /^More for/ }));
    await user.click(within(row).getByRole('button', { name: text(messages.reset) }));
    await user.click(within(row).getByRole('button', { name: text(messages.resetYes) }));

    expect(within(row).getByDisplayValue('སྐྱབས་འགྲོ་དང་སེམས་བསྐྱེད།')).not.toBeNull();
    await waitFor(() => expect(lastSaved()?.sections[0].lessons[0].keyPoints).toEqual(['ཀ']), { timeout: 2000 });
  });
});

describe('the course outline beside the screen', () => {
  // The page's place under the steps (CourseFromRecordingPage's ASIDE_ID).
  let slot: HTMLElement;
  beforeEach(() => {
    slot = document.createElement('div');
    slot.id = 'course-from-recording-aside';
    document.body.appendChild(slot);
  });
  afterEach(() => { slot.remove(); });

  it('lists the sections and their subsections, as the course will number them', () => {
    const value = draft();
    value.sections[0].lessons[1] = { ...value.sections[0].lessons[1], include: false };
    value.sections[1].lessons[0] = { ...value.sections[1].lessons[0], title: ' ' };
    renderScreen({ courseDraft: value });

    const outline = within(slot).getByRole('navigation', { name: text(messages.outlineLabel) });
    const entries = within(outline).getAllByRole('button').map((one) => one.textContent);
    expect(entries).toEqual([
      'Section 1ལེའུ་དང་པོ།', '1སྐྱབས་འགྲོ།', '–སེམས་བསྐྱེད།', // the switched-off one has no number
      'Section 2ལེའུ་གཉིས་པ།', `1${text(messages.outlineNoTitle)}`, // no title yet: marked as a problem
    ]);
    expect(outline.querySelectorAll('.recording-outline__problem')).toHaveLength(1);
  });

  it('opens a subsection from the outline, and marks the one open', async () => {
    const user = userEvent.setup();
    renderScreen();
    const outline = within(slot).getByRole('navigation', { name: text(messages.outlineLabel) });

    await user.click(within(outline).getByRole('button', { name: /བསྔོ་བ།/ }));

    expect(within(lessonRow('བསྔོ་བ།')).getByRole('button', { name: /^Unit 1 Listen/ })).not.toBeNull();
    expect(within(outline).getByRole('button', { name: /བསྔོ་བ།/ }).getAttribute('aria-current')).toBe('true');
  });

  it('isn’t shown where the page has no place for it', () => {
    slot.remove();
    renderScreen();
    expect(screen.queryByRole('navigation', { name: text(messages.outlineLabel) })).toBeNull();
  });
});
