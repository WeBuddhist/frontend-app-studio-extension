import { useIntl } from '@edx/frontend-platform/i18n';
import { Icon } from '@openedx/paragon';
import { Check, Info } from '@openedx/paragon/icons';

import type { Job } from '../data/api';
import stepMessages from '../messages';
import ProgressLine from '../ProgressLine';
import type { Progress } from '../ProgressLine';
import RecordingProgress from '../RecordingProgress';
import { currentStep } from '../steps';
import FormRow from '../upload/FormRow';
import useMinutesLeft from '../useMinutesLeft';
import messages from './messages';

type MessageDescriptor = typeof messages.queuedTitle;

/** A part of a step, and where it ends in the percentage the service reports for that step. */
interface Stage {
  name: MessageDescriptor;
  end: number;
  /** It goes through the recording from start to end, so its progress is a place in the recording. */
  throughRecording?: boolean;
}

/** What the screen shows for the step the service is working on. */
interface Phase {
  title: MessageDescriptor;
  /**
   * It works through the recording's sound, so the recording is shown, and its sound line fills. The last two steps
   * make the course instead: a sound line would mean nothing there.
   */
  onSound: boolean;
  stages: Stage[];
  /** From where the percentage rises evenly, so the time left can be told from it. */
  evenFrom: number;
  /** What the author does after it, and on which step. */
  next: { step: MessageDescriptor; what: MessageDescriptor };
}

// The service counts downloading and decoding the recording as the first tenth of a run's first step
// (PREPARE_SHARE in the studio tool service).
const PREPARED = 10;

/** A recording shorter than this is listened to in a minute or so: "about 1 of 2 min" would only flicker by. */
const LONG_MINUTES = 10;

// Where each part ends follows what the service reports (job.py, voices.py and clean.py there), not an even share:
// most of a step is one long part, and the short ones around it have little or no progress of their own.
const phaseFor = (job: Job): Phase | null => {
  switch (currentStep(job)) {
    // Listening takes it to 91 %; then the voices are grouped, and their samples cut once it is at 100 %.
    case 'findSpeakers':
      return {
        title: messages.findSpeakersTitle,
        onSound: true,
        stages: [
          { name: messages.stagePrepare, end: PREPARED },
          { name: messages.stageListenVoices, end: 90, throughRecording: true },
          { name: messages.stageGroupVoices, end: 100 },
          { name: messages.stageVoiceSamples, end: 100 },
        ],
        evenFrom: PREPARED,
        next: { step: stepMessages.stepTagVoices, what: messages.nextTagVoices },
      };
    // The noise is learned before the first minute is cleaned.
    case 'clean':
      return {
        title: messages.cleanTitle,
        onSound: true,
        stages: [
          { name: messages.stagePrepare, end: PREPARED },
          { name: messages.stageLearnNoise, end: PREPARED + 1 },
          { name: messages.stageRemoveNoise, end: 100, throughRecording: true },
        ],
        evenFrom: PREPARED,
        next: { step: stepMessages.stepTranscript, what: messages.nextTranscript },
      };
    case 'transcribe': {
      // With prayer texts (and voices to tag) the chanting is written down too, then matched to them.
      const prayers = job.details.multipleSpeakers && (job.prayerTexts?.length ?? 0) > 0;
      return {
        title: messages.transcribeTitle,
        onSound: true,
        stages: [
          ...(job.details.multipleSpeakers
            ? [{ name: prayers ? messages.stageTeacherAndChantingParts : messages.stageTeacherParts, end: 1 }] : []),
          { name: prayers ? messages.stageTranscribeWithChanting : messages.stageTranscribe, end: 100 },
          ...(job.details.teacherLanguage === 'bo' ? [{ name: messages.stageSpelling, end: 100 }] : []),
          ...(prayers ? [{ name: messages.stageMatchPrayers, end: 100 }] : []),
        ],
        evenFrom: 0,
        next: { step: stepMessages.stepTranscript, what: messages.nextTranscript },
      };
    }
    // The service's outline is the first 30 % (one long request, with no progress of its own), the lessons
    // the rest.
    case 'shape':
      return {
        title: messages.suggestTitle,
        onSound: false,
        stages: [{ name: messages.stageTopicBreaks, end: 30 }, { name: messages.stageDraftLessons, end: 100 }],
        evenFrom: 30,
        next: { step: stepMessages.stepShape, what: messages.nextShape },
      };
    // Getting the recordings ready is the first 10 %, cutting up to 95 %, then Studio writes the course.
    case 'course':
      return {
        title: messages.buildTitle,
        onSound: false,
        stages: [
          { name: messages.stagePrepare, end: PREPARED },
          { name: messages.stageCutAudio, end: 95 },
          { name: messages.stageWriteCourse, end: 100 },
        ],
        evenFrom: PREPARED,
        next: { step: stepMessages.stepCourse, what: messages.nextCourse },
      };
    default:
      return null;
  }
};

interface ProgressScreenProps {
  job: Job;
}

