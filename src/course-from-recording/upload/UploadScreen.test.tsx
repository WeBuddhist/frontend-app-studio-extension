import { IntlProvider } from '@edx/frontend-platform/i18n';
import {
  act, createEvent, fireEvent, render, screen, waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import * as api from '../data/api';
import UploadScreen from './UploadScreen';
import messages from './messages';

jest.mock('../data/api', () => ({
  ...jest.requireActual('../data/api'),
  createJob: jest.fn(),
  uploadFile: jest.fn(),
  startJob: jest.fn(),
  reuseRecording: jest.fn(),
}));

const mockedApi = api as jest.Mocked<typeof api>;

const COURSE_ID = 'course-v1:Sherab+tspc12+2026';
const UPLOAD = { method: 'PUT', url: 'https://s3.example/signed', headers: { 'Content-Type': 'audio/mpeg' } };

const recording = (name = 'Day 1 - Morning.mp3', type = 'audio/mpeg') => new File(['audio'], name, { type });

const renderScreen = (previous: api.Job | null = null) => {
  const onStarted = jest.fn();
  render(
    <IntlProvider locale="en">
      <UploadScreen courseId={COURSE_ID} maxUploadMb={1024} onStarted={onStarted} previous={previous} />
    </IntlProvider>,
  );
  return onStarted;
};

const prayerFile = (name = 'Heart Sutra.txt', size = 10) => new File(['ཀ'.repeat(size)], name, { type: 'text/plain' });

const text = (message: { defaultMessage?: string }) => message.defaultMessage as string;

const chooseRecording = (user: ReturnType<typeof userEvent.setup>, ...args: Parameters<typeof recording>) => (
  user.upload(screen.getByTestId('recording-file-input'), recording(...args))
);

const fillIn = async (user: ReturnType<typeof userEvent.setup>, { speakers = 'one', language = 'bo' } = {}) => {
  await user.upload(screen.getByTestId('recording-file-input'), recording());
  await user.type(screen.getByLabelText(text(messages.teacherLabel)), 'Geshe Tenzin');
  await user.click(screen.getByLabelText(text(speakers === 'one' ? messages.oneSpeaker : messages.multipleSpeakers)));
  await user.click(screen.getByLabelText(text(language === 'bo' ? messages.languageTibetan : messages.languageEnglish)));
  await user.click(screen.getByLabelText(text(messages.consentLabel)));
};

beforeEach(() => {
  jest.resetAllMocks();
  // jsdom has neither of these; the player needs them.
  URL.createObjectURL = jest.fn(() => 'blob:recording');
  URL.revokeObjectURL = jest.fn();
  mockedApi.createJob.mockResolvedValue({ job: { id: 'job-1' } as api.Job, upload: UPLOAD });
  mockedApi.uploadFile.mockImplementation(async (_target, _file, onProgress) => { onProgress(100); });
  mockedApi.startJob.mockResolvedValue({ id: 'job-1', status: 'queued' } as api.Job);
});

it('asks only for the recording first, and the rest once it is there', async () => {
  const user = userEvent.setup();
  renderScreen();

  expect(screen.queryByLabelText(text(messages.teacherLabel))).toBeNull();
  expect(screen.queryByRole('button', { name: text(messages.submit) })).toBeNull();
  expect(screen.getByText(text(messages.nextUp))).not.toBeNull();

  await chooseRecording(user);

  expect(document.querySelector('.recording-upload__questions--arriving')).not.toBeNull();
  expect(screen.getByLabelText(text(messages.teacherLabel))).not.toBeNull();
  expect(screen.getByRole('group', { name: text(messages.speakersLabel) })).not.toBeNull();
  expect(screen.getByRole('group', { name: text(messages.teacherLanguageLabel) })).not.toBeNull();
  expect(screen.getByRole('button', { name: text(messages.submit) })).not.toBeNull();
});

it('asks for a new recording, with the details filled in, after starting over without the old one', async () => {
  const user = userEvent.setup();
  renderScreen({
    id: 'job-1',
    status: 'cancelled',
    recordingKept: false,
    details: { teacher: 'Geshe Tenzin', multipleSpeakers: false, teacherLanguage: 'en' },
  } as api.Job);

  expect(screen.getByLabelText(text(messages.teacherLabel))).toHaveProperty('value', 'Geshe Tenzin');
  expect(screen.getByLabelText(text(messages.languageEnglish))).toHaveProperty('checked', true);
  await user.click(screen.getByRole('button', { name: text(messages.submit) }));

  expect(screen.getByText(text(messages.errorFileMissing))).not.toBeNull();
  expect(document.activeElement).toBe(screen.getByTestId('recording-file-input'));
});

it('says what is missing and uploads nothing', async () => {
  const user = userEvent.setup();
  renderScreen();
  await chooseRecording(user);

  await user.click(screen.getByRole('button', { name: text(messages.submit) }));

  [messages.errorTeacher, messages.errorSpeakers, messages.errorLanguage,
    messages.errorConsent].forEach((message) => expect(screen.getByText(text(message))).not.toBeNull());
  expect(mockedApi.createJob).not.toHaveBeenCalled();
  // The first problem is where the author is taken.
  expect(document.activeElement).toBe(screen.getByLabelText(text(messages.oneSpeaker)));
});

it('takes the author to the first thing missing, also when that is the permission', async () => {
  const user = userEvent.setup();
  renderScreen();
  await fillIn(user);
  await user.click(screen.getByLabelText(text(messages.consentLabel))); // unticked again

  await user.click(screen.getByRole('button', { name: text(messages.submit) }));

  expect(document.activeElement).toBe(screen.getByLabelText(text(messages.consentLabel)));
});

describe('the chosen recording', () => {
  it('can be listened to before it is uploaded', async () => {
    const user = userEvent.setup();
    const play = jest.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    renderScreen();
    await user.upload(screen.getByTestId('recording-file-input'), recording());
    const player = screen.getByTestId('recording-player') as HTMLAudioElement;
    Object.defineProperty(player, 'duration', { value: 5400 });
    fireEvent.loadedMetadata(player);

    expect(screen.getByText('0:00 / 1:30:00')).not.toBeNull();
    await user.click(screen.getByRole('button', { name: text(messages.playRecording) }));
    expect(play).toHaveBeenCalled();
    fireEvent.play(player);
    expect(screen.getByRole('button', { name: text(messages.pauseRecording) })).not.toBeNull();

    fireEvent.change(screen.getByRole('slider', { name: text(messages.seekRecording) }), { target: { value: '60' } });
    expect(player.currentTime).toBe(60);
    expect(screen.getByText('1:00 / 1:30:00')).not.toBeNull();
  });

  it('can still be uploaded when the browser can’t play it', async () => {
    const user = userEvent.setup();
    const onStarted = renderScreen();
    await fillIn(user);
    fireEvent.error(screen.getByTestId('recording-player'));

    expect(screen.getByText(text(messages.unplayable))).not.toBeNull();
    expect(screen.queryByRole('button', { name: text(messages.playRecording) })).toBeNull();
    await user.click(screen.getByRole('button', { name: text(messages.submit) }));
    await waitFor(() => expect(onStarted).toHaveBeenCalled());
  });

  it('can be swapped for another', async () => {
    const user = userEvent.setup();
    renderScreen();
    await user.upload(screen.getByTestId('recording-file-input'), recording());
    expect(screen.getByRole('button', { name: text(messages.replaceFile) })).not.toBeNull();

    await user.upload(screen.getByTestId('recording-file-input'), recording('Day 2.mp3'));

    expect(screen.getByText('Day 2.mp3')).not.toBeNull();
    expect(screen.queryByText('Day 1 - Morning.mp3')).toBeNull();
    expect(URL.revokeObjectURL).toHaveBeenCalled();
  });

  it('can be dropped in its place, and a file dropped beside it doesn’t open in the tab', () => {
    renderScreen();
    const beside = createEvent.drop(document.body);
    fireEvent(document.body, beside);
    expect(beside.defaultPrevented).toBe(true);

    fireEvent.drop(screen.getByText(text(messages.dropPrompt)), { dataTransfer: { files: [recording('Day 3.mp3')] } });
    expect(screen.getByText('Day 3.mp3')).not.toBeNull();
  });
});

it('shows how far the upload is, in place of the form', async () => {
  const user = userEvent.setup();
  let finish = () => {};
  mockedApi.uploadFile.mockImplementation((_target, _file, onProgress) => {
    onProgress(64);
    return new Promise((resolve) => { finish = resolve; });
  });
  const onStarted = renderScreen();
  await fillIn(user);
  await user.click(screen.getByRole('button', { name: text(messages.submit) }));

  const bar = await screen.findByRole('progressbar', { name: text(messages.uploadingTitle) });
  expect(bar.getAttribute('aria-valuenow')).toBe('64');
  expect((bar.firstElementChild as HTMLElement).style.transform).toBe('translateX(-36%)');
  expect(screen.getByText(text(messages.keepOpen))).not.toBeNull();
  expect(screen.queryByRole('button', { name: text(messages.submit) })).toBeNull();

  finish();
  await waitFor(() => expect(onStarted).toHaveBeenCalled());
});

it('can be cancelled while it uploads, with everything still filled in', async () => {
  const user = userEvent.setup();
  mockedApi.uploadFile.mockImplementation((_target, _file, _onProgress, signal) => new Promise((_resolve, reject) => {
    signal?.addEventListener('abort', () => reject(new Error('Upload stopped')));
  }));
  const onStarted = renderScreen();
  await fillIn(user);
  await user.click(screen.getByRole('button', { name: text(messages.submit) }));
  await waitFor(() => expect(mockedApi.uploadFile).toHaveBeenCalled());

  await user.click(screen.getByRole('button', { name: text(messages.cancelUpload) }));

  expect(screen.getByLabelText(text(messages.teacherLabel))).toHaveProperty('value', 'Geshe Tenzin');
  expect(screen.getByText('Day 1 - Morning.mp3')).not.toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: text(messages.submit) }));
  // The form is back, not new: it doesn't come in again.
  expect(document.querySelector('.recording-upload__questions')).not.toBeNull();
  expect(document.querySelector('.recording-upload__questions--arriving')).toBeNull();
  // The author stopped it: nothing went wrong.
  expect(screen.queryByText(text(messages.errorUpload))).toBeNull();
  expect(mockedApi.startJob).not.toHaveBeenCalled();
  expect(onStarted).not.toHaveBeenCalled();
});

