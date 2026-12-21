import { IntlProvider } from '@edx/frontend-platform/i18n';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act, fireEvent, render, screen, waitFor, within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import * as api from '../data/api';
import { HOLD_MS } from './HoldButton';
import TagVoicesScreen from './TagVoicesScreen';
import messages from './messages';
import { HINT_LEAVE_MS, HOLD_HINT, SAMPLES_HINT } from './useHint';

jest.mock('../data/api', () => ({
  ...jest.requireActual('../data/api'),
  tagVoices: jest.fn(),
}));

const mockedApi = api as jest.Mocked<typeof api>;

const TIMELINE_URL = 'https://s3.example/1-voices/timeline.json';
const WAVEFORM_URL = 'https://s3.example/1-voices/waveform.json';

const job = {
  id: 'job-1',
  status: 'needs_speaker_labels',
  downloads: { timeline: TIMELINE_URL },
  speakerGroups: [
    { group: '1', minutes: 95.4, samples: ['https://s3.example/1-a.mp3', 'https://s3.example/1-b.mp3'] },
    { group: '2', minutes: 80, samples: ['https://s3.example/2-a.mp3'] },
  ],
} as unknown as api.Job;

const TIMELINE = [
  { start: 0, end: 600, group: '1' },
  { start: 600, end: 640, group: null },
  { start: 640, end: 1200, group: '2' },
  { start: 1200, end: 1500, group: '1' },
];

// 1500 values, one a second: loud while someone speaks, silent from 600 to 640 s.
const WAVEFORM = {
  seconds_per_level: 1,
  levels: Array.from({ length: 1500 }, (_, second) => (second >= 600 && second < 640 ? 0 : 0.8)),
};

const FILES: Record<string, unknown> = { [TIMELINE_URL]: TIMELINE, [WAVEFORM_URL]: WAVEFORM };

const text = (message: { defaultMessage?: string }) => message.defaultMessage as string;

/** Tagging sample by sample switched on. */
const EACH = { tagEachSample: true };

// Without EACH the prop is left out, as the page leaves it out.
const renderScreen = (value: api.Job = job, { tagEachSample }: { tagEachSample?: boolean } = {}) => {
  const onTagged = jest.fn();
  const onSamplesExpired = jest.fn();
  render(
    <IntlProvider locale="en">
      <QueryClientProvider client={new QueryClient()}>
        <TagVoicesScreen
          job={value}
          onTagged={onTagged}
          onSamplesExpired={onSamplesExpired}
          tagEachSample={tagEachSample}
        />
      </QueryClientProvider>
    </IntlProvider>,
  );
  return { onTagged, onSamplesExpired };
};

const who = (voice: string) => screen.getByRole('group', { name: `Who is ${voice}?` });

const choice = (voice: string, label: string) => within(who(voice)).getByRole('radio', { name: label });

const tag = (user: ReturnType<typeof userEvent.setup>, voice: string, label: string) => (
  user.click(choice(voice, label))
);

const row = (voice: string) => who(voice).closest('li') as HTMLElement;

const submit = (user: ReturnType<typeof userEvent.setup>) => user.click(
  screen.getByRole('button', { name: text(messages.submit) }),
);

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(window.HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  jest.spyOn(window.HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  global.fetch = jest.fn(async (url: string) => ({ ok: true, json: async () => FILES[url] })) as jest.Mock;
});

it('lists every voice with a play button, how long it speaks, and a choice of who it is', () => {
  renderScreen();

  expect(screen.getByText('Listen to the 2 voices')).not.toBeNull();
  expect(screen.getByRole('button', { name: 'Play a sample of Voice 1' })).not.toBeNull();
  expect(screen.getByRole('button', { name: 'Play a sample of Voice 2' })).not.toBeNull();
  expect(screen.getByText(/95 min/)).not.toBeNull();
  // Voice 2 has one sample: nothing to pick from.
  expect(within(row('Voice 1')).getAllByRole('button', { name: /^Play sample/ })).toHaveLength(2);
  expect(within(row('Voice 2')).queryAllByRole('button', { name: /^Play sample/ })).toHaveLength(0);
  // Every answer is in view, and none is given yet.
  expect(within(who('Voice 1')).getAllByRole('radio').map((radio) => (radio as HTMLInputElement).checked))
    .toEqual([false, false, false, false]);
});

