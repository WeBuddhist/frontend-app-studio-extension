import { mergeConfig } from '@edx/frontend-platform';
import { IntlProvider } from '@edx/frontend-platform/i18n';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act, render, screen, waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { CourseHeaderContext } from '../course-header';
import * as api from './data/api';
import CourseFromRecordingPage from './CourseFromRecordingPage';
import failedMessages from './failed/messages';
import messages from './messages';
import progressMessages from './progress/messages';
import readyMessages from './course-ready/messages';
import shapeMessages from './shape-course/messages';
import startOverMessages from './start-over/messages';
import tagMessages from './tag-voices/messages';
import transcriptMessages from './transcript/messages';
import uploadMessages from './upload/messages';

jest.mock('./data/api', () => ({
  ...jest.requireActual('./data/api'),
  getLatestJob: jest.fn(),
  retryJob: jest.fn(),
  startOver: jest.fn(),
  reuseRecording: jest.fn(),
  saveCourseDraft: jest.fn(),
}));

const mockedApi = api as jest.Mocked<typeof api>;

const text = (message: { defaultMessage?: string }) => message.defaultMessage as string;

const COURSE_ID = 'course-v1:Sherab+tspc12+2026';

// What the page puts in Studio's header (the app's setter).
const setHeaderCourse = jest.fn();

const renderAt = (path: string) => render(
  <CourseHeaderContext.Provider value={setHeaderCourse}>
    <IntlProvider locale="en">
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/course-from-recording/:courseId" element={<CourseFromRecordingPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </IntlProvider>
  </CourseHeaderContext.Provider>,
);

const COURSE_NAME = 'Introduction to the Middle Way';

// Studio's answer: the latest job, the course's name, and its upload limit.
const latest = (job: api.Job | null, courseName: string | null = COURSE_NAME) => ({
  job, courseName, maxUploadMb: 2048,
});

beforeEach(() => jest.resetAllMocks());

it('opens the upload screen for a course with no recording yet', async () => {
  mockedApi.getLatestJob.mockResolvedValue(latest(null));

  renderAt(`/course-from-recording/${COURSE_ID}`);

  expect(screen.getByRole('heading', { name: messages.title.defaultMessage })).not.toBeNull();
  expect(await screen.findByRole('heading', { name: uploadMessages.title.defaultMessage })).not.toBeNull();
  // The course is named in Studio's header, not on the page.
  expect(setHeaderCourse).toHaveBeenLastCalledWith({ id: COURSE_ID, title: COURSE_NAME });
  expect(screen.queryByText(COURSE_NAME)).toBeNull();
  expect(mockedApi.getLatestJob).toHaveBeenCalledWith(COURSE_ID);
});

it("names the course by its id in the header when Studio couldn't read its name", async () => {
  mockedApi.getLatestJob.mockResolvedValue(latest(null, null));

  renderAt(`/course-from-recording/${COURSE_ID}`);

  await waitFor(() => expect(setHeaderCourse).toHaveBeenLastCalledWith({ id: COURSE_ID, title: COURSE_ID }));
});

const runningJob = (changes: Partial<api.Job> = {}) => ({
  id: 'job-1',
  status: 'transcribing',
  statusLabel: 'Transcribing',
  progress: 40,
  error: '',
  speakerLabels: {},
  originalFilename: 'Day 1.mp3',
  created: '2026-11-03T08:00:00Z',
  details: { teacher: 'Geshe Tenzin', multipleSpeakers: false, teacherLanguage: 'bo' },
  ...changes,
} as api.Job);

it('shows the progress of a recording being processed', async () => {
  mockedApi.getLatestJob.mockResolvedValue(latest(runningJob()));

  renderAt(`/course-from-recording/${COURSE_ID}`);

  expect(await screen.findByRole('heading', { name: progressMessages.transcribeTitle.defaultMessage })).not.toBeNull();
  expect(screen.getByText('40%')).not.toBeNull();
  expect(document.querySelector('[aria-current="step"]')?.textContent).toContain(messages.stepTranscribe.defaultMessage);
  expect(screen.queryByRole('heading', { name: uploadMessages.title.defaultMessage })).toBeNull();
});