it('says how long the rest of the upload takes, once it can tell', async () => {
  const user = userEvent.setup();
  let report: (percent: number) => void = () => {};
  mockedApi.uploadFile.mockImplementation((_target, _file, onProgress) => {
    report = onProgress;
    return new Promise(() => {});
  });
  renderScreen();
  await fillIn(user);
  const now = jest.spyOn(Date, 'now').mockReturnValue(0);
  await user.click(screen.getByRole('button', { name: text(messages.submit) }));
  await waitFor(() => expect(mockedApi.uploadFile).toHaveBeenCalled());

  act(() => report(1));
  expect(screen.queryByText(/left$/)).toBeNull();
  now.mockReturnValue(60 * 1000);
  act(() => report(11)); // 10 % a minute, 89 % to go
  expect(screen.getByText('About 9 minutes left')).not.toBeNull();
  now.mockReturnValue(594 * 1000);
  act(() => report(99));
  expect(screen.getByText('Less than a minute left')).not.toBeNull();
  now.mockRestore();
});

it('checks the year once it is typed', async () => {
  const user = userEvent.setup();
  renderScreen();
  await chooseRecording(user);

  await user.type(screen.getByLabelText(text(messages.yearLabel)), '20');
  expect(screen.queryByText(text(messages.errorYear))).toBeNull();
  await user.tab();
  expect(screen.getByText(text(messages.errorYear))).not.toBeNull();
});

