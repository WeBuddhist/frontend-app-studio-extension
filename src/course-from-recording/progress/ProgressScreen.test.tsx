import { IntlProvider } from '@edx/frontend-platform/i18n';
import { act, render, screen } from '@testing-library/react';

import type { Job } from '../data/api';
import ProgressScreen from './ProgressScreen';
import messages from './messages';

const job = (changes: Partial<Job>, multipleSpeakers = false, teacherLanguage: 'bo' | 'en' = 'bo'): Job => ({
  id: 'job-1',
  status: 'queued',
  progress: 0,
  speakerLabels: {},
  details: { teacher: 'Geshe Tenzin', multipleSpeakers, teacherLanguage },
  ...changes,
} as Job);

const screenFor = (value: Job) => (
  <IntlProvider locale="en">
    <ProgressScreen job={value} />
  </IntlProvider>
);

const renderScreen = (value: Job) => render(screenFor(value));

const stageState = (message: { defaultMessage?: string }) => (
  // The name, with "(done)" for screen readers or how far it is after it.
  screen.getByText((_text, element) => (
    element?.tagName === 'LI' && Boolean(element.textContent?.startsWith(message.defaultMessage as string))
  )).className
);

it('says a queued recording is waiting for its turn, without a progress bar', () => {
  renderScreen(job({ status: 'queued' }));

  expect(screen.getByRole('heading', { name: messages.queuedTitle.defaultMessage })).not.toBeNull();
  expect(screen.queryByRole('progressbar')).toBeNull();
  expect(stageState(messages.stagePrepare)).toContain('--pending');
  expect(stageState(messages.stageLearnNoise)).toContain('--pending');
});

it('shows the step being worked on, how far it is, and which of its parts are done', () => {
  renderScreen(job({ status: 'finding_speakers', progress: 50 }, true));

  expect(screen.getByRole('heading', { name: messages.findSpeakersTitle.defaultMessage })).not.toBeNull();
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('50');
  expect(screen.getByText('50%')).not.toBeNull();
  expect(stageState(messages.stagePrepare)).toContain('--done');
  // Listening takes most of the step: the service is at it until about 90 %.
  expect(stageState(messages.stageListenVoices)).toContain('--current');
  expect(stageState(messages.stageGroupVoices)).toContain('--pending');
  expect(stageState(messages.stageVoiceSamples)).toContain('--pending');
});

it('groups the voices after listening, and is still at work on the samples at 100%', () => {
  const { rerender } = renderScreen(job({ status: 'finding_speakers', progress: 91 }, true));
  expect(stageState(messages.stageListenVoices)).toContain('--done');
  expect(stageState(messages.stageGroupVoices)).toContain('--current');

  rerender(screenFor(job({ status: 'finding_speakers', progress: 100 }, true)));
  expect(stageState(messages.stageGroupVoices)).toContain('--done');
  expect(stageState(messages.stageVoiceSamples)).toContain('--current');
  expect(screen.getByText(messages.finishing.defaultMessage as string)).not.toBeNull();
  expect(screen.queryByText('100%')).toBeNull();
});

it('says how far into a long recording it has come', () => {
  const { rerender } = renderScreen(job({ status: 'finding_speakers', progress: 50, durationSeconds: 3600 }, true));
  expect(screen.getByText('about 30 of 60 min')).not.toBeNull();

  // Not for a short one, nor while the voices are grouped, which doesn't go through the recording.
  rerender(screenFor(job({ status: 'finding_speakers', progress: 50, durationSeconds: 120 }, true)));
  expect(screen.queryByText(/^about/)).toBeNull();
  rerender(screenFor(job({ status: 'finding_speakers', progress: 95, durationSeconds: 3600 }, true)));
  expect(screen.queryByText(/^about/)).toBeNull();
});