describe('checking for progress', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('asks Studio again every few seconds while the service is working', async () => {
    mockedApi.getLatestJob
      .mockResolvedValueOnce(latest(runningJob({ progress: 40 })))
      .mockResolvedValueOnce(latest(runningJob({ progress: 70 })));
    renderAt(`/course-from-recording/${COURSE_ID}`);
    expect(await screen.findByText('40%')).not.toBeNull();

    await act(async () => { jest.advanceTimersByTime(5000); });

    expect(await screen.findByText('70%')).not.toBeNull();
  });

  it('stops asking while it waits for the author', async () => {
    mockedApi.getLatestJob.mockResolvedValue(latest(runningJob({
      status: 'needs_speaker_labels',
      statusLabel: 'Waiting for you to tag the voices',
      speakerGroups: [{ group: '1', minutes: 90, samples: ['https://s3.example/1-a.mp3'] }],
      details: { teacher: 'T', multipleSpeakers: true, teacherLanguage: 'bo' },
    })));
    renderAt(`/course-from-recording/${COURSE_ID}`);
    expect(await screen.findByRole('heading', { name: tagMessages.title.defaultMessage })).not.toBeNull();

    await act(async () => { jest.advanceTimersByTime(30000); });

    expect(mockedApi.getLatestJob).toHaveBeenCalledTimes(1);
  });
});

it('shows a finished transcript', async () => {
  mockedApi.getLatestJob.mockResolvedValue(latest(runningJob({ status: 'transcript_ready', statusLabel: 'Transcript ready' })));

  renderAt(`/course-from-recording/${COURSE_ID}`);

  expect(await screen.findByRole('heading', { name: text(transcriptMessages.title) })).not.toBeNull();
});

it('shows Studio’s reason when the tool cannot open', async () => {
  mockedApi.getLatestJob.mockRejectedValue({ response: { data: { error: 'The recording tool is not set up on this server.' } } });

  renderAt(`/course-from-recording/${COURSE_ID}`);

  expect(await screen.findByText('The recording tool is not set up on this server.')).not.toBeNull();
});

describe('a failed recording', () => {
  const failed = runningJob({ status: 'failed', statusLabel: 'Failed', error: 'Monlam timed out' });

  it('says what went wrong', async () => {
    mockedApi.getLatestJob.mockResolvedValue(latest(failed));

    renderAt(`/course-from-recording/${COURSE_ID}`);

    expect(await screen.findByText('Monlam timed out')).not.toBeNull();
    expect(screen.getByText('Day 1.mp3')).not.toBeNull();
  });

  it('can be tried again', async () => {
    const user = userEvent.setup();
    mockedApi.getLatestJob.mockResolvedValue(latest(failed));
    mockedApi.retryJob.mockResolvedValue({ ...failed, status: 'queued', progress: 0 });
    renderAt(`/course-from-recording/${COURSE_ID}`);

    await user.click(await screen.findByRole('button', { name: failedMessages.retry.defaultMessage }));

    expect(mockedApi.retryJob).toHaveBeenCalledWith('job-1');
    expect(await screen.findByRole('heading', { name: progressMessages.queuedTitle.defaultMessage })).not.toBeNull();
  });

  it('can be replaced by another recording, once the author confirms', async () => {
    const user = userEvent.setup();
    mockedApi.getLatestJob.mockResolvedValue(latest(failed));
    mockedApi.startOver.mockResolvedValue({ ...failed, status: 'cancelled', recordingKept: false });
    renderAt(`/course-from-recording/${COURSE_ID}`);

    await user.click(await screen.findByRole('button', { name: failedMessages.uploadAnother.defaultMessage }));
    // The confirmation opens with "a different recording" chosen.
    expect((screen.getByLabelText(text(startOverMessages.differentRecording)) as HTMLInputElement).checked).toBe(true);
    await user.click(screen.getByRole('button', { name: text(startOverMessages.confirm) }));

    expect(mockedApi.startOver).toHaveBeenCalledWith('job-1', false);
    expect(await screen.findByRole('heading', { name: uploadMessages.title.defaultMessage })).not.toBeNull();
    expect(mockedApi.retryJob).not.toHaveBeenCalled();
  });
});

