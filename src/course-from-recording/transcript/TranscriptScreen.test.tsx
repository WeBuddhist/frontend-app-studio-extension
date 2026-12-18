import { IntlProvider } from '@edx/frontend-platform/i18n';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act, fireEvent, render, screen, waitFor, within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import * as api from '../data/api';
import TranscriptScreen from './TranscriptScreen';
import messages from './messages';

jest.mock('../data/api', () => ({
  ...jest.requireActual('../data/api'),
  saveTranscriptEdit: jest.fn(),
  suggestCourse: jest.fn(),
}));

const mockedApi = api as jest.Mocked<typeof api>;

const TRANSCRIPT_URL = 'https://s3.example/3-transcript/transcript.json';
const CLEAN_URL = 'https://s3.example/2-clean/clean.flac';

const LINES = [
  {
    start: 0, end: 26, speaker: 'no speech', text: null, warnings: [],
  },
  {
    start: 26, end: 31.5, speaker: 'teacher', text: 'ཕྱག་ཐལ་མོ་སྦྱར་ཏེ།', warnings: [],
  },
  {
    start: 31.5, end: 40, speaker: 'teacher', text: 'དཀོན་མཆོག་གསུམ།', warnings: ['too little text (0.4 syllables/s) - words may be missing'],
  },
  {
    start: 40, end: 112, speaker: 'translator', text: null, warnings: [],
  },
  {
    start: 3725, end: 3730, speaker: 'teacher', text: 'བཀྲ་ཤིས།', warnings: [],
  },
];

const job = {
  id: 'job-1',
  status: 'transcript_ready',
  originalFilename: 'Day 1 teachings.mp3',
  downloads: { transcriptJson: TRANSCRIPT_URL, clean: CLEAN_URL },
  transcriptEdits: {},
} as unknown as api.Job;

const text = (message: { defaultMessage?: string }) => message.defaultMessage as string;

const renderScreen = (value: api.Job = job) => {
  const onLinksExpired = jest.fn();
  const onSuggested = jest.fn();
  render(
    <IntlProvider locale="en">
      <QueryClientProvider client={new QueryClient()}>
        <TranscriptScreen job={value} onLinksExpired={onLinksExpired} onSuggested={onSuggested} />
      </QueryClientProvider>
    </IntlProvider>,
  );
  return { onLinksExpired, onSuggested };
};

const lineAt = async (time: string) => (
  (await screen.findByRole('button', { name: `Play from ${time}` })).closest('li') as HTMLElement
);

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(window.HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  jest.spyOn(window.HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => LINES }) as jest.Mock;
});

it('shows every line with its time, and who speaks where it was not written down', async () => {
  renderScreen();

  expect(await screen.findByText('ཕྱག་ཐལ་མོ་སྦྱར་ཏེ།')).not.toBeNull();
  expect(global.fetch).toHaveBeenCalledWith(TRANSCRIPT_URL);
  expect(screen.getByText('Translator, 1:12')).not.toBeNull();
  // A silence is nothing to read.
  expect(screen.queryByText(/^Silence/)).toBeNull();
  expect(screen.getAllByRole('listitem')).toHaveLength(4);
  // Past the first hour the time shows the hours.
  expect(screen.getByRole('button', { name: 'Play from 1:02:05' })).not.toBeNull();
});

it('says in plain words why a line may be wrong', async () => {
  renderScreen();
  const line = await lineAt('0:32');

  expect(line.className).toContain('--check');
  expect(within(line).getByText('Some words may be missing.')).not.toBeNull();
  expect(screen.getByRole('status').textContent).toContain('1 line may be wrong.');
});

it('says nothing about checking when no line is in doubt', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true, json: async () => LINES.map((line) => ({ ...line, warnings: [] })),
  }) as jest.Mock;
  renderScreen();
  await screen.findByText('ཕྱག་ཐལ་མོ་སྦྱར་ཏེ།');
  expect(screen.queryByRole('status')).toBeNull();
  expect(screen.queryByRole('button', { name: text(messages.checkThem) })).toBeNull();
});

