import { IntlProvider } from '@edx/frontend-platform/i18n';
import { render, screen, waitFor } from '@testing-library/react';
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

const fillIn = async (user: ReturnType<typeof userEvent.setup>, { speakers = 'one', language = 'bo' } = {}) => {
  await user.upload(screen.getByTestId('recording-file-input'), recording());
  await user.type(screen.getByLabelText(text(messages.teacherLabel)), 'Geshe Tenzin');
  await user.click(screen.getByLabelText(text(speakers === 'one' ? messages.oneSpeaker : messages.multipleSpeakers)));
  await user.selectOptions(screen.getByLabelText(text(messages.teacherLanguageLabel)), language);
  await user.click(screen.getByLabelText(text(messages.consentLabel)));
};

beforeEach(() => {
  jest.resetAllMocks();
  mockedApi.createJob.mockResolvedValue({ job: { id: 'job-1' } as api.Job, upload: UPLOAD });
  mockedApi.uploadFile.mockImplementation(async (_target, _file, onProgress) => { onProgress(100); });
  mockedApi.startJob.mockResolvedValue({ id: 'job-1', status: 'queued' } as api.Job);
});

it('says what is missing and uploads nothing', async () => {
  const user = userEvent.setup();
  renderScreen();

  await user.click(screen.getByRole('button', { name: text(messages.submit) }));

  [messages.errorFileMissing, messages.errorTeacher, messages.errorSpeakers, messages.errorLanguage,
    messages.errorConsent].forEach((message) => expect(screen.getByText(text(message))).not.toBeNull());
  expect(mockedApi.createJob).not.toHaveBeenCalled();
});

it('refuses files that are not audio', async () => {
  const user = userEvent.setup({ applyAccept: false });
  renderScreen();

  await user.upload(screen.getByTestId('recording-file-input'), recording('slides.pdf', 'application/pdf'));

  expect(screen.getByText(text(messages.errorFileType))).not.toBeNull();
  expect(screen.queryByText('slides.pdf')).toBeNull();
});

it('says straight away that other languages are not supported, and blocks the upload', async () => {
  const user = userEvent.setup();
  renderScreen();

  await fillIn(user, { language: 'other' });
  expect(screen.getByText(text(messages.errorLanguageUnsupported))).not.toBeNull();

  await user.click(screen.getByRole('button', { name: text(messages.submit) }));
  expect(mockedApi.createJob).not.toHaveBeenCalled();
});

it('asks for the translation language only when more than one person speaks', async () => {
  const user = userEvent.setup();
  renderScreen();
  const translatorField = () => screen.queryByLabelText(text(messages.translatorLanguageLabel), { exact: false });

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
  expect(mockedApi.uploadFile).toHaveBeenCalledWith(UPLOAD, expect.any(File), expect.any(Function));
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
});

it('uses Studio\'s upload limit', async () => {
  const user = userEvent.setup();
  renderScreen();
  expect(screen.getByText(/up to 1 GB/)).not.toBeNull();

  const large = recording();
  Object.defineProperty(large, 'size', { value: 1025 * 1024 * 1024 });
  await user.upload(screen.getByTestId('recording-file-input'), large);
  expect(screen.getByText('The file is larger than 1 GB.')).not.toBeNull();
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
  expect(screen.getByLabelText(text(messages.teacherLabel))).toHaveProperty('disabled', true);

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
    expect(mockedApi.uploadFile).not.toHaveBeenCalled();
  });
});