it('the step bar follows the answer to how many people speak', async () => {
  const user = userEvent.setup();
  mockedApi.getLatestJob.mockResolvedValue(latest(null));
  renderAt(`/course-from-recording/${COURSE_ID}`);
  const stepNames = () => [...document.querySelectorAll('.recording-steps__name')].map((name) => name.textContent);

  expect(await screen.findByRole('heading', { name: uploadMessages.title.defaultMessage })).not.toBeNull();
  expect(stepNames()).not.toContain(messages.stepFindSpeakers.defaultMessage);

  // The question comes once there is a recording. (jsdom has no object URLs, which its player needs.)
  URL.createObjectURL = jest.fn(() => 'blob:recording');
  URL.revokeObjectURL = jest.fn();
  await user.upload(screen.getByTestId('recording-file-input'), new File(['audio'], 'Day 1.mp3', { type: 'audio/mpeg' }));
  await user.click(screen.getByLabelText(uploadMessages.multipleSpeakers.defaultMessage as string));
  expect(stepNames()).toContain(messages.stepFindSpeakers.defaultMessage);
});

describe('starting over', () => {
  const transcribed = runningJob({
    status: 'transcript_ready',
    statusLabel: 'Transcript ready',
    transcribedMinutes: 41.6,
    downloads: { clean: 'https://s3.example/clean.flac', transcript: 'https://s3.example/transcript.txt' },
    details: {
      teacher: 'Geshe Tenzin', multipleSpeakers: false, teacherLanguage: 'bo', text: 'Bodhicaryavatara', year: 2024,
    },
    fileSize: 52428800,
  });

  const openConfirmation = async (user: ReturnType<typeof userEvent.setup>) => {
    // Start over is in the ⋯ menu beside the course name.
    await user.click(await screen.findByRole('button', { name: text(messages.moreActions) }));
    await user.click(screen.getByRole('button', { name: text(startOverMessages.startOver) }));
    return screen.getByRole('region', { name: text(startOverMessages.title) });
  };

  it('is offered on every step after the upload, but not on the upload itself', async () => {
    mockedApi.getLatestJob.mockResolvedValue(latest(runningJob()));
    renderAt(`/course-from-recording/${COURSE_ID}`);
    expect(await screen.findByRole('button', { name: text(messages.moreActions) })).not.toBeNull();
  });

  it('is not offered before there is a recording', async () => {
    mockedApi.getLatestJob.mockResolvedValue(latest(null));
    renderAt(`/course-from-recording/${COURSE_ID}`);
    expect(await screen.findByRole('heading', { name: uploadMessages.title.defaultMessage })).not.toBeNull();
    expect(screen.queryByRole('button', { name: text(messages.moreActions) })).toBeNull();
  });

  it('says what is deleted, and that transcribing again is paid for again', async () => {
    const user = userEvent.setup();
    mockedApi.getLatestJob.mockResolvedValue(latest(transcribed));
    renderAt(`/course-from-recording/${COURSE_ID}`);

    const confirmation = await openConfirmation(user);

    const deleted = () => [...confirmation.querySelectorAll('li')].map((item) => item.textContent);
    expect(deleted()).toEqual([text(startOverMessages.cleanAudio), text(startOverMessages.transcript)]);
    expect(confirmation.textContent).toContain('42 minutes of this recording were already transcribed.');
    expect((screen.getByLabelText(text(startOverMessages.keepRecording)) as HTMLInputElement).checked).toBe(true);

    await user.click(screen.getByLabelText(text(startOverMessages.differentRecording)));
    expect(deleted()).toContain(text(startOverMessages.recording));
  });

  it('changes nothing when cancelled', async () => {
    const user = userEvent.setup();
    mockedApi.getLatestJob.mockResolvedValue(latest(transcribed));
    renderAt(`/course-from-recording/${COURSE_ID}`);

    await openConfirmation(user);
    await user.click(screen.getByRole('button', { name: text(startOverMessages.cancel) }));

    expect(screen.getByRole('heading', { name: text(transcriptMessages.title) })).not.toBeNull();
    expect(mockedApi.startOver).not.toHaveBeenCalled();
  });

  it('keeps the recording, fills in the details again, and starts without uploading', async () => {
    const user = userEvent.setup();
    const cancelled = { ...transcribed, status: 'cancelled', recordingKept: true } as api.Job;
    mockedApi.getLatestJob.mockResolvedValue(latest(transcribed));
    mockedApi.startOver.mockResolvedValue(cancelled);
    mockedApi.reuseRecording.mockResolvedValue(runningJob({ id: 'job-2', status: 'queued', progress: 0 }));
    renderAt(`/course-from-recording/${COURSE_ID}`);

    await openConfirmation(user);
    await user.click(screen.getByRole('button', { name: text(startOverMessages.confirm) }));

    expect(mockedApi.startOver).toHaveBeenCalledWith('job-1', true);
    expect(await screen.findByText(text(uploadMessages.startedOverKept))).not.toBeNull();
    expect(screen.getByText('Day 1.mp3')).not.toBeNull();
    expect((screen.getByLabelText(text(uploadMessages.teacherLabel)) as HTMLInputElement).value).toBe('Geshe Tenzin');
    expect((screen.getByLabelText(/^Year/) as HTMLInputElement).value).toBe('2024');
    expect((screen.getByLabelText(text(uploadMessages.languageTibetan)) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText(text(uploadMessages.oneSpeaker)) as HTMLInputElement).checked).toBe(true);

    await user.click(screen.getByRole('button', { name: text(uploadMessages.submitKept) }));

    expect(mockedApi.reuseRecording).toHaveBeenCalledWith('job-1', expect.objectContaining({
      teacher: 'Geshe Tenzin', multipleSpeakers: false, teacherLanguage: 'bo', year: 2024,
    }), undefined); // no prayer texts with one speaker
    expect(await screen.findByRole('heading', { name: progressMessages.queuedTitle.defaultMessage })).not.toBeNull();
  });

  it('can still switch to a different recording after keeping it', async () => {
    const user = userEvent.setup();
    const kept = { ...transcribed, status: 'cancelled', recordingKept: true } as api.Job;
    mockedApi.getLatestJob.mockResolvedValue(latest(kept));
    mockedApi.startOver.mockResolvedValue({ ...kept, recordingKept: false });
    renderAt(`/course-from-recording/${COURSE_ID}`);

    await user.click(await screen.findByRole('button', { name: text(uploadMessages.useDifferentRecording) }));
    // It is deleted for good, so the author is asked first.
    expect(mockedApi.startOver).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: text(uploadMessages.discardConfirm) }));

    expect(mockedApi.startOver).toHaveBeenCalledWith('job-1', false);
    expect(await screen.findByText(text(uploadMessages.startedOver))).not.toBeNull();
    expect(screen.getByTestId('recording-file-input')).not.toBeNull();
    expect(screen.queryByText('Day 1.mp3')).toBeNull();
    // The details are still filled in.
    expect((screen.getByLabelText(text(uploadMessages.teacherLabel)) as HTMLInputElement).value).toBe('Geshe Tenzin');
  });

  it('shows Studio’s reason when it does not work', async () => {
    const user = userEvent.setup();
    mockedApi.getLatestJob.mockResolvedValue(latest(transcribed));
    mockedApi.startOver.mockRejectedValue({ response: { data: { error: 'The files could not all be deleted.' } } });
    renderAt(`/course-from-recording/${COURSE_ID}`);

    await openConfirmation(user);
    await user.click(screen.getByRole('button', { name: text(startOverMessages.confirm) }));

    expect(await screen.findByText('The files could not all be deleted.')).not.toBeNull();
  });
});