it('plays a line from a click anywhere on it, also one that can’t be corrected, and pauses it', async () => {
  const user = userEvent.setup();
  renderScreen();
  const audio = document.querySelector('audio') as HTMLAudioElement;

  await user.click(await screen.findByText('དཀོན་མཆོག་གསུམ།'));
  expect(audio.currentTime).toBe(31.5);
  // At once, while a long recording is still loading.
  expect((await lineAt('0:32')).className).toContain('--playing');

  await user.click(screen.getByText('Translator, 1:12'));
  expect(audio.currentTime).toBe(40);
  act(() => { audio.dispatchEvent(new Event('play')); });
  await user.click(screen.getByText('Translator, 1:12'));
  expect(window.HTMLMediaElement.prototype.pause).toHaveBeenCalled();
});

it('plays the cleaned recording from a line', async () => {
  const user = userEvent.setup();
  renderScreen();
  const audio = document.querySelector('audio') as HTMLAudioElement;
  expect(audio.getAttribute('src')).toBe(CLEAN_URL);

  await user.click(await screen.findByRole('button', { name: 'Play from 0:32' }));

  expect(audio.currentTime).toBe(31.5);
  expect(window.HTMLMediaElement.prototype.play).toHaveBeenCalled();
});

it('shows which line is being heard, and pauses from its button', async () => {
  const user = userEvent.setup();
  const pause = jest.spyOn(window.HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  renderScreen();
  const line = await lineAt('0:32');
  const audio = document.querySelector('audio') as HTMLAudioElement;

  audio.currentTime = 33;
  act(() => {
    audio.dispatchEvent(new Event('play'));
    audio.dispatchEvent(new Event('timeupdate'));
  });

  expect(line.className).toContain('--playing');
  const button = within(line).getByRole('button', { name: 'Pause at 0:32' });
  await user.click(button);
  expect(pause).toHaveBeenCalled();
});

it('keeps to a line until the next one starts', async () => {
  renderScreen();
  const line = await lineAt('0:40');
  const audio = document.querySelector('audio') as HTMLAudioElement;
  audio.currentTime = 2000; // it ended at 1:52, and the next starts at 1:02:05
  act(() => { audio.dispatchEvent(new Event('timeupdate')); });
  expect(line.className).toContain('--playing');
});

it('shows the line that started last when two lines overlap', async () => {
  // The teacher's line runs on into the translator's turn, as in real transcripts.
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => [
      {
        start: 20.68, end: 38.25, speaker: 'teacher', text: 'དེ་ལ།', warnings: [],
      },
      {
        start: 35.25, end: 50.25, speaker: 'translator', text: null, warnings: [],
      },
    ],
  }) as jest.Mock;
  const user = userEvent.setup();
  renderScreen();
  const audio = document.querySelector('audio') as HTMLAudioElement;

  await user.click(await screen.findByRole('button', { name: 'Play from 0:35' }));
  act(() => {
    audio.dispatchEvent(new Event('play'));
    audio.dispatchEvent(new Event('timeupdate'));
  });

  expect(audio.currentTime).toBe(35.25);
  expect(screen.getByRole('button', { name: 'Pause at 0:35' })).not.toBeNull();
  expect(screen.getByRole('button', { name: 'Play from 0:21' })).not.toBeNull();
});

it('saves a corrected line, and can undo it', async () => {
  const user = userEvent.setup();
  mockedApi.saveTranscriptEdit
    .mockResolvedValueOnce({ 2: 'དཀོན་མཆོག་གསུམ་ལ་སྐྱབས་སུ་མཆི།' })
    .mockResolvedValueOnce({});
  renderScreen();
  const line = await lineAt('0:32');

  await user.click(within(line).getByRole('button', { name: 'Edit the line at 0:32' }));
  const box = within(line).getByLabelText('Text at 0:32');
  await user.clear(box);
  await user.type(box, 'དཀོན་མཆོག་གསུམ་ལ་སྐྱབས་སུ་མཆི།');
  await user.click(within(line).getByRole('button', { name: text(messages.save) }));

  expect(mockedApi.saveTranscriptEdit).toHaveBeenCalledWith('job-1', 2, 'དཀོན་མཆོག་གསུམ་ལ་སྐྱབས་སུ་མཆི།');
  expect(await within(line).findByText('དཀོན་མཆོག་གསུམ་ལ་སྐྱབས་སུ་མཆི།')).not.toBeNull();
  expect(line.textContent).toContain(text(messages.corrected));
  expect(line.className).not.toContain('--check'); // checked by the author

  await user.click(within(line).getByRole('button', { name: text(messages.undo) }));

  expect(mockedApi.saveTranscriptEdit).toHaveBeenLastCalledWith('job-1', 2, null);
  expect(await within(line).findByText('དཀོན་མཆོག་གསུམ།')).not.toBeNull();
});