it('says what to do in a few steps, and that samples can be tagged one by one only where there are several', () => {
  renderScreen(job, EACH);
  expect(screen.getByText(text(messages.stepChoose))).not.toBeNull();
  expect(screen.getByText(text(messages.stepChooseNote))).not.toBeNull();
  expect(screen.getByText(text(messages.stepEach))).not.toBeNull();
  expect(screen.getByText(text(messages.stepListenNote))).not.toBeNull();
});

// Studio keeps one tag per voice, so tagging sample by sample is offered only when it is switched on.
it('offers no tagging sample by sample unless it is switched on', () => {
  renderScreen();
  expect(screen.queryByRole('button', { name: text(messages.tagEachSample) })).toBeNull();
  expect(screen.queryByText(text(messages.stepEach))).toBeNull();
  expect(screen.getByText(text(messages.stepListenNote))).not.toBeNull();
});

it('leaves out the steps about samples when every voice has just one', () => {
  renderScreen({
    ...job,
    speakerGroups: job.speakerGroups.map((voice) => ({ ...voice, samples: voice.samples.slice(0, 1) })),
  } as api.Job, EACH);
  expect(screen.getByText('Listen to the 2 voices')).not.toBeNull();
  expect(screen.queryByText(text(messages.stepEach))).toBeNull();
  expect(screen.queryByText(text(messages.stepListenNote))).toBeNull();
});

it('shows short voices in seconds', () => {
  renderScreen({ ...job, speakerGroups: [{ group: '1', minutes: 0.42, samples: ['https://s3.example/1-a.mp3'] }] });
  expect(screen.getByText('25 s')).not.toBeNull();
});

it('shows where each voice speaks, in a lane of its own', async () => {
  renderScreen();
  // Both lanes, read out: Voice 1 from the start to the end, Voice 2 in the middle.
  const lane = await screen.findByRole('img', { name: 'Voice 1 speaks 2 times, from 0:00 to 25:00' });
  expect(row('Voice 1').contains(lane)).toBe(true);
  expect(within(row('Voice 2')).getByRole('img', { name: 'Voice 2 speaks once, from 10:40 to 20:00' })).not.toBeNull();
  expect(global.fetch).toHaveBeenCalledWith(TIMELINE_URL);
});

it('shows what is written down and what is left out, once a voice is tagged', async () => {
  const user = userEvent.setup();
  renderScreen();
  const lane = await within(row('Voice 1')).findByRole('img');
  expect(lane.className).toBe('recording-voices__lane');

  await tag(user, 'Voice 1', 'Teacher');
  expect(lane.className).toContain('--written');
  expect(within(row('Voice 1')).getByText('95 min, written down')).not.toBeNull();

  await tag(user, 'Voice 1', 'Translator');
  expect(lane.className).toContain('--left-out');
  expect(within(row('Voice 1')).getByText('95 min, left out')).not.toBeNull();
});

it('keeps room for the lanes while they load', async () => {
  let load: (value: unknown) => void = () => {};
  global.fetch = jest.fn(() => new Promise((resolve) => { load = resolve; })) as jest.Mock;
  renderScreen();
  expect(document.querySelectorAll('.recording-voices__lane')).toHaveLength(2);
  expect(screen.queryByRole('img')).toBeNull();

  load({ ok: true, json: async () => TIMELINE });
  expect(await screen.findAllByRole('img')).toHaveLength(2);
  expect(document.querySelectorAll('.recording-voices__lane')).toHaveLength(2);
});