describe('the course', () => {
  const courseDraft = {
    version: 1,
    courseTitle: 'སྤྱོད་འཇུག',
    sections: [{
      id: 's1',
      title: 'ལེའུ་དང་པོ།',
      lessons: [{
        id: 's1-l1',
        title: 'སྐྱབས་འགྲོ།',
        include: true,
        firstLine: 0,
        lastLine: 3,
        start: 0,
        end: 600,
        minutes: 10,
        summary: '',
        keyPoints: [],
        mcq: [],
        reflection: [],
      }],
    }],
  };

  it('opens the suggested course for the author to shape', async () => {
    mockedApi.getLatestJob.mockResolvedValue(latest(runningJob({ status: 'course_draft_ready', courseDraft })));
    renderAt(`/course-from-recording/${COURSE_ID}`);

    expect(await screen.findByRole('heading', { name: text(shapeMessages.title) })).not.toBeNull();
    expect(screen.getByDisplayValue('སྐྱབས་འགྲོ།')).not.toBeNull();
    expect(document.querySelector('[aria-current="step"]')?.textContent).toContain(text(messages.stepShape));
  });

  it('keeps the author’s changes when they look at Start over and come back', async () => {
    const user = userEvent.setup();
    mockedApi.saveCourseDraft.mockImplementation(async (_id, saved, revision = 0) => (
      { courseDraft: saved, draftRevision: revision + 1 }
    ));
    mockedApi.getLatestJob.mockResolvedValue(latest(runningJob({ status: 'course_draft_ready', courseDraft })));
    renderAt(`/course-from-recording/${COURSE_ID}`);

    await user.type(await screen.findByDisplayValue('སྐྱབས་འགྲོ།'), 'ཆེན་པོ།');
    await user.click(screen.getByRole('button', { name: text(messages.moreActions) }));
    await user.click(screen.getByRole('button', { name: text(startOverMessages.startOver) }));
    await user.click(screen.getByRole('button', { name: text(startOverMessages.cancel) }));

    expect(screen.getByDisplayValue('སྐྱབས་འགྲོ།ཆེན་པོ།')).not.toBeNull();
    // The change was sent as the screen closed.
    expect(mockedApi.saveCourseDraft.mock.calls[0][1].sections[0].lessons[0].title).toBe('སྐྱབས་འགྲོ།ཆེན་པོ།');
  });

  const finished = () => runningJob({
    status: 'course_ready', courseDraft, courseApproved: true, courseSections: ['block-v1:s1'],
  });

  it('shows the finished draft course, without Start over', async () => {
    mockedApi.getLatestJob.mockResolvedValue(latest(finished()));
    renderAt(`/course-from-recording/${COURSE_ID}`);

    expect(await screen.findByRole('heading', { name: text(readyMessages.title) })).not.toBeNull();
    expect(screen.queryByRole('button', { name: text(messages.moreActions) })).toBeNull();
    expect(document.querySelector('[aria-current="step"]')?.textContent).toContain(text(messages.stepDone));
  });

  it('adds another recording from the finished course, with an empty form', async () => {
    const user = userEvent.setup();
    mockedApi.getLatestJob.mockResolvedValue(latest(finished()));
    renderAt(`/course-from-recording/${COURSE_ID}`);

    await user.click(await screen.findByRole('button', { name: text(readyMessages.addAnother) }));

    expect(screen.getByRole('heading', { name: text(uploadMessages.title) })).not.toBeNull();
    expect(screen.queryByDisplayValue('Geshe Tenzin')).toBeNull(); // not filled in from the last recording
    const step = document.querySelector('[aria-current="step"]')?.textContent;
    expect(step).toContain(text(messages.stepUpload));
    expect(step).not.toContain(text(messages.stepDone)); // its steps start again
    expect(screen.queryByRole('button', { name: text(messages.moreActions) })).toBeNull();
  });

  it('opens the upload form when the finished course’s sections have all been deleted since', async () => {
    mockedApi.getLatestJob.mockResolvedValue(latest({ ...finished(), sectionNumbers: [null] }));
    renderAt(`/course-from-recording/${COURSE_ID}`);

    expect(await screen.findByRole('heading', { name: text(uploadMessages.title) })).not.toBeNull();
    expect(screen.queryByRole('heading', { name: text(readyMessages.title) })).toBeNull();
    expect(screen.queryByDisplayValue('Geshe Tenzin')).toBeNull();
  });

  it('still shows the finished course while some of its sections are there', async () => {
    mockedApi.getLatestJob.mockResolvedValue(latest({ ...finished(), sectionNumbers: [2] }));
    renderAt(`/course-from-recording/${COURSE_ID}`);
    expect(await screen.findByRole('heading', { name: text(readyMessages.title) })).not.toBeNull();
  });

  it('opens the upload form from Studio’s “Add a teaching recording” link', async () => {
    mockedApi.getLatestJob.mockResolvedValue(latest(finished()));
    renderAt(`/course-from-recording/${COURSE_ID}?add=1`);
    expect(await screen.findByRole('heading', { name: text(uploadMessages.title) })).not.toBeNull();
  });

  describe('when the link is opened while a recording is still on its way in', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('keeps showing that recording once it fails, not an empty form', async () => {
      mockedApi.getLatestJob
        .mockResolvedValueOnce(latest(runningJob()))
        .mockResolvedValueOnce(latest(runningJob({ status: 'failed', statusLabel: 'Failed', error: 'Monlam is down.' })));
      renderAt(`/course-from-recording/${COURSE_ID}?add=1`);
      expect(await screen.findByText('40%')).not.toBeNull();

      await act(async () => { jest.advanceTimersByTime(5000); });

      expect(await screen.findByText(/Monlam is down\./)).not.toBeNull();
      expect(screen.queryByRole('heading', { name: text(uploadMessages.title) })).toBeNull();
    });

    it('keeps showing that recording once it is in the course', async () => {
      mockedApi.getLatestJob
        .mockResolvedValueOnce(latest(runningJob({ status: 'writing_course', statusLabel: 'Adding the course' })))
        .mockResolvedValueOnce(latest(finished()));
      renderAt(`/course-from-recording/${COURSE_ID}?add=1`);
      expect(await screen.findByRole('heading', { name: text(progressMessages.buildTitle) })).not.toBeNull();

      await act(async () => { jest.advanceTimersByTime(5000); });

      expect(await screen.findByRole('heading', { name: text(readyMessages.title) })).not.toBeNull();
      expect(screen.queryByRole('heading', { name: text(uploadMessages.title) })).toBeNull();
    });
  });

  it('shows a recording still on its way into the course instead of a new form', async () => {
    mockedApi.getLatestJob.mockResolvedValue(latest(runningJob()));
    renderAt(`/course-from-recording/${COURSE_ID}?add=1`);

    expect(await screen.findByRole('heading', { name: text(progressMessages.transcribeTitle) })).not.toBeNull();
    expect(screen.queryByRole('heading', { name: text(uploadMessages.title) })).toBeNull();
  });

  it('keeps checking while the course is suggested or built', async () => {
    mockedApi.getLatestJob.mockResolvedValue(latest(runningJob({ status: 'suggesting', progress: 30 })));
    renderAt(`/course-from-recording/${COURSE_ID}`);
    expect(await screen.findByRole('heading', { name: text(progressMessages.suggestTitle) })).not.toBeNull();
  });
});