it('starts with the corrections already saved', async () => {
  renderScreen({ ...job, transcriptEdits: { 1: 'ཕྱག་འཚལ་ལོ།' } } as api.Job);
  expect(await screen.findByText('ཕྱག་འཚལ་ལོ།')).not.toBeNull();
  expect(screen.queryByText('ཕྱག་ཐལ་མོ་སྦྱར་ཏེ།')).toBeNull();
});

it('does not save an empty line', async () => {
  const user = userEvent.setup();
  renderScreen();
  const line = await lineAt('0:26');

  await user.click(within(line).getByRole('button', { name: 'Edit the line at 0:26' }));
  await user.clear(within(line).getByLabelText('Text at 0:26'));
  await user.click(within(line).getByRole('button', { name: text(messages.save) }));

  expect(within(line).getByRole('alert').textContent).toBe(text(messages.emptyError));
  expect(mockedApi.saveTranscriptEdit).not.toHaveBeenCalled();
});

it('shows Studio’s reason when a correction is not saved, and keeps the text', async () => {
  const user = userEvent.setup();
  mockedApi.saveTranscriptEdit.mockRejectedValue({ response: { data: { error: 'The transcript is not ready yet.' } } });
  renderScreen();
  const line = await lineAt('0:26');

  await user.click(within(line).getByRole('button', { name: 'Edit the line at 0:26' }));
  await user.type(within(line).getByLabelText('Text at 0:26'), '།');
  await user.click(within(line).getByRole('button', { name: text(messages.save) }));

  expect(await within(line).findByText('The transcript is not ready yet.')).not.toBeNull();
  expect((within(line).getByLabelText('Text at 0:26') as HTMLTextAreaElement).value).toBe('ཕྱག་ཐལ་མོ་སྦྱར་ཏེ།།');
});

describe('lines that may be wrong', () => {
  const MARKED = LINES.map((line, index) => (
    index === 4 ? { ...line, warnings: ['a phrase repeats several times'] } : line
  ));
  const right = (time: string) => screen.getByRole('button', { name: `The line at ${time} is right` });
  const checkThem = () => screen.findByRole('button', { name: text(messages.checkThem) });

  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => MARKED }) as jest.Mock;
    const saved: Record<string, string> = {};
    mockedApi.saveTranscriptEdit.mockImplementation(async (_job, line, value) => {
      if (value === null) { delete saved[line]; } else { saved[line] = value; }
      return { ...saved };
    });
  });

  it('can be said to be right, and that undone', async () => {
    const user = userEvent.setup();
    renderScreen();
    const line = await lineAt('0:32');

    await user.click(right('0:32'));

    expect(mockedApi.saveTranscriptEdit).toHaveBeenCalledWith('job-1', 2, 'དཀོན་མཆོག་གསུམ།');
    expect(await within(line).findByText(text(messages.checked))).not.toBeNull();
    expect(line.className).not.toContain('--check');
    expect(screen.getByRole('status').textContent).toContain('1 line may be wrong.');
    // Not asked to go through them: the page stays where it is, and nothing plays.
    expect(window.HTMLMediaElement.prototype.play).not.toHaveBeenCalled();

    await user.click(within(line).getByRole('button', { name: text(messages.undo) }));
    expect(mockedApi.saveTranscriptEdit).toHaveBeenLastCalledWith('job-1', 2, null);
    expect(await screen.findByRole('button', { name: 'The line at 0:32 is right' })).not.toBeNull();
  });

  it('are gone through one by one, each played, with the keyboard too', async () => {
    const user = userEvent.setup();
    renderScreen();
    const audio = document.querySelector('audio') as HTMLAudioElement;

    await user.click(await checkThem());
    expect(audio.currentTime).toBe(31.5);
    await waitFor(() => expect(document.activeElement).toBe(right('0:32')));

    await user.keyboard('{Enter}'); // right: the next comes by itself
    await waitFor(() => expect(audio.currentTime).toBe(3725));
    expect(document.activeElement).toBe(right('1:02:05'));

    await user.keyboard('{Enter}'); // the last one: on to the next step
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Nothing left to check.'));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: text(messages.suggest) }));
  });

  it('go on to the next after a correction, and can be skipped', async () => {
    const user = userEvent.setup();
    renderScreen();
    const audio = document.querySelector('audio') as HTMLAudioElement;

    await user.click(await checkThem());
    await user.click(screen.getByRole('button', { name: text(messages.checkNext) })); // skipped
    expect(audio.currentTime).toBe(3725);

    await user.click(screen.getByRole('button', { name: 'Edit the line at 1:02:05' }));
    await user.type(screen.getByLabelText('Text at 1:02:05'), '།');
    await user.click(screen.getByRole('button', { name: text(messages.save) }));
    // From the top again: the one that was skipped.
    await waitFor(() => expect(audio.currentTime).toBe(31.5));
  });

  it('can’t be said to be right when nothing was written down', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => [{
        start: 0, end: 9, speaker: 'teacher', text: '', warnings: ['empty result'],
      }],
    }) as jest.Mock;
    renderScreen();
    expect(await screen.findByText('Nothing was written down here.')).not.toBeNull();
    expect(screen.queryByRole('button', { name: /is right$/ })).toBeNull();
  });
});