it('works without a timeline', () => {
  renderScreen({ ...job, downloads: {} });
  expect(screen.queryByRole('img')).toBeNull();
  expect(document.querySelector('.recording-voices__lane')).toBeNull();
  expect(global.fetch).not.toHaveBeenCalled();
});

it('plays a voice, and another of its samples on request', async () => {
  const user = userEvent.setup();
  renderScreen();
  const src = () => document.querySelector('audio')?.getAttribute('src');

  await user.click(screen.getByRole('button', { name: 'Play a sample of Voice 1' }));
  expect(src()).toBe('https://s3.example/1-a.mp3');
  expect(screen.getByRole('button', { name: 'Pause Voice 1' })).not.toBeNull();

  await user.click(screen.getByRole('button', { name: 'Play sample 2 of Voice 1' }));
  expect(src()).toBe('https://s3.example/1-b.mp3');
  expect(screen.getByRole('button', { name: 'Play sample 2 of Voice 1' }).getAttribute('aria-current')).toBe('true');

  // Only one plays at a time.
  await user.click(screen.getByRole('button', { name: 'Play a sample of Voice 2' }));
  expect(src()).toBe('https://s3.example/2-a.mp3');
  expect(screen.queryByRole('button', { name: 'Pause Voice 1' })).toBeNull();
});

it('shows a sample as stopped when something outside the page pauses it', async () => {
  const user = userEvent.setup();
  renderScreen();

  await user.click(screen.getByRole('button', { name: 'Play a sample of Voice 1' }));
  expect(screen.getByRole('button', { name: 'Pause Voice 1' })).not.toBeNull();

  fireEvent.pause(document.querySelector('audio') as HTMLAudioElement);
  expect(screen.getByRole('button', { name: 'Play a sample of Voice 1' })).not.toBeNull();
});

it('goes on with a paused sample, and shows how far it is', async () => {
  const user = userEvent.setup();
  renderScreen();
  const audio = document.querySelector('audio') as HTMLAudioElement;
  const setSource = jest.spyOn(audio, 'src', 'set');
  const button = () => screen.getByRole('button', { name: /Voice 2$/ });

  await user.click(button());
  Object.defineProperty(audio, 'duration', { value: 20, configurable: true });
  audio.currentTime = 5;
  fireEvent.timeUpdate(audio);
  expect(button().style.getPropertyValue('--recording-played')).toBe('25%');

  await user.click(button()); // pause
  await user.click(button());
  expect(setSource).toHaveBeenCalledTimes(1); // not started again
  expect(button().style.getPropertyValue('--recording-played')).toBe('25%');
});

it('still knows what is playing when the links are new, and asks for new ones when they have expired', async () => {
  const user = userEvent.setup();
  const onSamplesExpired = jest.fn();
  const screenFor = (value: api.Job) => (
    <IntlProvider locale="en">
      <QueryClientProvider client={new QueryClient()}>
        <TagVoicesScreen job={value} onTagged={jest.fn()} onSamplesExpired={onSamplesExpired} />
      </QueryClientProvider>
    </IntlProvider>
  );
  const { rerender } = render(screenFor(job));
  await user.click(screen.getByRole('button', { name: 'Play a sample of Voice 2' }));

  rerender(screenFor({
    ...job,
    speakerGroups: job.speakerGroups.map((group) => ({ ...group, samples: group.samples.map((url) => `${url}?new`) })),
  }));
  expect(screen.getByRole('button', { name: 'Pause Voice 2' })).not.toBeNull();

  fireEvent.error(document.querySelector('audio') as HTMLAudioElement);
  expect(onSamplesExpired).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole('button', { name: 'Play a sample of Voice 2' }));
  expect(document.querySelector('audio')?.getAttribute('src')).toBe('https://s3.example/2-a.mp3?new');
});