it('refuses files that are not audio', async () => {
  const user = userEvent.setup({ applyAccept: false });
  renderScreen();

  await user.upload(screen.getByTestId('recording-file-input'), recording('slides.pdf', 'application/pdf'));

  expect(screen.getByText(/^slides\.pdf can’t be used/)).not.toBeNull();
  expect(screen.queryByRole('button', { name: text(messages.submit) })).toBeNull();

  // Nor does one take the place of a recording that is fine.
  await chooseRecording(user);
  await chooseRecording(user, 'slides.pdf', 'application/pdf');
  expect(screen.getByText(/^slides\.pdf can’t be used/)).not.toBeNull();
  expect(screen.getByText('Day 1 - Morning.mp3')).not.toBeNull();
});

it('asks for the translation language only when more than one person speaks', async () => {
  const user = userEvent.setup();
  renderScreen();
  const translatorField = () => screen.queryByLabelText(text(messages.translatorLanguageLabel), { exact: false });

  await chooseRecording(user);
  expect(translatorField()).toBeNull();
  await user.click(screen.getByLabelText(text(messages.multipleSpeakers)));
  expect(translatorField()).not.toBeNull();
  expect(screen.getByText(text(messages.multipleSpeakersHelp))).not.toBeNull();
});

it('creates the job, uploads the file to the signed link, then starts processing', async () => {
  const user = userEvent.setup();
  const onStarted = renderScreen();

  await fillIn(user, { speakers: 'many' });
  await user.type(screen.getByLabelText(text(messages.translatorLanguageLabel), { exact: false }), 'Ladakhi');
  await user.type(screen.getByLabelText(text(messages.yearLabel), { exact: false }), '2026');
  await user.click(screen.getByRole('button', { name: text(messages.submit) }));

  await waitFor(() => expect(onStarted).toHaveBeenCalledWith({ id: 'job-1', status: 'queued' }));
  expect(mockedApi.createJob).toHaveBeenCalledWith({
    courseId: COURSE_ID,
    file: expect.any(File),
    contentType: 'audio/mpeg',
    details: {
      teacher: 'Geshe Tenzin',
      multipleSpeakers: true,
      teacherLanguage: 'bo',
      translatorLanguage: 'Ladakhi',
      text: undefined,
      place: undefined,
      year: 2026,
    },
  });
  const anyFunction = expect.any(Function);
  expect(mockedApi.uploadFile).toHaveBeenCalledWith(UPLOAD, expect.any(File), anyFunction, expect.any(AbortSignal));
  expect(mockedApi.startJob).toHaveBeenCalledWith('job-1');
});

