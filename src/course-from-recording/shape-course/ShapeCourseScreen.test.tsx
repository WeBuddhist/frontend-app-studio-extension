import { IntlProvider } from '@edx/frontend-platform/i18n';
import {
  act, render, screen, waitFor, within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import * as api from '../data/api';
import ShapeCourseScreen from './ShapeCourseScreen';
import messages from './messages';

jest.mock('../data/api', () => ({
  ...jest.requireActual('../data/api'),
  saveCourseDraft: jest.fn(),
  buildCourse: jest.fn(),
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

const screenFor = (value: api.Job, onBuilt: jest.Mock, client: QueryClient) => (
  <IntlProvider locale="en">
    <QueryClientProvider client={client}>
      <ShapeCourseScreen job={value} onLinksExpired={onLinksExpired} onBuilt={onBuilt} onDraftChange={onDraftChange} />
    </QueryClientProvider>
  </IntlProvider>
);

const renderScreen = (changes: Partial<api.Job> = {}) => {
  const onBuilt = jest.fn();
  const client = new QueryClient();
  const { unmount, rerender } = render(screenFor({ ...job, ...changes }, onBuilt, client));
  return Object.assign(onBuilt, {
    unmount,
    // The page hands the screen a newer copy of the job, e.g. with fresh links.
    update: (more: Partial<api.Job>) => rerender(screenFor({ ...job, ...changes, ...more }, onBuilt, client)),
  });
};

const lessonRow = (title: string) => screen.getByDisplayValue(title).closest('li') as HTMLElement;
const lastSaved = () => mockedApi.saveCourseDraft.mock.calls[mockedApi.saveCourseDraft.mock.calls.length - 1][1];

beforeEach(() => {
  jest.resetAllMocks();
  mockedApi.saveCourseDraft.mockImplementation(async (_id, saved) => saved);
});

it('shows the sections and lessons, with their length and summary', () => {
  renderScreen();

  expect(screen.getByRole('heading', { name: text(messages.title) })).not.toBeNull();
  expect(screen.getByDisplayValue('ལེའུ་དང་པོ།')).not.toBeNull();
  expect(screen.getByText('Section 2')).not.toBeNull();
  expect(within(lessonRow('སེམས་བསྐྱེད།')).getByText('11 min')).not.toBeNull();
  expect(screen.getByText('སྐྱབས་འགྲོ།་གྱི་བསྡུས་དོན།')).not.toBeNull();
  expect(screen.getByText('3 lessons · 25 min of audio')).not.toBeNull();
});

it('saves a renamed lesson a moment after typing', async () => {
  const user = userEvent.setup();
  renderScreen();

  const title = screen.getByRole('textbox', { name: 'Title of lesson 2' });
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

  expect(screen.getByText('2 lessons · 21 min of audio')).not.toBeNull();
  await waitFor(() => expect(mockedApi.saveCourseDraft).toHaveBeenCalled(), { timeout: 2000 });
  expect(lastSaved().sections[1].lessons[0].include).toBe(false);
});

it('edits a lesson’s questions, key points and reflection questions', async () => {
  const user = userEvent.setup();
  renderScreen();

  await user.click(screen.getByRole('button', { name: 'Review the lesson “སྐྱབས་འགྲོ།”' }));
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

  await user.clear(screen.getByRole('textbox', { name: 'Title of lesson 1' }));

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
  mockedApi.saveCourseDraft.mockImplementation(async (_id, saved) => { order.push('save'); return saved; });
  mockedApi.buildCourse.mockImplementation(async () => {
    order.push('build');
    return { ...job, status: 'queued', courseApproved: true } as api.Job;
  });
  const onBuilt = renderScreen();

  await user.type(screen.getByRole('textbox', { name: 'Title of lesson 3' }), '།');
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

  await user.type(screen.getByRole('textbox', { name: 'Title of lesson 3' }), '།');
  unmount();

  expect(onDraftChange.mock.calls[0][0].sections[1].lessons[0].title).toBe('བསྔོ་བ།།');
  expect(lastSaved().sections[1].lessons[0].title).toBe('བསྔོ་བ།།'); // and sends it
});

describe('a save that fails', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const typeAndWait = async (milliseconds: number) => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await user.type(screen.getByRole('textbox', { name: 'Title of lesson 3' }), '།');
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

  expect(screen.getByRole('textbox', { name: 'Title of lesson 1' }).getAttribute('maxlength')).toBe('255');
  await user.click(screen.getByRole('button', { name: 'Review the lesson “སྐྱབས་འགྲོ།”' }));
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
  expect(screen.getByRole('textbox', { name: 'Title of lesson 1' }).matches(':disabled')).toBe(true);
  expect(screen.getByLabelText(text(messages.approved))).toHaveProperty('disabled', true);
});

describe('a course that already has sections', () => {
  const courseContext = { courseName: 'Demo', sections: [{ title: 'ཀ', lessons: [] }, { title: 'ཁ', lessons: [] }] };

  it('numbers the new sections after them, and says so', () => {
    renderScreen({ courseContext });

    expect(screen.getByText('Section 3')).not.toBeNull();
    expect(screen.getByText('Section 4')).not.toBeNull();
    expect(screen.getByText('This course already has 2 sections. These are added after them.')).not.toBeNull();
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

  it('says how many sections SherabAI made, and merges them into one titled with the course title', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderScreen();
    expect(screen.getByText('SherabAI split this recording into 2 sections by theme.')).not.toBeNull();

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
    expect(screen.getByText('One section can hold at most 50 lessons. Switch some off to make it one section.')).not.toBeNull();
  });

  it('isn’t offered when SherabAI made one section', () => {
    renderScreen({ courseDraft: { ...draft(), sections: [draft().sections[0]] } });
    expect(screen.queryByRole('switch', { name: text(messages.oneSection) })).toBeNull();
  });
});

describe('practice questions', () => {
  const openLesson = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('button', { name: 'Review the lesson “སྐྱབས་འགྲོ།”' }));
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
  await user.click(screen.getByRole('button', { name: 'Review the lesson “སྐྱབས་འགྲོ།”' }));
  const row = lessonRow('སྐྱབས་འགྲོ།');

  // In the course's order, each holding its own part of the lesson.
  expect(within(row).getAllByRole('heading', { level: 3 }).map((heading) => heading.firstChild?.textContent)).toEqual([
    'Listen page', 'Key points page', 'Check page', 'Reflect page',
  ]);
  const page = (name: string) => within(row).getByRole('region', { name: new RegExp(`^${name}`) });
  expect(within(page('Listen page')).getByRole('button', { name: text(messages.showTranscript) })).not.toBeNull();
  expect(within(page('Key points page')).getByRole('textbox', { name: text(messages.mainContent) })).not.toBeNull();
  expect(within(page('Key points page')).getByRole('textbox', { name: 'Key point 1' })).not.toBeNull();
  expect(within(page('Check page')).getByRole('textbox', { name: 'Question 1' })).not.toBeNull();
  expect(within(page('Reflect page')).getByRole('textbox', { name: 'Reflection question 1' })).not.toBeNull();
  expect(within(row).queryByText(text(messages.unitLeftOut))).toBeNull();

  // With no reflection questions, the Reflect page won't be written.
  await user.click(within(page('Reflect page')).getByRole('button', { name: 'Remove Reflection question 1' }));
  expect(within(page('Reflect page')).getByText(text(messages.unitLeftOut))).not.toBeNull();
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
    await user.click(screen.getByRole('button', { name: 'Review the lesson “སྐྱབས་འགྲོ།”' }));
    return lessonRow('སྐྱབས་འགྲོ།');
  };

  it('moves a key point from the keyboard, saying where it went', async () => {
    const user = userEvent.setup();
    renderScreen();
    const row = await openFirst(user);
    expect(within(row).getByRole('button', { name: 'Drag question 1 to reorder' })).not.toBeNull();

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
    await user.click(screen.getByRole('button', { name: 'Review the lesson “སྐྱབས་འགྲོ།”' }));
    const row = lessonRow('སྐྱབས་འགྲོ།');

    // Unchanged: nothing to reset.
    const reset = await within(row).findByRole('button', { name: text(messages.reset) });
    expect(reset).toHaveProperty('disabled', true);
    expect(global.fetch).toHaveBeenCalledWith(SUGGESTION_URL);

    await user.type(within(row).getByRole('textbox', { name: 'Title of lesson 1' }), 'ཆེན་པོ།');
    await user.click(within(row).getByRole('button', { name: 'Remove Key point 1' }));
    await user.click(within(row).getByRole('checkbox'));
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
    await user.click(screen.getByRole('button', { name: 'Review the lesson “སྐྱབས་འགྲོ།”' }));
    const row = lessonRow('སྐྱབས་འགྲོ།');
    await within(row).findByRole('button', { name: text(messages.reset) });

    await user.type(within(row).getByRole('textbox', { name: 'Title of lesson 1' }), 'ཆེན་པོ།');
    await user.click(within(row).getByRole('button', { name: text(messages.reset) }));
    await user.click(within(row).getByRole('button', { name: text(messages.resetCancel) }));

    expect(within(row).getByDisplayValue('སྐྱབས་འགྲོ།ཆེན་པོ།')).not.toBeNull();
  });

  it('isn’t offered without the suggestion', async () => {
    const user = userEvent.setup();
    renderScreen();
    await user.click(screen.getByRole('button', { name: 'Review the lesson “སྐྱབས་འགྲོ།”' }));
    expect(within(lessonRow('སྐྱབས་འགྲོ།')).queryByRole('button', { name: text(messages.reset) })).toBeNull();
  });
});

describe('listening to a lesson', () => {
  const CLEAN_URL = 'https://s3.example/clean.flac';
  const listening = (lessons: api.DraftLesson[]) => {
    const value = draft();
    value.sections[0].lessons = lessons;
    return { courseDraft: value, downloads: { clean: CLEAN_URL } };
  };
  const second = { ...lesson('s1-l2', 'སེམས་བསྐྱེད།', 2), start: 600, end: 720 };

  beforeEach(() => {
    jest.spyOn(window.HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  });

  it('plays the lesson’s part of the recording and stops at its end', async () => {
    const user = userEvent.setup();
    const pause = jest.spyOn(window.HTMLMediaElement.prototype, 'pause').mockImplementation(function stop(this: HTMLMediaElement) {
      this.dispatchEvent(new Event('pause'));
    });
    renderScreen(listening([lesson('s1-l1', 'སྐྱབས་འགྲོ།', 9.4), second]));
    const audio = document.querySelector('audio') as HTMLAudioElement;
    expect(audio.getAttribute('src')).toBe(CLEAN_URL);

    // The button shows how long the lesson is…
    const button = screen.getByRole('button', { name: 'Listen to “སེམས་བསྐྱེད།”, 2 min' });
    expect(button.textContent).toBe('2 min');
    await user.click(button);
    expect(audio.currentTime).toBe(600);
    expect(window.HTMLMediaElement.prototype.play).toHaveBeenCalled();

    // …and, while it plays, how long is left.
    const row = lessonRow('སེམས་བསྐྱེད།');
    expect(within(row).getByRole('button', { name: 'Stop “སེམས་བསྐྱེད།”, 2:00 left' })).not.toBeNull();
    audio.currentTime = 700;
    act(() => { audio.dispatchEvent(new Event('timeupdate')); });
    expect(pause).not.toHaveBeenCalled();
    expect(within(row).getByText('0:20 left')).not.toBeNull();

    audio.currentTime = 720.2;
    act(() => { audio.dispatchEvent(new Event('timeupdate')); });
    expect(pause).toHaveBeenCalled();
    expect(within(row).getByRole('button', { name: 'Listen to “སེམས་བསྐྱེད།”, 2 min' })).not.toBeNull();
  });

  it('explains what it plays when pointed at', async () => {
    const user = userEvent.setup();
    renderScreen(listening([second]));
    await user.hover(screen.getByRole('button', { name: /^Listen to “སེམས་བསྐྱེད།”/ }));
    expect(await screen.findByText(text(messages.listenTip))).not.toBeNull();
  });

  it('gets a fresh link when the old one has expired, and plays the lesson again', async () => {
    const user = userEvent.setup();
    const { update } = renderScreen(listening([second]));
    const audio = document.querySelector('audio') as HTMLAudioElement;

    await user.click(screen.getByRole('button', { name: /^Listen to “སེམས་བསྐྱེད།”/ }));
    act(() => { audio.dispatchEvent(new Event('error')); });
    expect(onLinksExpired).toHaveBeenCalledTimes(1);

    const play = window.HTMLMediaElement.prototype.play as jest.Mock;
    play.mockClear();
    audio.currentTime = 0;
    update({ downloads: { clean: 'https://s3.example/clean.flac?fresh' } });

    await waitFor(() => expect(play).toHaveBeenCalled());
    expect(audio.currentTime).toBe(600);
  });

  it('has no play buttons without the cleaned recording', () => {
    renderScreen();
    expect(screen.queryByRole('button', { name: /^Listen to/ })).toBeNull();
    expect(document.querySelector('audio')).toBeNull();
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
    renderScreen({
      courseDraft: value,
      downloads: { transcriptJson: TRANSCRIPT_URL },
      transcriptEdits: { 2: 'ག་ང་ཅ།' },
    });
    // Not loaded until it is asked for.
    expect(global.fetch).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Review the lesson “སྐྱབས་འགྲོ།”' }));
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

  it('plays from a line’s time and marks the line being heard', async () => {
    jest.spyOn(window.HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const user = userEvent.setup();
    const value = draft();
    value.sections[0].lessons[0] = {
      ...value.sections[0].lessons[0], firstLine: 0, lastLine: 2, start: 0, end: 53,
    };
    renderScreen({ courseDraft: value, downloads: { transcriptJson: TRANSCRIPT_URL, clean: 'https://s3.example/clean.flac' } });
    await user.click(screen.getByRole('button', { name: 'Review the lesson “སྐྱབས་འགྲོ།”' }));
    const row = lessonRow('སྐྱབས་འགྲོ།');
    await user.click(within(row).getByRole('button', { name: text(messages.showTranscript) }));
    await within(row).findByText('ཀ་ཁ།');
    const audio = document.querySelector('audio') as HTMLAudioElement;

    await user.click(within(row).getByRole('button', { name: 'Play from 0:49' }));
    expect(audio.currentTime).toBe(49);
    expect(window.HTMLMediaElement.prototype.play).toHaveBeenCalled();
    const marked = () => row.querySelector('[aria-current="true"]')?.textContent;
    expect(marked()).toContain('ག་ང།');
    // Still the lesson's end it stops at.
    expect(within(row).getByText('0:04 left')).not.toBeNull();

    audio.currentTime = 10;
    act(() => { audio.dispatchEvent(new Event('timeupdate')); });
    expect(marked()).toContain('Translator');
  });

  it('says so when the transcript can’t be loaded', async () => {
    const user = userEvent.setup();
    renderScreen();
    await user.click(screen.getByRole('button', { name: 'Review the lesson “སྐྱབས་འགྲོ།”' }));
    const row = lessonRow('སྐྱབས་འགྲོ།');
    await user.click(within(row).getByRole('button', { name: text(messages.showTranscript) }));
    expect(within(row).getByText(text(messages.transcriptError))).not.toBeNull();
  });
});