it('says how much teaching will be written down', async () => {
  const user = userEvent.setup();
  renderScreen();

  expect(screen.getByText(text(messages.noTeacherYet))).not.toBeNull();
  await tag(user, 'Voice 1', 'Teacher');
  expect(screen.getByText(/^About 95 min of teaching will be written down\./)).not.toBeNull();
  expect(screen.getByText('1 voice still to tag.')).not.toBeNull();
  await tag(user, 'Voice 2', 'Translator');
  expect(screen.queryByText(/still to tag/)).toBeNull();
});

it('asks for every voice to be tagged before continuing', async () => {
  const user = userEvent.setup();
  renderScreen();

  await tag(user, 'Voice 1', 'Teacher');
  await submit(user);

  expect(screen.getAllByText(text(messages.errorUntagged))).toHaveLength(1);
  expect(within(row('Voice 2')).getByText(text(messages.errorUntagged))).not.toBeNull();
  // That is where the author is taken.
  expect(document.activeElement).toBe(choice('Voice 2', 'Teacher'));
  expect(mockedApi.tagVoices).not.toHaveBeenCalled();
});

it('needs at least one teacher', async () => {
  const user = userEvent.setup();
  renderScreen();

  await tag(user, 'Voice 1', 'Translator');
  await tag(user, 'Voice 2', 'Chanting or prayers');
  await submit(user);

  expect(screen.getByText(text(messages.errorNoTeacher))).not.toBeNull();
  expect(mockedApi.tagVoices).not.toHaveBeenCalled();
});

it('saves the tags and continues', async () => {
  const user = userEvent.setup();
  const queued = { ...job, status: 'queued' } as api.Job;
  mockedApi.tagVoices.mockResolvedValue(queued);
  const { onTagged } = renderScreen();

  await tag(user, 'Voice 1', 'Teacher');
  await tag(user, 'Voice 2', 'Translator');
  await submit(user);

  await waitFor(() => expect(onTagged).toHaveBeenCalledWith(queued));
  expect(mockedApi.tagVoices).toHaveBeenCalledWith('job-1', { 1: 'teacher', 2: 'translator' }, {});
});