it('shows Studio’s reason when it refuses the job', async () => {
  const user = userEvent.setup();
  mockedApi.createJob.mockRejectedValue({ response: { data: { size: ['The file is larger than 2048 MB.'] } } });
  const onStarted = renderScreen();

  await fillIn(user);
  await user.click(screen.getByRole('button', { name: text(messages.submit) }));

  expect(await screen.findByText('The file is larger than 2048 MB.')).not.toBeNull();
  expect(mockedApi.uploadFile).not.toHaveBeenCalled();
  expect(onStarted).not.toHaveBeenCalled();
});

it('lets the author try again when the upload stops', async () => {
  const user = userEvent.setup();
  mockedApi.uploadFile.mockRejectedValue(new Error('Upload failed'));
  renderScreen();

  await fillIn(user);
  await user.click(screen.getByRole('button', { name: text(messages.submit) }));

  expect(await screen.findByText(text(messages.errorUpload))).not.toBeNull();
  expect(mockedApi.startJob).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: text(messages.submit) })).not.toBeNull();
  // Nothing has to be filled in again, and the message is where the author is taken.
  expect(screen.getByLabelText(text(messages.teacherLabel))).toHaveProperty('value', 'Geshe Tenzin');
  expect(screen.getByText('Day 1 - Morning.mp3')).not.toBeNull();
  expect(document.activeElement?.textContent).toContain(text(messages.errorUpload));

  mockedApi.uploadFile.mockResolvedValue(undefined);
  await user.click(screen.getByRole('button', { name: text(messages.tryAgain) }));
  await waitFor(() => expect(mockedApi.startJob).toHaveBeenCalledWith('job-1'));
});