describe('the tab title', () => {
  it.each([
    [{ status: 'finding_speakers', progress: 42 }, '42% Find voices | Example Academy'],
    [{ status: 'finding_speakers', progress: 0 }, 'Find voices | Example Academy'],
    [{ status: 'finding_speakers', progress: 100 }, 'Find voices | Example Academy'],
    [{ status: 'queued', progress: 0 }, 'Waiting | Example Academy'],
    [{ status: 'needs_speaker_labels', progress: 100 }, 'Your turn: Tag voices | Example Academy'],
    [{ status: 'failed', progress: 30 }, 'Stopped | Example Academy'],
    [{ status: 'course_ready', progress: 100 }, 'Draft course ready | Example Academy'],
  ])('says how the recording is doing: %o', async (changes, title) => {
    mergeConfig({ SITE_NAME: 'Example Academy' });
    const value = runningJob(changes as Partial<api.Job>);
    mockedApi.getLatestJob.mockResolvedValue(latest({
      ...value, details: { ...value.details, multipleSpeakers: true }, speakerGroups: [], courseSections: ['s1'], courseDraft: {},
    }));

    renderAt(`/course-from-recording/${COURSE_ID}`);

    await waitFor(() => expect(document.title).toBe(title));
  });

  it('is left alone on the upload screen', async () => {
    document.title = 'Course Authoring';
    mockedApi.getLatestJob.mockResolvedValue(latest(null));
    renderAt(`/course-from-recording/${COURSE_ID}`);

    expect(await screen.findByRole('heading', { name: text(uploadMessages.title) })).not.toBeNull();
    expect(document.title).toBe('Course Authoring');
  });
});

it('keeps asking while the tab is in the background, less often', async () => {
  jest.useFakeTimers();
  const hidden = jest.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  mockedApi.getLatestJob.mockResolvedValue(latest(runningJob({ status: 'finding_speakers', progress: 20 })));
  renderAt(`/course-from-recording/${COURSE_ID}`);
  await act(async () => { await jest.advanceTimersByTimeAsync(0); });
  expect(mockedApi.getLatestJob).toHaveBeenCalledTimes(1);

  await act(async () => { await jest.advanceTimersByTimeAsync(14000); });
  expect(mockedApi.getLatestJob).toHaveBeenCalledTimes(1);
  await act(async () => { await jest.advanceTimersByTimeAsync(2000); });
  expect(mockedApi.getLatestJob).toHaveBeenCalledTimes(2);

  hidden.mockRestore();
  jest.useRealTimers();
});