/**
 * While the service works on a step: how far it is, which part of it is being done, and what the author does next.
 * The page keeps the job up to date; this screen only shows it.
 */
const ProgressScreen = ({ job }: ProgressScreenProps) => {
  const intl = useIntl();
  const phase = phaseFor(job);
  const queued = job.status === 'queued' || !phase;
  const percent = queued ? 0 : Math.min(100, Math.max(0, Math.round(job.progress)));
  // The service reports every few seconds and the page asks every few, so it takes a while to see its speed.
  const minutesLeft = useMinutesLeft(percent, { from: phase?.evenFrom, seconds: 15, gain: 3 });
  const title = intl.formatMessage(queued || !phase ? messages.queuedTitle : phase.title);
  const length = job.durationSeconds ? Math.max(1, Math.round(job.durationSeconds / 60)) : null;
  const prayerCount = job.prayerTexts?.length ?? 0;

  let state: Progress['state'] = 'moving';
  let soFar = intl.formatMessage(messages.percent, { percent });
  if (queued) {
    state = 'waiting';
    soFar = intl.formatMessage(messages.notStarted);
  } else if (percent === 0) {
    // Until the service sends its first percentage, show movement, not "0%".
    state = 'starting';
    soFar = intl.formatMessage(messages.starting);
  } else if (percent === 100) {
    // The step is at work for as long as its status says so: the last part comes after the last percentage.
    state = 'finishing';
    soFar = intl.formatMessage(messages.finishing);
  }

  const progress: Progress = {
    state,
    percent,
    label: title,
    soFar,
    left: state === 'moving' && minutesLeft !== null
      ? intl.formatMessage(messages.minutesLeft, { minutes: minutesLeft }) : '',
  };

  const stages = phase?.stages ?? [];
  // The part being done: the first that hasn't ended. The last one ends with the step, when this screen goes.
  const current = queued ? -1 : stages.findIndex(({ end }, index) => percent < end || index === stages.length - 1);
  const stageState = (index: number) => {
    if (index === current) { return 'current'; }
    return index < current ? 'done' : 'pending';
  };
  // "about 27 of 60 min": how far into the recording it has come.
  const place = (index: number) => {
    if (index !== current || !stages[index].throughRecording || !length || length < LONG_MINUTES) { return null; }
    const start = index ? stages[index - 1].end : 0;
    const done = Math.floor((length * (percent - start)) / (stages[index].end - start));
    return done > 0 ? intl.formatMessage(messages.placeInRecording, { done, total: length }) : null;
  };

  return (
    <section className="recording-processing">
      <div className="recording-processing__intro">
        {/* Read out when the next step begins. */}
        <div role="status"><h2 className="recording-processing__title">{title}</h2></div>
        {queued && <p className="recording-processing__lead">{intl.formatMessage(messages.queuedIntro)}</p>}
        {/* What the author most needs to know here: nobody has to wait at this page. So it stands out. */}
        <p className="recording-processing__notice">
          <Icon src={Info} className="recording-processing__notice-icon" />
          <span>
            <strong>{intl.formatMessage(messages.canClose)}</strong>
            {' '}
            {intl.formatMessage(messages.inBackground)}
          </span>
        </p>
      </div>

      {/* By status: the next step's line starts empty, instead of running back from full. */}
      {phase && !phase.onSound ? <ProgressLine key={job.status} {...progress} /> : (
        <RecordingProgress
          key={job.status}
          filename={job.originalFilename}
          about={[
            length && intl.formatMessage(messages.recordingLength, { minutes: length }),
            prayerCount > 0 && intl.formatMessage(messages.prayerTextCount, { count: prayerCount }),
          ].filter(Boolean).join(', ')}
          {...progress}
        />
      )}

      {phase && (
        <div className="recording-processing__rows">
          <FormRow id="recording-processing-step" title={intl.formatMessage(messages.thisStep)}>
            <ul className="recording-processing__stages">
              {stages.map(({ name }, index) => {
                const stage = stageState(index);
                const reached = place(index);
                return (
                  <li
                    key={name.id}
                    className={`recording-processing__stage recording-processing__stage--${stage}`}
                    aria-current={stage === 'current' ? 'step' : undefined}
                  >
                    <span className="recording-processing__marker" aria-hidden="true">
                      {stage === 'done' && <Icon src={Check} className="recording-processing__check" />}
                    </span>
                    <span>
                      {intl.formatMessage(name)}
                      {stage === 'done' && (
                        <span className="sr-only"> {intl.formatMessage(stepMessages.stepDone)}</span>
                      )}
                      {reached && <>{' '}<span className="recording-processing__place">{reached}</span></>}
                    </span>
                  </li>
                );
              })}
            </ul>
          </FormRow>
          <FormRow id="recording-processing-next" title={intl.formatMessage(messages.yourTurn)}>
            <div>
              <p className="recording-processing__next-step">{intl.formatMessage(phase.next.step)}</p>
              <p className="recording-processing__next-what">{intl.formatMessage(phase.next.what)}</p>
            </div>
          </FormRow>
        </div>
      )}
    </section>
  );
};

export default ProgressScreen;