it('corrects a line, saves it from the keyboard, and goes back to it', async () => {
  const user = userEvent.setup();
  mockedApi.saveTranscriptEdit.mockResolvedValueOnce({ 1: 'ཕྱག་འཚལ་ལོ།' });
  renderScreen();

  await user.click(await screen.findByRole('button', { name: 'Edit the line at 0:26' }));
  expect(window.HTMLMediaElement.prototype.pause).toHaveBeenCalled(); // it would run ahead
  const box = screen.getByLabelText('Text at 0:26');
  expect(document.activeElement).toBe(box);
  await user.clear(box);
  await user.type(box, 'ཕྱག་འཚལ་ལོ།');
  await user.keyboard('{Control>}{Enter}{/Control}');

  expect(mockedApi.saveTranscriptEdit).toHaveBeenCalledWith('job-1', 1, 'ཕྱག་འཚལ་ལོ།');
  expect(await screen.findByText('ཕྱག་འཚལ་ལོ།')).not.toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit the line at 0:26' })));
});

it('saves what was typed when the author goes to another line, and stays when that fails', async () => {
  const user = userEvent.setup();
  mockedApi.saveTranscriptEdit
    .mockRejectedValueOnce({ response: { data: { error: 'The transcript is not ready yet.' } } })
    .mockResolvedValueOnce({ 1: 'ཕྱག་ཐལ་མོ་སྦྱར་ཏེ།།' });
  renderScreen();
  await user.click(await screen.findByRole('button', { name: 'Edit the line at 0:26' }));
  await user.type(screen.getByLabelText('Text at 0:26'), '།');

  await user.click(screen.getByRole('button', { name: 'Edit the line at 0:32' }));
  expect(await screen.findByText('The transcript is not ready yet.')).not.toBeNull();
  expect(screen.getByLabelText('Text at 0:26')).toHaveProperty('value', 'ཕྱག་ཐལ་མོ་སྦྱར་ཏེ།།');

  await user.click(screen.getByRole('button', { name: 'Edit the line at 0:32' }));
  expect(await screen.findByLabelText('Text at 0:32')).not.toBeNull();
  expect(screen.getByText('ཕྱག་ཐལ་མོ་སྦྱར་ཏེ།།')).not.toBeNull();

  // Nothing typed: nothing to save.
  await user.click(screen.getByRole('button', { name: 'Edit the line at 1:02:05' }));
  expect(await screen.findByLabelText('Text at 1:02:05')).not.toBeNull();
  expect(mockedApi.saveTranscriptEdit).toHaveBeenCalledTimes(2);
});

