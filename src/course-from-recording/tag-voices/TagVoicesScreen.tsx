import { useMemo, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { useIntl } from '@edx/frontend-platform/i18n';
import { Alert, Button, Icon } from '@openedx/paragon';
import { Error as ErrorIcon, Pause, PlayArrow } from '@openedx/paragon/icons';

import ChoiceCards from '../ChoiceCards';
import { apiErrorMessage, tagVoices } from '../data/api';
import { clock } from '../data/format';
import useServiceFile from '../data/useServiceFile';
import type { Job, SpeakerGroup, SpeakerLabel } from '../data/api';
import { lanesOf, lengthOf, marksFor } from './lanes';
import type { Turn, Waveform } from './lanes';
import messages from './messages';
import useSamplePlayer from './useSamplePlayer';
import VoiceLane from './VoiceLane';

const LABELS: { value: SpeakerLabel; message: typeof messages.labelTeacher }[] = [
  { value: 'teacher', message: messages.labelTeacher },
  { value: 'translator', message: messages.labelTranslator },
  { value: 'chanting', message: messages.labelChanting },
  { value: 'other', message: messages.labelOther },
];

/** The voice's choices are radio buttons of this name; ChoiceCards gives each its id from it. */
const choiceName = (group: string) => `recording-voice-${group}`;

interface TagVoicesScreenProps {
  job: Job;
  /** Called with the queued job once the tags are saved. */
  onTagged: (job: Job) => void;
  /** The sample links expire after an hour; called to fetch fresh ones when a sample won't play. */
  onSamplesExpired: () => void;
}

/**
 * Recordings with more than one speaker: the service has grouped the voices and the job waits here.
 * The author sees where each voice speaks, plays a few short samples, and says who it is; only the
 * teacher is transcribed (and the chanting, with prayer texts to match it to).
 */
const TagVoicesScreen = ({ job, onTagged, onSamplesExpired }: TagVoicesScreenProps) => {
  const intl = useIntl();
  const player = useSamplePlayer(onSamplesExpired);
  const [labels, setLabels] = useState<Record<string, SpeakerLabel>>({});
  const [untagged, setUntagged] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  // Which of each voice's samples its play button plays: the last one asked for.
  const [sampleIndex, setSampleIndex] = useState<Record<string, number>>({});

  const { data: timeline, isLoading: timelineLoading } = useServiceFile<Turn[]>(
    job.id,
    'timeline',
    job.downloads?.timeline,
  );
  // Recordings processed before the waveform was added have none: their lanes are as high everywhere.
  const { data: waveform, isLoading: waveformLoading } = useServiceFile<Waveform>(
    job.id,
    'waveform',
    job.downloads?.waveform,
  );
  // Until both are there the lanes are empty, so nothing moves when they come.
  const lanesLoading = timelineLoading || waveformLoading;
  const lanes = useMemo(
    () => (timeline?.length && !lanesLoading ? lanesOf(timeline, waveform) : null),
    [timeline, waveform, lanesLoading],
  );
  const total = lengthOf(timeline ?? []);

  // With prayer texts the chanting is written down too, and matched to them.
  const prayerNames = (job.prayerTexts ?? []).map((prayer) => prayer.name);
  const withPrayers = prayerNames.length > 0;
  const isWritten = (label: SpeakerLabel) => label === 'teacher' || (label === 'chanting' && withPrayers);

  // "25 s" for a short voice, "12 min" for a long one.
  const duration = (minutes: number) => (
    minutes < 1.5
      ? intl.formatMessage(messages.durationSeconds, { seconds: Math.max(1, Math.round(minutes * 60)) })
      : intl.formatMessage(messages.durationMinutes, { minutes: Math.round(minutes) })
  );
  const minutesOf = (label: SpeakerLabel) => job.speakerGroups
    .filter(({ group }) => labels[group] === label)
    .reduce((sum, { minutes }) => sum + minutes, 0);
  const teacherMinutes = minutesOf('teacher');
  const chantingMinutes = withPrayers ? minutesOf('chanting') : 0;
  const missing = job.speakerGroups.map(({ group }) => group).filter((group) => !labels[group]);
  const noChanting = withPrayers && !missing.length && !Object.values(labels).includes('chanting');

  const choose = (group: string, label: SpeakerLabel) => {
    setLabels((current) => ({ ...current, [group]: label }));
    setUntagged((current) => current.filter((item) => item !== group));
    setError('');
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setUntagged(missing);
    if (missing.length) {
      // With many voices the one that was missed can be far from the button: go there.
      const choice = document.getElementById(`${choiceName(missing[0])}-${LABELS[0].value}`);
      choice?.focus({ preventScroll: true });
      choice?.scrollIntoView?.({ block: 'center' });
      return;
    }
    if (!Object.values(labels).includes('teacher')) {
      setError(intl.formatMessage(messages.errorNoTeacher));
      return;
    }
    setSaving(true);
    setError('');
    player.pause();
    try {
      onTagged(await tagVoices(job.id, labels));
    } catch (saveError) {
      setError(apiErrorMessage(saveError, intl.formatMessage(messages.errorSave)));
      setSaving(false);
    }
  };

  const voiceRow = ({ group, minutes, samples }: SpeakerGroup, index: number) => {
    const voice = intl.formatMessage(messages.voiceName, { number: index + 1 });
    const label = labels[group];
    const lane = lanes?.[group];
    const current = sampleIndex[group] ?? 0;
    const sampleKey = (number: number) => `${group}-${number}`;
    const isCurrent = player.sample === sampleKey(current);
    const isPlaying = isCurrent && player.playing;
    const played = isCurrent ? player.played : 0;
    const time = duration(minutes);

    return (
      <li key={group} className="recording-voices__voice">
        <div className="recording-voices__who">
          <button
            type="button"
            className={`recording-voices__play${isPlaying ? ' recording-voices__play--active' : ''}`}
            style={{ '--recording-played': `${Math.round(played * 100)}%` } as CSSProperties}
            aria-label={intl.formatMessage(isPlaying ? messages.pauseVoice : messages.playVoice, { voice })}
            onClick={() => (isPlaying ? player.pause() : player.play(sampleKey(current), samples[current]))}
          >
            <Icon src={isPlaying ? Pause : PlayArrow} />
          </button>
          <div className="recording-voices__info">
            <h3 className="recording-voices__name">{voice}</h3>
            <p className="recording-voices__meta">
              {label
                ? intl.formatMessage(isWritten(label) ? messages.timeWritten : messages.timeNotWritten, { time })
                : time}
            </p>
            {samples.length > 1 && (
              <div
                className="recording-voices__samples"
                role="group"
                aria-label={intl.formatMessage(messages.samplesOf, { voice })}
              >
                <span className="recording-voices__samples-label" aria-hidden="true">
                  {intl.formatMessage(messages.samples)}
                </span>
                {samples.map((url, number) => (
                  <button
                    key={sampleKey(number)}
                    type="button"
                    className={`recording-voices__sample${number === current ? ' recording-voices__sample--current' : ''}`}
                    aria-label={intl.formatMessage(messages.playSample, { number: number + 1, voice })}
                    aria-current={number === current}
                    onClick={() => {
                      setSampleIndex((chosen) => ({ ...chosen, [group]: number }));
                      player.play(sampleKey(number), url);
                    }}
                  >
                    {number + 1}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="recording-voices__answer">
          {lanesLoading && <div className="recording-voices__lane" />}
          {lane && (
            <VoiceLane
              bars={lane.bars}
              label={intl.formatMessage(messages.laneLabel, {
                voice, times: lane.times, first: clock(lane.first), last: clock(lane.last),
              })}
              outcome={label && (isWritten(label) ? 'written' : 'left-out')}
            />
          )}
          <span id={`${choiceName(group)}-question`} className="sr-only">
            {intl.formatMessage(messages.whoIsThisVoice, { voice })}
          </span>
          <ChoiceCards<SpeakerLabel>
            inline
            name={choiceName(group)}
            labelledBy={`${choiceName(group)}-question`}
            choices={LABELS.map(({ value, message }) => ({ value, label: intl.formatMessage(message) }))}
            value={label ?? ''}
            onChange={(value) => choose(group, value)}
            disabled={saving}
            note={label === 'chanting' && withPrayers
              ? intl.formatMessage(messages.prayersNote, { names: prayerNames.join(', ') }) : undefined}
            error={untagged.includes(group) && (
              <p className="recording-voices__error" role="alert">
                <Icon src={ErrorIcon} className="recording-voices__error-icon" />
                {intl.formatMessage(messages.errorUntagged)}
              </p>
            )}
          />
        </div>
      </li>
    );
  };

  return (
    <form className="recording-voices" onSubmit={onSubmit} noValidate>
      <div>
        <h2 className="recording-voices__title">{intl.formatMessage(messages.title)}</h2>
        <p className="recording-voices__intro">
          {intl.formatMessage(withPrayers ? messages.introWithPrayers : messages.intro, {
            count: job.speakerGroups.length,
          })}
        </p>
      </div>

      {/* One player for every sample, so only one plays at a time. */}
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <audio className="recording-voices__player" {...player.audioProps} />

      <div>
        {(lanes || lanesLoading) && (
          <div className="recording-voices__axis" aria-hidden="true">
            <span className="recording-voices__file">{job.originalFilename}</span>
            <div className="recording-voices__marks">
              {lanes && marksFor(total).map((at) => (
                <span key={at} className="recording-voices__mark" style={{ left: `${(at / total) * 100}%` }}>
                  {clock(at)}
                </span>
              ))}
            </div>
          </div>
        )}
        <ul className="recording-voices__list">{job.speakerGroups.map(voiceRow)}</ul>
        {job.speakerGroups.length > 1 && (
          <p className="recording-voices__tip">{intl.formatMessage(messages.splitTip)}</p>
        )}
      </div>

      {noChanting && (
        <Alert variant="warning" className="recording-voices__alert recording-voices__alert--prayers">
          {intl.formatMessage(messages.noChantingWarning)}
        </Alert>
      )}

      {error && <Alert variant="danger" className="recording-voices__alert">{error}</Alert>}

      <div className="recording-voices__footer">
        <p className="recording-voices__summary" role="status">
          <span>
            {teacherMinutes > 0 && chantingMinutes > 0 && intl.formatMessage(messages.teacherChantingSummary, {
              duration: duration(teacherMinutes), chanting: duration(chantingMinutes),
            })}
            {teacherMinutes > 0 && chantingMinutes === 0
              && intl.formatMessage(messages.teacherSummary, { duration: duration(teacherMinutes) })}
            {teacherMinutes === 0 && intl.formatMessage(messages.noTeacherYet)}
          </span>
          {missing.length > 0 && missing.length < job.speakerGroups.length && (
            <>{' '}<span>{intl.formatMessage(messages.stillToTag, { count: missing.length })}</span></>
          )}
        </p>
        <Button type="submit" variant="primary" className="recording-voices__submit" disabled={saving}>
          {intl.formatMessage(saving ? messages.saving : messages.submit)}
        </Button>
      </div>
    </form>
  );
};

export default TagVoicesScreen;