describe('the time left', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const later = (seconds: number) => act(() => { jest.advanceTimersByTime(seconds * 1000); });
  const at = (progress: number, status: Job['status'] = 'finding_speakers') => screenFor(job({ status, progress }, true));

  it('is said once its speed is known, and not from getting the recording ready', () => {
    const { rerender } = render(at(4));
    later(60);
    rerender(at(10));
    expect(screen.queryByText(/left in this step/)).toBeNull();
    rerender(at(20));
    later(60);
    rerender(at(30)); // ten percent a minute
    expect(screen.getByText('About 7 minutes left in this step')).not.toBeNull();
  });

  it('is taken back when nothing moves any more, and at the next step', () => {
    const { rerender } = render(at(20));
    later(60);
    rerender(at(30));
    expect(screen.getByText('About 7 minutes left in this step')).not.toBeNull();
    later(61);
    expect(screen.queryByText(/left in this step/)).toBeNull();

    rerender(at(40));
    expect(screen.getByText(/left in this step/)).not.toBeNull();
    rerender(at(5, 'cleaning'));
    expect(screen.queryByText(/left in this step/)).toBeNull();
  });
});

it.each(
  ['queued', 'finding_speakers', 'cleaning', 'transcribing', 'suggesting', 'cutting_audio', 'writing_course'] as const,
)('says that the page can be closed, in a notice that stands out: %s', (status) => {
  renderScreen(job({ status, progress: 20 }, true));
  const point = screen.getByText(messages.canClose.defaultMessage as string);
  expect(point.tagName).toBe('STRONG');
  expect(point.closest('.recording-processing__notice')?.textContent)
    .toBe(`${messages.canClose.defaultMessage} ${messages.inBackground.defaultMessage}`);
});

it('says what the author does next', () => {
  const { rerender } = renderScreen(job({ status: 'finding_speakers', progress: 20 }, true));
  expect(screen.getByRole('region', { name: messages.yourTurn.defaultMessage }).textContent)
    .toContain(`Tag voices${messages.nextTagVoices.defaultMessage}`);

  rerender(screenFor(job({ status: 'cleaning', progress: 20 }, true)));
  expect(screen.getByText(messages.nextTranscript.defaultMessage as string)).not.toBeNull();
});

it('lists the parts of transcription that apply to the recording', () => {
  renderScreen(job({ status: 'transcribing', progress: 10 }, true, 'bo'));
  expect(stageState(messages.stageTeacherParts)).toContain('--done');
  expect(screen.getByText(messages.stageSpelling.defaultMessage as string)).not.toBeNull();
});

it('has no teacher parts or Tibetan spelling check for one English speaker', () => {
  renderScreen(job({ status: 'transcribing', progress: 10 }, false, 'en'));
  expect(screen.queryByText(messages.stageTeacherParts.defaultMessage as string)).toBeNull();
  expect(screen.queryByText(messages.stageSpelling.defaultMessage as string)).toBeNull();
});

it('shows movement, not 0%, until the first progress arrives', () => {
  renderScreen(job({ status: 'cleaning', progress: 0 }));

  expect(screen.getByText(messages.starting.defaultMessage as string)).not.toBeNull();
  expect(screen.queryByText('0%')).toBeNull();
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBeNull();
});

it('names the recording and its length', () => {
  renderScreen(job({
    status: 'cleaning', progress: 10, originalFilename: 'Day 1.mp3', durationSeconds: 3600,
  }));
  expect(screen.getByText('Day 1.mp3')).not.toBeNull();
  expect(screen.getByText('60 min')).not.toBeNull();
});

describe('the recording, with its sound line', () => {
  const soundLine = () => document.querySelector('.recording-processing__line--sound');
  const recording = { originalFilename: 'Day 1.mp3', durationSeconds: 3600, progress: 40 };

  it.each(['finding_speakers', 'cleaning', 'transcribing'] as const)('is shown while it is gone through: %s', (status) => {
    renderScreen(job({ ...recording, status }, true));
    expect(screen.getByText('Day 1.mp3')).not.toBeNull();
    expect(soundLine()).not.toBeNull();
  });

  it.each(['suggesting', 'cutting_audio', 'writing_course'] as const)('isn’t while the course is made: %s', (status) => {
    renderScreen(job({ ...recording, status, courseApproved: status !== 'suggesting' }, true));
    expect(screen.queryByText('Day 1.mp3')).toBeNull();
    expect(soundLine()).toBeNull();
    // A plain bar says how far it is.
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('40');
    expect(screen.getByText('40%')).not.toBeNull();
  });

  it('is there for a recording waiting for its turn, and not for a course that is', () => {
    const { rerender } = renderScreen(job({ ...recording, status: 'queued' }, true));
    expect(soundLine()).not.toBeNull();

    rerender(screenFor(job({ ...recording, status: 'queued', courseApproved: true }, true)));
    expect(soundLine()).toBeNull();
    expect(screen.getByText(messages.notStarted.defaultMessage as string)).not.toBeNull();
  });
});