describe('a voice whose samples don’t sound alike', () => {
  const voiceItem = (voice: string) => screen.getByRole('heading', { name: voice }).closest('li') as HTMLElement;
  const sample = (number: number) => screen.getByRole('group', { name: `Who is sample ${number} of Voice 1?` });
  const tagEach = (user: ReturnType<typeof userEvent.setup>) => user.click(
    within(voiceItem('Voice 1')).getByRole('button', { name: text(messages.tagEachSample) }),
  );

  it('is tagged sample by sample, and keeps one tag for the voice too', async () => {
    const user = userEvent.setup();
    mockedApi.tagVoices.mockResolvedValue({ ...job, status: 'queued' } as api.Job);
    renderScreen(job, EACH);

    // Voice 2 has one sample: nothing to tag apart.
    expect(within(voiceItem('Voice 2')).queryByRole('button', { name: text(messages.tagEachSample) })).toBeNull();
    await tagEach(user);
    await user.click(within(sample(1)).getByRole('radio', { name: 'Chanting or prayers' }));
    await tag(user, 'Voice 2', 'Translator');
    await submit(user);

    expect(screen.getByText(text(messages.errorUntaggedSamples))).not.toBeNull();
    expect(mockedApi.tagVoices).not.toHaveBeenCalled();

    await user.click(within(sample(2)).getByRole('radio', { name: 'Teacher' }));
    expect(within(voiceItem('Voice 1')).getByText('95 min, partly written down')).not.toBeNull();
    await submit(user);

    // The voice's one tag is what most of its samples are, the first one's in a tie.
    await waitFor(() => expect(mockedApi.tagVoices).toHaveBeenCalledWith(
      'job-1',
      { 1: 'chanting', 2: 'translator' },
      { 1: ['chanting', 'teacher'] },
    ));
  });

  it('starts from the voice’s answer, and goes back to the one most of its samples have', async () => {
    const user = userEvent.setup();
    renderScreen(job, EACH);

    await tag(user, 'Voice 1', 'Translator');
    await tagEach(user);
    expect((within(sample(1)).getByRole('radio', { name: 'Translator' }) as HTMLInputElement).checked).toBe(true);
    expect((within(sample(2)).getByRole('radio', { name: 'Translator' }) as HTMLInputElement).checked).toBe(true);

    await user.click(within(sample(1)).getByRole('radio', { name: 'Teacher' }));
    await user.click(within(voiceItem('Voice 1')).getByRole('button', { name: text(messages.oneAnswer) }));
    expect((choice('Voice 1', 'Teacher') as HTMLInputElement).checked).toBe(true);
  });

  it('plays each sample from its own line, and pauses it there', async () => {
    const user = userEvent.setup();
    renderScreen(job, EACH);
    const src = () => document.querySelector('audio')?.getAttribute('src');

    await tagEach(user);
    // Each sample's line names it, so the answers beside it are plainly for that sample.
    expect(within(voiceItem('Voice 1')).getByRole('button', { name: 'Play sample 2 of Voice 1' }).textContent)
      .toBe('Sample 2');
    await user.click(screen.getByRole('button', { name: 'Play sample 2 of Voice 1' }));
    expect(src()).toBe('https://s3.example/1-b.mp3');

    await user.click(screen.getByRole('button', { name: 'Pause sample 2 of Voice 1' }));
    expect(window.HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Play sample 2 of Voice 1' })).not.toBeNull();
  });
});

it('shows Studio’s reason when the tags are refused', async () => {
  const user = userEvent.setup();
  mockedApi.tagVoices.mockRejectedValue({ response: { data: { labels: ['Tag every voice, and only the voices that were found.'] } } });
  const { onTagged } = renderScreen();

  await tag(user, 'Voice 1', 'Teacher');
  await tag(user, 'Voice 2', 'Teacher');
  await submit(user);

  expect(await screen.findByText('Tag every voice, and only the voices that were found.')).not.toBeNull();
  expect(onTagged).not.toHaveBeenCalled();
});

it('marks round times over the lanes', async () => {
  renderScreen();
  await screen.findAllByRole('img');
  expect([...document.querySelectorAll('.recording-voices__mark')].map((mark) => mark.textContent))
    .toEqual(['0:00', '5:00', '10:00', '15:00', '20:00', '25:00']);
});

it('draws how loud each voice is', async () => {
  renderScreen({ ...job, downloads: { timeline: TIMELINE_URL, waveform: WAVEFORM_URL } });
  await screen.findAllByRole('img');
  expect(global.fetch).toHaveBeenCalledWith(WAVEFORM_URL);
  const path = row('Voice 2').querySelector('.recording-voices__lane path')?.getAttribute('d') as string;
  // It speaks for 560 of the 1500 seconds: that share of the bars.
  expect(path.match(/M/g)).toHaveLength(59);
  expect(path).toContain('0.0V100.0'); // as loud as it gets
});

describe('with prayer texts', () => {
  const withPrayers = {
    ...job, prayerTexts: [{ id: 'p1', name: 'Four Immeasurables' }, { id: 'p2', name: 'Refuge' }],
  } as api.Job;

  it('says the chanting is written down too', () => {
    renderScreen(withPrayers);
    expect(screen.getByText(text(messages.stepChooseNoteWithPrayers))).not.toBeNull();
    expect(screen.queryByText(text(messages.stepChooseNote))).toBeNull();
  });

  it('names the prayers under the voice tagged as chanting, and counts its time', async () => {
    const user = userEvent.setup();
    renderScreen(withPrayers);

    await tag(user, 'Voice 1', 'Teacher');
    await tag(user, 'Voice 2', 'Chanting or prayers');

    expect(within(row('Voice 2')).getByText('80 min, written down')).not.toBeNull();
    expect(within(row('Voice 2')).getByText('Will be matched to: Four Immeasurables, Refuge')).not.toBeNull();
    expect(screen.getByText(/^About 95 min of teaching and 80 min of chanting will be written down/)).not.toBeNull();
    expect(screen.queryByText(text(messages.noChantingWarning))).toBeNull();
  });

  it('warns when no voice is tagged as chanting, but still lets the author go on', async () => {
    const user = userEvent.setup();
    const { onTagged } = renderScreen(withPrayers);
    jest.spyOn(api, 'tagVoices').mockResolvedValue({ id: 'job-1', status: 'queued' } as api.Job);

    await tag(user, 'Voice 1', 'Teacher');
    expect(screen.queryByText(text(messages.noChantingWarning))).toBeNull(); // not every voice is tagged yet
    await tag(user, 'Voice 2', 'Translator');
    expect(screen.getByText(text(messages.noChantingWarning))).not.toBeNull();
    expect(screen.getByText(/^About 95 min of teaching will be written down/)).not.toBeNull();

    await submit(user);
    await waitFor(() => expect(onTagged).toHaveBeenCalled());
  });

  it('are not mentioned when there are none', async () => {
    const user = userEvent.setup();
    renderScreen();
    await tag(user, 'Voice 1', 'Teacher');
    await tag(user, 'Voice 2', 'Chanting or prayers');

    expect(within(row('Voice 2')).getByText('80 min, left out')).not.toBeNull();
    expect(screen.queryByText(/Will be matched to/)).toBeNull();
    expect(screen.queryByText(text(messages.noChantingWarning))).toBeNull();
    expect(screen.getByText(/^About 95 min of teaching will be written down/)).not.toBeNull();
  });
});

describe('holding a play button down', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });

  const audio = () => document.querySelector('audio') as HTMLAudioElement;
  const pressFor = async (button: HTMLElement, ms: number) => {
    fireEvent.pointerDown(button);
    await act(async () => { jest.advanceTimersByTime(ms); });
  };
  // Letting go, and the click the browser sends after it.
  const letGo = async (button: HTMLElement) => {
    fireEvent.pointerUp(button);
    fireEvent.click(button);
    await act(async () => {});
  };

  it('plays twice as fast while held, and on at normal speed once let go', async () => {
    renderScreen();
    const button = screen.getByRole('button', { name: 'Play a sample of Voice 1' });
    expect(button.getAttribute('title')).toBe(text(messages.holdForSpeed));

    await pressFor(button, HOLD_MS);
    expect(audio().getAttribute('src')).toBe('https://s3.example/1-a.mp3');
    expect(audio().playbackRate).toBe(2);
    expect(button.textContent).toBe('2×');

    await letGo(button);
    expect(audio().playbackRate).toBe(1);
    expect(window.HTMLMediaElement.prototype.pause).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Pause Voice 1' })).not.toBeNull();
  });

  it('plays and pauses at normal speed on a short press, as before', async () => {
    renderScreen();
    const button = screen.getByRole('button', { name: 'Play a sample of Voice 1' });

    await pressFor(button, HOLD_MS / 2);
    await letGo(button);
    expect(audio().playbackRate).toBe(1);
    expect(screen.getByRole('button', { name: 'Pause Voice 1' })).not.toBeNull();

    await pressFor(button, HOLD_MS / 2);
    await letGo(button);
    expect(window.HTMLMediaElement.prototype.pause).toHaveBeenCalled();
  });

  it('does the same with the space bar held down', async () => {
    renderScreen();
    const button = screen.getByRole('button', { name: 'Play a sample of Voice 1' });

    fireEvent.keyDown(button, { key: ' ' });
    await act(async () => { jest.advanceTimersByTime(HOLD_MS); });
    expect(audio().playbackRate).toBe(2);

    fireEvent.keyUp(button, { key: ' ' });
    fireEvent.click(button);
    await act(async () => {});
    expect(audio().playbackRate).toBe(1);
    expect(window.HTMLMediaElement.prototype.pause).not.toHaveBeenCalled();
  });

  it('plays a sample twice as fast from its own line too', async () => {
    renderScreen(job, EACH);
    fireEvent.click(screen.getAllByRole('button', { name: text(messages.tagEachSample) })[0]);
    const pill = screen.getByRole('button', { name: 'Play sample 2 of Voice 1' });

    await pressFor(pill, HOLD_MS);
    expect(audio().getAttribute('src')).toBe('https://s3.example/1-b.mp3');
    expect(audio().playbackRate).toBe(2);
    expect(pill.textContent).toBe('2×Sample 2');

    await letGo(pill);
    expect(audio().playbackRate).toBe(1);
    expect(window.HTMLMediaElement.prototype.pause).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Pause sample 2 of Voice 1' })).not.toBeNull();
  });
});