it('uses Studio\'s upload limit', async () => {
  const user = userEvent.setup();
  renderScreen();
  expect(screen.getByText(/up to 1 GB/)).not.toBeNull();

  const large = recording();
  Object.defineProperty(large, 'size', { value: 1025 * 1024 * 1024 });
  await user.upload(screen.getByTestId('recording-file-input'), large);
  expect(screen.getByText('Day 1 - Morning.mp3 is larger than 1 GB.')).not.toBeNull();
});

it('when starting fails after the upload, trying again only starts it', async () => {
  const user = userEvent.setup();
  const onStarted = renderScreen();
  mockedApi.startJob
    .mockRejectedValueOnce({ response: { data: { error: 'The recording could not be queued.' } } })
    .mockResolvedValueOnce({ id: 'job-1', status: 'queued' } as api.Job);
  await fillIn(user);

  await user.click(screen.getByRole('button', { name: text(messages.submit) }));
  expect(await screen.findByText(text(messages.uploadedNotStarted))).not.toBeNull();
  expect(screen.getByText('The recording could not be queued.')).not.toBeNull();
  // Its details went with it: there is only starting it left to do.
  expect(screen.queryByLabelText(text(messages.teacherLabel))).toBeNull();

  await user.click(screen.getByRole('button', { name: text(messages.submitUploaded) }));

  await waitFor(() => expect(onStarted).toHaveBeenCalled());
  expect(mockedApi.createJob).toHaveBeenCalledTimes(1);
  expect(mockedApi.uploadFile).toHaveBeenCalledTimes(1);
  expect(mockedApi.startJob).toHaveBeenNthCalledWith(2, 'job-1');
});