it('starts a run by getting the recording ready, as the first tenth of the step', () => {
  const { rerender } = renderScreen(job({ status: 'cleaning', progress: 5 }));
  expect(stageState(messages.stagePrepare)).toContain('--current');
  expect(stageState(messages.stageLearnNoise)).toContain('--pending');

  rerender(screenFor(job({ status: 'cleaning', progress: 10 })));
  expect(stageState(messages.stagePrepare)).toContain('--done');
  expect(stageState(messages.stageLearnNoise)).toContain('--current');

  // The noise is learned before any of it is removed, so from then on it is being removed.
  rerender(screenFor(job({ status: 'cleaning', progress: 12 })));
  expect(stageState(messages.stageLearnNoise)).toContain('--done');
  expect(stageState(messages.stageRemoveNoise)).toContain('--current');
});

it('suggesting a course: the outline first, then each lesson', () => {
  renderScreen(job({ status: 'suggesting', progress: 30, downloads: { transcriptJson: 'x' } }));

  expect(screen.getByRole('heading', { name: messages.suggestTitle.defaultMessage })).not.toBeNull();
  expect(stageState(messages.stageTopicBreaks)).toContain('--done');
  expect(stageState(messages.stageDraftLessons)).toContain('--current');
});

it('suggesting a course: the outline is one step until the service reports it done', () => {
  renderScreen(job({ status: 'suggesting', progress: 5, downloads: { transcriptJson: 'x' } }));
  expect(stageState(messages.stageTopicBreaks)).toContain('--current');
  expect(stageState(messages.stageDraftLessons)).toContain('--pending');
});

it('building the course: the audio is cut, then Studio adds it as a draft', () => {
  renderScreen(job({ status: 'cutting_audio', progress: 50, courseApproved: true }));
  expect(screen.getByRole('heading', { name: messages.buildTitle.defaultMessage })).not.toBeNull();
  expect(stageState(messages.stageCutAudio)).toContain('--current');
});

it('while Studio writes the course, that is the part being worked on', () => {
  renderScreen(job({ status: 'writing_course', progress: 95, courseApproved: true }));
  expect(stageState(messages.stageCutAudio)).toContain('--done');
  expect(stageState(messages.stageWriteCourse)).toContain('--current');
});

it('with prayer texts, transcribing includes the chanting and ends by matching it', () => {
  const prayerTexts = [{ id: 'p1', name: 'Four Immeasurables' }];
  renderScreen(job({ status: 'transcribing', progress: 10, prayerTexts }, true, 'bo'));

  expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
    `${messages.stageTeacherAndChantingParts.defaultMessage} (done)`,
    messages.stageTranscribeWithChanting.defaultMessage,
    messages.stageSpelling.defaultMessage,
    messages.stageMatchPrayers.defaultMessage,
  ]);
});

it('names how many prayer texts came with the recording, on every step', () => {
  const prayerTexts = [{ id: 'p1', name: 'Four Immeasurables' }, { id: 'p2', name: 'Refuge' }];
  renderScreen(job({
    status: 'queued', originalFilename: 'Day 1.mp3', durationSeconds: 60, prayerTexts,
  }, true));

  expect(screen.getByText('1 min, 2 prayer texts')).not.toBeNull();
});

it('says nothing of prayers for a recording without them', () => {
  renderScreen(job({ status: 'cleaning', progress: 20, originalFilename: 'Day 1.mp3' }, true));
  expect(screen.queryByText(/prayer text/)).toBeNull();
  expect(screen.queryByText(messages.stageMatchPrayers.defaultMessage as string)).toBeNull();
});