describe('the player', () => {
  it('shows how long the recording is, and moves through it', async () => {
    renderScreen();
    const line = await lineAt('0:32');
    expect(screen.getByText('0:00 / 1:02:10')).not.toBeNull();

    fireEvent.change(screen.getByRole('slider', { name: text(messages.player) }), { target: { value: '35' } });

    expect((document.querySelector('audio') as HTMLAudioElement).currentTime).toBe(35);
    expect(screen.getByText('0:35 / 1:02:10')).not.toBeNull();
    expect(line.className).toContain('--playing');
  });

  it('shows that the recording is loading until it is heard', async () => {
    renderScreen();
    const audio = document.querySelector('audio') as HTMLAudioElement;
    const button = screen.getByRole('button', { name: text(messages.playRecording) });
    act(() => { audio.dispatchEvent(new Event('play')); });
    expect(button.getAttribute('aria-busy')).toBe('true');
    act(() => { audio.dispatchEvent(new Event('playing')); });
    expect(button.getAttribute('aria-busy')).toBe('false');
  });

  it('is followed down the page, unless the author has scrolled away', async () => {
    renderScreen();
    await lineAt('0:26');
    const audio = document.querySelector('audio') as HTMLAudioElement;
    const scroll = jest.fn();
    Element.prototype.scrollIntoView = scroll;
    // Where the lines are in the window (768 high): the one heard, and the next, below it.
    const place = (index: number, top: number) => jest
      .spyOn(document.getElementById(`recording-transcript-line-${index}`) as HTMLElement, 'getBoundingClientRect')
      .mockReturnValue({ top, bottom: top + 60 } as DOMRect);
    const hear = (seconds: number) => act(() => {
      audio.currentTime = seconds;
      audio.dispatchEvent(new Event('timeupdate'));
    });

    place(1, 300);
    place(2, 700);
    hear(27);
    hear(33);
    expect(scroll).toHaveBeenCalledTimes(1);

    place(2, -2000); // scrolled away from the line being heard
    place(3, -1900);
    hear(41);
    expect(scroll).toHaveBeenCalledTimes(1);
  });
});

it('downloads the transcript with the corrections', async () => {
  const user = userEvent.setup();
  let saved: Blob | undefined;
  URL.createObjectURL = jest.fn((blob: Blob) => { saved = blob; return 'blob:transcript'; });
  URL.revokeObjectURL = jest.fn();
  const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function inPage(this: HTMLElement) {
    expect(document.body.contains(this)).toBe(true); // Safari and Firefox need the link in the page
  });
  renderScreen({ ...job, transcriptEdits: { 1: 'ཕྱག་འཚལ་ལོ།' } } as api.Job);
  await screen.findByText('ཕྱག་འཚལ་ལོ།');

  await user.click(screen.getByRole('button', { name: text(messages.download) }));

  expect(click).toHaveBeenCalled();
  const content = await new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.readAsText(saved as Blob);
  });
  expect(content).toContain('[0:26] ཕྱག་འཚལ་ལོ།');
  expect(content).toContain('[0:40] (Translator, 1:12)');
});

it('asks for fresh links when the audio has expired', async () => {
  const { onLinksExpired } = renderScreen();
  await screen.findByText('ཕྱག་ཐལ་མོ་སྦྱར་ཏེ།');

  document.querySelector('audio')?.dispatchEvent(new Event('error'));

  await waitFor(() => expect(onLinksExpired).toHaveBeenCalled());
});

it('goes on from the asked line once the expired audio link is replaced', async () => {
  const user = userEvent.setup();
  const client = new QueryClient();
  const onLinksExpired = jest.fn();
  const view = (value: api.Job) => (
    <IntlProvider locale="en">
      <QueryClientProvider client={client}>
        <TranscriptScreen job={value} onLinksExpired={onLinksExpired} onSuggested={jest.fn()} />
      </QueryClientProvider>
    </IntlProvider>
  );
  const { rerender } = render(view(job));
  const audio = document.querySelector('audio') as HTMLAudioElement;
  await user.click(await screen.findByRole('button', { name: 'Play from 1:02:05' }));
  const play = window.HTMLMediaElement.prototype.play as jest.Mock;
  play.mockClear();

  act(() => { audio.dispatchEvent(new Event('error')); });
  expect(onLinksExpired).toHaveBeenCalledTimes(1);
  audio.currentTime = 0; // the player starts again from the beginning with a new link

  rerender(view({ ...job, downloads: { ...job.downloads, clean: 'https://s3.example/2-clean/clean.flac?fresh' } }));

  await waitFor(() => expect(play).toHaveBeenCalled());
  expect(audio.currentTime).toBe(3725);
});