describe('the hint to hold a play button for 2×', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    window.localStorage.clear();
    // Voice 1 has two samples: the hint about them would come first. It has done its job here.
    window.localStorage.setItem(SAMPLES_HINT.store, JSON.stringify({ shown: 0, learned: true }));
  });
  afterEach(() => { jest.useRealTimers(); });

  const hint = () => screen.queryByText(text(messages.holdForSpeed));
  const voice1 = () => screen.getByRole('button', { name: /^(Play a sample of|Pause) Voice 1$/ });
  const tap = async (button: HTMLElement) => {
    fireEvent.click(button);
    await act(async () => {});
  };
  const wait = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };

  it('shows over the play button when a sample starts, and goes by itself after a few seconds', async () => {
    renderScreen();
    expect(hint()).toBeNull();

    await tap(voice1());
    expect(within(voice1().parentElement as HTMLElement).getByText(text(messages.holdForSpeed))).not.toBeNull();

    await wait(HOLD_HINT.ms + HINT_LEAVE_MS);
    expect(hint()).toBeNull();
  });

  it('goes when the sample is paused', async () => {
    renderScreen();
    await tap(voice1());
    await tap(voice1());
    await wait(HINT_LEAVE_MS);
    expect(hint()).toBeNull();
  });

  it('comes only the first few times', async () => {
    renderScreen();
    for (let time = 0; time < HOLD_HINT.times; time += 1) {
      await tap(voice1()); // eslint-disable-line no-await-in-loop
      expect(hint()).not.toBeNull();
      await tap(voice1()); // eslint-disable-line no-await-in-loop
      await wait(HINT_LEAVE_MS); // eslint-disable-line no-await-in-loop
    }
    await tap(voice1());
    expect(hint()).toBeNull();
  });

  it('never comes again once a play button has been held down', async () => {
    renderScreen();
    const voice2 = screen.getByRole('button', { name: 'Play a sample of Voice 2' });
    fireEvent.pointerDown(voice2);
    await wait(HOLD_MS);
    fireEvent.pointerUp(voice2);
    await tap(voice2);

    await tap(voice1());
    expect(hint()).toBeNull();
  });

  it('shows over a sample’s own play button too', async () => {
    renderScreen(job, EACH);
    fireEvent.click(screen.getAllByRole('button', { name: text(messages.tagEachSample) })[0]);

    await tap(screen.getByRole('button', { name: 'Play sample 2 of Voice 1' }));
    const pill = screen.getByRole('button', { name: 'Pause sample 2 of Voice 1' });
    expect(within(pill.parentElement as HTMLElement).getByText(text(messages.holdForSpeed))).not.toBeNull();
  });
});