describe('prayer texts', () => {
  const addPrayers = async (user: ReturnType<typeof userEvent.setup>, ...files: File[]) => {
    await user.upload(screen.getByTestId('prayer-file-input'), files);
  };

  it('are offered only when more than one person speaks', async () => {
    const user = userEvent.setup();
    renderScreen();
    await chooseRecording(user);
    expect(screen.queryByText(text(messages.prayersHeading))).toBeNull();

    await user.click(screen.getByLabelText(text(messages.multipleSpeakers)));
    expect(screen.getByText(text(messages.prayersHeading))).not.toBeNull();
    expect(screen.getByText('.txt or .docx, up to 5 files of 5 MB each')).not.toBeNull();
  });

  it('go with the new job', async () => {
    const user = userEvent.setup();
    renderScreen();
    await fillIn(user, { speakers: 'many' });
    const files = [prayerFile(), prayerFile('Dedication.docx')];
    await addPrayers(user, ...files);
    expect(screen.getByText('Heart Sutra.txt')).not.toBeNull();

    await user.click(screen.getByRole('button', { name: 'Remove the prayer text Heart Sutra.txt' }));
    await user.click(screen.getByRole('button', { name: text(messages.submit) }));

    await waitFor(() => expect(mockedApi.startJob).toHaveBeenCalled());
    expect(mockedApi.createJob.mock.calls[0][0].prayers).toEqual({ files: [files[1]], keep: [] });
  });

  it('are left out when the author switches back to one speaker', async () => {
    const user = userEvent.setup();
    renderScreen();
    await fillIn(user, { speakers: 'many' });
    await addPrayers(user, prayerFile());
    await user.click(screen.getByLabelText(text(messages.oneSpeaker)));

    await user.click(screen.getByRole('button', { name: text(messages.submit) }));

    await waitFor(() => expect(mockedApi.createJob).toHaveBeenCalled());
    expect(mockedApi.createJob.mock.calls[0][0].prayers).toBeUndefined();
  });

  it('must be text or Word files, up to 5 MB, and at most five', async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderScreen();
    await chooseRecording(user);
    await user.click(screen.getByLabelText(text(messages.multipleSpeakers)));

    const big = prayerFile('Long.txt');
    Object.defineProperty(big, 'size', { value: 6 * 1024 * 1024 });
    await addPrayers(user, prayerFile('Prayer.pdf'), big);
    expect(screen.getByRole('alert').textContent).toBe(
      'Prayer.pdf: upload prayer texts as .txt or .docx files. Long.txt is larger than 5 MB.',
    );

    await addPrayers(user, ...[1, 2, 3, 4, 5, 6].map((n) => prayerFile(`${n}.txt`)));
    expect(screen.getByRole('alert').textContent).toBe('Upload at most 5 prayer texts.');
    expect(screen.getAllByRole('button', { name: /^Remove the prayer text/ })).toHaveLength(5);
    // Full: no more can be added.
    expect(screen.queryByRole('button', { name: text(messages.prayersAdd) })).toBeNull();
  });

  it('can be dropped on their section', async () => {
    const user = userEvent.setup();
    renderScreen();
    await chooseRecording(user);
    await user.click(screen.getByLabelText(text(messages.multipleSpeakers)));

    fireEvent.drop(screen.getByText(text(messages.prayersHelp)), { dataTransfer: { files: [prayerFile()] } });

    expect(screen.getByText('Heart Sutra.txt')).not.toBeNull();
  });

  it('from last time are kept unless removed, with a kept recording', async () => {
    mockedApi.reuseRecording.mockResolvedValue({ id: 'job-2', status: 'queued' } as api.Job);
    const user = userEvent.setup();
    const previous = {
      id: 'job-1',
      status: 'cancelled',
      recordingKept: true,
      originalFilename: 'Day 1.mp3',
      fileSize: 1000,
      details: { teacher: 'Geshe Tenzin', multipleSpeakers: true, teacherLanguage: 'bo' },
      prayerTexts: [{ id: 'p1', name: 'Heart Sutra' }, { id: 'p2', name: 'Refuge' }],
    } as api.Job;
    renderScreen(previous);

    expect(screen.getAllByText(text(messages.prayerFromLastTime))).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Remove the prayer text Refuge' }));
    await addPrayers(user, prayerFile('Dedication.txt'));
    await user.click(screen.getByRole('button', { name: text(messages.submitKept) }));

    await waitFor(() => expect(mockedApi.reuseRecording).toHaveBeenCalled());
    const [, , prayers] = mockedApi.reuseRecording.mock.calls[0];
    expect(prayers?.keep).toEqual(['p1']);
    expect(prayers?.files?.map((sent) => sent.name)).toEqual(['Dedication.txt']);
  });

  it('show Studio’s problem with a file next to them', async () => {
    mockedApi.createJob.mockRejectedValue({
      response: { data: { error: 'Heart Sutra.txt has no Tibetan text to match the chanting to.', field: 'prayer_files' } },
    });
    const user = userEvent.setup();
    renderScreen();
    await fillIn(user, { speakers: 'many' });
    await addPrayers(user, prayerFile());

    await user.click(screen.getByRole('button', { name: text(messages.submit) }));

    const problem = await screen.findByRole('alert');
    expect(problem.textContent).toBe('Heart Sutra.txt has no Tibetan text to match the chanting to.');
    expect(problem.closest('.recording-upload__prayers')).not.toBeNull();
    expect(document.activeElement).toBe(problem);
    expect(mockedApi.uploadFile).not.toHaveBeenCalled();
  });
});