it('counts a line saved as it was as right', async () => {
  const user = userEvent.setup();
  mockedApi.saveTranscriptEdit.mockResolvedValueOnce({ 2: 'དཀོན་མཆོག་གསུམ།' });
  renderScreen();
  const line = await lineAt('0:32');

  await user.click(within(line).getByRole('button', { name: 'Edit the line at 0:32' }));
  await user.click(within(line).getByRole('button', { name: text(messages.save) }));

  expect(mockedApi.saveTranscriptEdit).toHaveBeenCalledWith('job-1', 2, 'དཀོན་མཆོག་གསུམ།');
  expect(await within(line).findByText(text(messages.checked))).not.toBeNull();
  expect(screen.getByRole('status').textContent).toBe('Nothing left to check.');
});

it('keeps lines that start at the same moment apart', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => [
      {
        start: 10, end: 12, speaker: 'translator', text: null, warnings: [],
      },
      {
        start: 10, end: 20, speaker: 'teacher', text: 'ཀ', warnings: [],
      },
    ],
  }) as jest.Mock;
  const error = jest.spyOn(console, 'error').mockImplementation(() => {});
  renderScreen();
  expect(await screen.findByText('ཀ')).not.toBeNull();
  expect(screen.getAllByRole('button', { name: 'Play from 0:10' })).toHaveLength(2);
  expect(error.mock.calls.flat().join(' ')).not.toContain('same key');
  error.mockRestore();
});

it('suggests a course once the text reads well', async () => {
  const user = userEvent.setup();
  mockedApi.suggestCourse.mockResolvedValue({ ...job, status: 'queued' } as api.Job);
  const { onSuggested } = renderScreen();
  await screen.findByText('ཕྱག་ཐལ་མོ་སྦྱར་ཏེ།');

  await user.click(screen.getByRole('button', { name: text(messages.suggest) }));

  expect(mockedApi.suggestCourse).toHaveBeenCalledWith('job-1');
  expect(onSuggested).toHaveBeenCalledWith(expect.objectContaining({ status: 'queued' }));
});

it('saves a line still open before suggesting a course, and says why that failed', async () => {
  const user = userEvent.setup();
  mockedApi.saveTranscriptEdit.mockResolvedValueOnce({ 1: 'ཕྱག་ཐལ་མོ་སྦྱར་ཏེ།།' });
  mockedApi.suggestCourse.mockRejectedValue({ response: { data: { error: 'SherabAI is not answering.' } } });
  const { onSuggested } = renderScreen();
  await user.click(await screen.findByRole('button', { name: 'Edit the line at 0:26' }));
  await user.type(screen.getByLabelText('Text at 0:26'), '།');

  await user.click(screen.getByRole('button', { name: text(messages.suggest) }));

  expect(await screen.findByText('SherabAI is not answering.')).not.toBeNull();
  expect(mockedApi.saveTranscriptEdit).toHaveBeenCalledWith('job-1', 1, 'ཕྱག་ཐལ་མོ་སྦྱར་ཏེ།།');
  expect(onSuggested).not.toHaveBeenCalled();
});

it('does not suggest a course while a correction can’t be saved', async () => {
  const user = userEvent.setup();
  mockedApi.saveTranscriptEdit.mockRejectedValue({ response: { data: { error: 'The transcript is not ready yet.' } } });
  renderScreen();
  await user.click(await screen.findByRole('button', { name: 'Edit the line at 0:26' }));
  await user.type(screen.getByLabelText('Text at 0:26'), '།');

  await user.click(screen.getByRole('button', { name: text(messages.suggest) }));

  expect(await screen.findByText('The transcript is not ready yet.')).not.toBeNull();
  expect(mockedApi.suggestCourse).not.toHaveBeenCalled();
});