describe('where the samples come from', () => {
  // Voice 1 speaks from 0 to 600 s and from 1200 to 1500 s: the service cut its three samples at 3:10, 6:30 and 22:20.
  const threeSamples = {
    ...job,
    speakerGroups: [
      { group: '1', minutes: 95.4, samples: ['https://s3.example/1-a.mp3', 'https://s3.example/1-b.mp3', 'https://s3.example/1-c.mp3'] },
      job.speakerGroups[1],
    ],
  } as api.Job;

  it('marks each sample on its voice’s lane, where it was cut from, and plays it from there', async () => {
    const user = userEvent.setup();
    renderScreen(threeSamples);

    const mark = await screen.findByRole('button', { name: 'Play sample 2 of Voice 1, from 6:30' });
    expect(mark.getAttribute('title')).toBe('Sample 2, at 6:30');
    expect(screen.getByRole('button', { name: 'Play sample 1 of Voice 1, from 3:10' })).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Play sample 3 of Voice 1, from 22:20' })).not.toBeNull();

    await user.click(mark);
    expect(document.querySelector('audio')?.getAttribute('src')).toBe('https://s3.example/1-b.mp3');
    expect(mark.getAttribute('aria-current')).toBe('true');
  });

  it('offers to tag each sample under the answers it changes', () => {
    renderScreen(job, EACH);
    const link = within(row('Voice 1')).getByRole('button', { name: text(messages.tagEachSample) });
    // eslint-disable-next-line no-bitwise
    expect(who('Voice 1').compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe('the hint to listen to a voice’s other samples', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    window.localStorage.clear();
  });
  afterEach(() => { jest.useRealTimers(); });

  const threeSamples = {
    ...job,
    speakerGroups: [
      { group: '1', minutes: 95.4, samples: ['https://s3.example/1-a.mp3', 'https://s3.example/1-b.mp3', 'https://s3.example/1-c.mp3'] },
      job.speakerGroups[1],
    ],
  } as api.Job;
  const others = () => screen.queryByText('Listen to samples 2 and 3 too');
  const play = (voice: string) => screen.getByRole('button', { name: new RegExp(`^(Play a sample of|Pause) ${voice}$`) });
  const tap = async (button: HTMLElement) => {
    fireEvent.click(button);
    await act(async () => {});
  };
  const wait = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };

  it('points to them when the first sample starts, before the hint to hold for 2×', async () => {
    renderScreen(threeSamples);
    await tap(play('Voice 1'));
    expect(others()).not.toBeNull();
    expect(screen.queryByText(text(messages.holdForSpeed))).toBeNull();

    await wait(SAMPLES_HINT.ms + HINT_LEAVE_MS);
    expect(others()).toBeNull();
  });

  it('goes when another voice starts', async () => {
    renderScreen(threeSamples);
    await tap(play('Voice 1'));
    expect(others()).not.toBeNull();

    await tap(play('Voice 2'));
    await wait(HINT_LEAVE_MS);
    expect(others()).toBeNull();
    expect(document.querySelector('.recording-voices__pin--beckon')).toBeNull();
  });

  it('never comes again once another sample has been played', async () => {
    renderScreen(threeSamples);
    await tap(play('Voice 1'));
    await tap(screen.getByRole('button', { name: /^Play sample 2 of Voice 1/ }));
    await wait(HINT_LEAVE_MS);
    expect(others()).toBeNull();

    await tap(screen.getByRole('button', { name: /^Play sample 1 of Voice 1/ }));
    expect(others()).toBeNull();
  });

  it('comes only the first few times', async () => {
    renderScreen(threeSamples);
    for (let time = 0; time < SAMPLES_HINT.times; time += 1) {
      await tap(play('Voice 1')); // eslint-disable-line no-await-in-loop
      expect(others()).not.toBeNull();
      await tap(play('Voice 1')); // eslint-disable-line no-await-in-loop
      await wait(HINT_LEAVE_MS); // eslint-disable-line no-await-in-loop
    }
    await tap(play('Voice 1'));
    expect(others()).toBeNull();
  });

  it('leaves a voice with one sample to the hint to hold for 2×', async () => {
    renderScreen(threeSamples);
    await tap(play('Voice 2'));
    expect(screen.queryByText(/^Listen to sample/)).toBeNull();
    expect(screen.getByText(text(messages.holdForSpeed))).not.toBeNull();
  });
});