describe('chanting matched to the author’s prayer texts', () => {
  const CHANTED = [
    {
      start: 0,
      end: 8,
      speaker: 'chanting',
      text: 'བྱང་ཆུབ་སེམས་མཆོད།',
      warnings: [],
      prayer: {
        name: 'Dedication', text: 'བྱང་ཆུབ་སེམས་མཆོག་རིན་པོ་ཆེ། །', score: 0.86, weak: false,
      },
    },
    {
      start: 8,
      end: 12,
      speaker: 'chanting',
      text: 'ཀ་ཁ་ག',
      warnings: ['prayer: weak match'],
      prayer: {
        name: 'Refuge', text: 'སངས་རྒྱས་ཆོས་དང་།', score: 0.4, weak: true,
      },
    },
    {
      start: 12, end: 15, speaker: 'chanting', text: 'ཅ་ཆ་ཇ', warnings: ['prayer: no match'],
    },
    {
      start: 15, end: 20, speaker: 'teacher', text: 'ཕྱག་ཐལ་མོ་སྦྱར་ཏེ།', warnings: [],
    },
  ];

  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => CHANTED }) as jest.Mock;
  });

  it('shows the prayer as written, and no pencil, as its own text isn’t corrected here', async () => {
    renderScreen();

    const line = await lineAt('0:00');
    expect(within(line).getByText('From your prayer text “Dedication”')).not.toBeNull();
    expect(within(line).getByText('བྱང་ཆུབ་སེམས་མཆོག་རིན་པོ་ཆེ། །')).not.toBeNull();
    expect(within(line).queryByText('བྱང་ཆུབ་སེམས་མཆོད།')).toBeNull();
    expect(within(line).queryByRole('button', { name: /^Edit/ })).toBeNull();
    // It matched well: nothing to compare.
    expect(within(line).queryByRole('button', { name: text(messages.showHeard) })).toBeNull();
  });

  it('shows what was heard, on request, when it only partly matches', async () => {
    const user = userEvent.setup();
    renderScreen();

    const line = await lineAt('0:08');
    await user.click(within(line).getByRole('button', { name: text(messages.showHeard) }));
    expect(within(line).getByText('ཀ་ཁ་ག')).not.toBeNull();
    await user.click(within(line).getByRole('button', { name: text(messages.hideHeard) }));
    expect(within(line).queryByText('ཀ་ཁ་ག')).toBeNull();
  });

  it('downloads each prayer as written, on its line', async () => {
    const verses = [{
      ...CHANTED[0], prayer: { ...CHANTED[0].prayer!, text: 'བྱང་ཆུབ་སེམས་མཆོག། །\nམ་སྐྱེས་པ་རྣམས།' },
    }];
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => verses }) as jest.Mock;
    const user = userEvent.setup();
    let saved: Blob | undefined;
    URL.createObjectURL = jest.fn((blob: Blob) => { saved = blob; return 'blob:transcript'; });
    URL.revokeObjectURL = jest.fn();
    jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    renderScreen();
    await lineAt('0:00');

    await user.click(screen.getByRole('button', { name: text(messages.download) }));

    const content = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsText(saved as Blob);
    });
    expect(content).toContain('[0:00] བྱང་ཆུབ་སེམས་མཆོག། ། / མ་སྐྱེས་པ་རྣམས།\n');
  });

  it('marks weak and missing matches to check, in plain words', async () => {
    renderScreen();

    const weak = await lineAt('0:08');
    expect(weak.className).toContain('recording-transcript__line--check');
    expect(weak.textContent).toContain(text(messages.checkPrayerWeak));
    const none = await lineAt('0:12');
    expect(within(none).getByText(text(messages.prayerNotMatched))).not.toBeNull();
    expect(within(none).getByText('ཅ་ཆ་ཇ')).not.toBeNull();
    expect(none.textContent).toContain(text(messages.checkPrayerNone));
    expect((await lineAt('0:15')).className).not.toContain('--check');
  });
});
