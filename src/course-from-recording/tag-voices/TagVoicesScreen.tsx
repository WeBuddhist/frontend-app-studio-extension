import { useMemo, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { useIntl } from '@edx/frontend-platform/i18n';
import { Alert, Button, Icon } from '@openedx/paragon';
import {
  CallSplit, Error as ErrorIcon, Headphones, Pause, PlayArrow, TaskAlt,
} from '@openedx/paragon/icons';

import ChoiceCards from '../ChoiceCards';
import { apiErrorMessage, tagVoices } from '../data/api';
import { clock } from '../data/format';
import useServiceFile from '../data/useServiceFile';
import type { Job, SpeakerGroup, SpeakerLabel } from '../data/api';
import { lanesOf, lengthOf, marksFor } from './lanes';
import type { Turn, Waveform } from './lanes';
import HoldButton from './HoldButton';
import messages from './messages';
import SampleAnswers, { sampleName } from './SampleAnswers';
import SampleMarks from './SampleMarks';
import sampleSpans from './samples';
import useHint, { HOLD_HINT, SAMPLES_HINT } from './useHint';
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

/** A voice's answer: one tag for all of it, or, when its samples don't all sound alike, a tag for each sample. */
type Answer =
  | { each: false; label?: SpeakerLabel }
  | { each: true; tags: (SpeakerLabel | undefined)[] };

const NO_ANSWER: Answer = { each: false };

/** A tag for each sample: the voice's one tag counts for all of them. */
const tagsOf = (answer: Answer, count: number) => (
  answer.each ? answer.tags : Array.from({ length: Math.max(1, count) }, () => answer.label)
);

/** The tag most samples have (the first one's in a tie): the voice's tag, for a Studio that takes one per voice. */
const mainTag = (tags: (SpeakerLabel | undefined)[]) => {
  const given = tags.filter((tag): tag is SpeakerLabel => !!tag);
  const count = (tag: SpeakerLabel) => given.filter((other) => other === tag).length;
  return given.reduce<SpeakerLabel | undefined>(
    (best, tag) => (best && count(best) >= count(tag) ? best : tag),
    undefined,
  );
};

interface TagVoicesScreenProps {
  job: Job;
  /** Called with the queued job once the tags are saved. */
  onTagged: (job: Job) => void;
  /** The sample links expire after an hour; called to fetch fresh ones when a sample won't play. */
  onSamplesExpired: () => void;
  /**
   * Lets the author tag a voice sample by sample. Off until Studio keeps those tags and the service sorts the
   * recording by them: until then only one tag per voice is used, so the page would promise what does not happen.
   */
  tagEachSample?: boolean;
}

/**
 * Recordings with more than one speaker: the service has grouped the voices and the job waits here.
 * The author sees where each voice speaks, plays a few short samples, and says who it is; only the
 * teacher is transcribed (and the chanting, with prayer texts to match it to). When a voice's samples
 * don't all sound alike, the author can tag each sample instead.
 */
const TagVoicesScreen = ({
  job, onTagged, onSamplesExpired, tagEachSample = false,
}: TagVoicesScreenProps) => {
  const intl = useIntl();
  const player = useSamplePlayer(onSamplesExpired);
  // The first few times a sample starts, a hint over its play button says it can be held down for 2× speed.
  const holdHint = useHint(HOLD_HINT);
  const holdText = intl.formatMessage(messages.holdForSpeed);
  // When a voice's first sample starts, the first few times: a hint that it has other samples, over their marks.
  const samplesHint = useHint(SAMPLES_HINT);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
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
  // Where on its lane each voice's samples were cut from (the service cut them from this timeline, by the same rule).
  const samplePlaces = useMemo(() => {
    if (!lanes || !timeline || !total) { return {}; }
    return Object.fromEntries(job.speakerGroups.map(({ group, samples }) => {
      const spans = sampleSpans(timeline.filter((turn) => turn.group === group));
      return [group, spans.length === samples.length
        ? spans.map(([start, length]) => ({ at: (start + length / 2) / total, start }))
        : null];
    }));
  }, [lanes, timeline, total, job.speakerGroups]);

  // Voices with more than one sample can be tagged sample by sample.
  const severalSamples = job.speakerGroups.some(({ samples }) => samples.length > 1);

  // With prayer texts the chanting is written down too, and matched to them.
  const prayerNames = (job.prayerTexts ?? []).map((prayer) => prayer.name);
  const withPrayers = prayerNames.length > 0;
  const isWritten = (label: SpeakerLabel) => label === 'teacher' || (label === 'chanting' && withPrayers);
  const choices = LABELS.map(({ value, message }) => ({ value, label: intl.formatMessage(message) }));

  // "25 s" for a short voice, "12 min" for a long one.
  const duration = (minutes: number) => (
    minutes < 1.5
      ? intl.formatMessage(messages.durationSeconds, { seconds: Math.max(1, Math.round(minutes * 60)) })
      : intl.formatMessage(messages.durationMinutes, { minutes: Math.round(minutes) })
  );
  const answerOf = (group: string) => answers[group] ?? NO_ANSWER;
  const tagsFor = ({ group, samples }: SpeakerGroup) => tagsOf(answerOf(group), samples.length);
  const allTags = job.speakerGroups.flatMap(tagsFor);
  // A voice tagged sample by sample counts in parts, as its samples do.
  const minutesOf = (label: SpeakerLabel) => job.speakerGroups.reduce((sum, voice) => {
    const tags = tagsFor(voice);
    return sum + (voice.minutes * tags.filter((tag) => tag === label).length) / tags.length;
  }, 0);
  const teacherMinutes = minutesOf('teacher');
  const chantingMinutes = withPrayers ? minutesOf('chanting') : 0;
  const missing = job.speakerGroups.filter((voice) => !tagsFor(voice).every(Boolean)).map(({ group }) => group);
  const noChanting = withPrayers && !missing.length && !allTags.includes('chanting');

  const answered = (group: string, answer: (current: Answer) => Answer) => {
    setAnswers((current) => ({ ...current, [group]: answer(current[group] ?? NO_ANSWER) }));
    setUntagged((current) => current.filter((item) => item !== group));
    setError('');
  };
  const chooseSample = (voice: SpeakerGroup, index: number, label: SpeakerLabel) => answered(voice.group, (current) => {
    const tags = [...tagsOf(current, voice.samples.length)];
    tags[index] = label;
    return { each: true, tags };
  });
  const switchAnswer = (voice: SpeakerGroup) => {
    const answer = answerOf(voice.group);
    setAnswers((current) => ({
      ...current,
      [voice.group]: answer.each ? { each: false, label: mainTag(answer.tags) } : { each: true, tags: tagsFor(voice) },
    }));
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setUntagged(missing);
    if (missing.length) {
      // With many voices the one that was missed can be far from the button: go there.
      const first = job.speakerGroups.find(({ group }) => group === missing[0]) as SpeakerGroup;
      const answer = answerOf(first.group);
      const name = answer.each
        ? sampleName(choiceName(first.group), answer.tags.findIndex((tag) => !tag))
        : choiceName(first.group);
      const choice = document.getElementById(`${name}-${LABELS[0].value}`);
      choice?.focus({ preventScroll: true });
      choice?.scrollIntoView?.({ block: 'center' });
      return;
    }
    if (!allTags.includes('teacher')) {
      setError(intl.formatMessage(messages.errorNoTeacher));
      return;
    }
    setSaving(true);
    setError('');
    player.pause();
    const labels = Object.fromEntries(job.speakerGroups.map((voice) => [voice.group, mainTag(tagsFor(voice))]));
    const sampleLabels = Object.fromEntries(
      job.speakerGroups.filter(({ group }) => answerOf(group).each).map((voice) => [voice.group, tagsFor(voice)]),
    );
    try {
      onTagged(await tagVoices(
        job.id,
        labels as Record<string, SpeakerLabel>,
        sampleLabels as Record<string, SpeakerLabel[]>,
      ));
    } catch (saveError) {
      setError(apiErrorMessage(saveError, intl.formatMessage(messages.errorSave)));
      setSaving(false);
    }
  };

  const errorLine = (message: typeof messages.errorUntagged) => (
    <p className="recording-voices__error" role="alert">
      <Icon src={ErrorIcon} className="recording-voices__error-icon" />
      {intl.formatMessage(message)}
    </p>
  );

  const voiceRow = (speakers: SpeakerGroup, index: number) => {
    const { group, minutes, samples } = speakers;
    const voice = intl.formatMessage(messages.voiceName, { number: index + 1 });
    const answer = answerOf(group);
    const tags = tagsFor(speakers);
    const written = tags.filter((tag) => tag && isWritten(tag)).length;
    let outcome: 'written' | 'left-out' | 'part' | undefined;
    if (tags.every(Boolean)) {
      outcome = (written === tags.length && 'written') || (written === 0 && 'left-out') || 'part';
    }
    const lane = lanes?.[group];
    const current = sampleIndex[group] ?? 0;
    const sampleKey = (number: number) => `${group}-${number}`;
    const playSample = (number: number) => {
      setSampleIndex((chosen) => ({ ...chosen, [group]: number }));
      player.play(sampleKey(number), samples[number]);
    };
    const isCurrent = player.sample === sampleKey(current);
    const isPlaying = isCurrent && player.playing;
    const played = isCurrent ? player.played : 0;
    // Held down: the sample plays twice as fast, on from where it is, until the button is let go.
    const holdSample = (number: number) => {
      if (!(player.sample === sampleKey(number) && player.playing)) { playSample(number); }
      player.setFast(true);
      holdHint.learned();
    };
    // A sample started with a tap. The voice's first one: the hint about its other samples comes before the one
    // about holding for 2× (only one hint at a time). Any other: the author has found the other samples.
    const startSample = (number: number, holdHintAt: string | null) => {
      playSample(number);
      // Another voice's hint is about a sample that has just stopped.
      if (samplesHint.at && samplesHint.at !== group) { samplesHint.hide(); }
      if (number > 0) { samplesHint.learned(); }
      const toOthers = number === 0 && samples.length > 1 && samplesHint.show(group);
      if (!toOthers && holdHintAt) { holdHint.show(holdHintAt); }
    };
    const stop = () => {
      player.pause();
      holdHint.hide();
      samplesHint.hide();
    };
    const time = duration(minutes);
    const outcomeMessage = {
      written: messages.timeWritten, 'left-out': messages.timeNotWritten, part: messages.timePartlyWritten,
    };

    return (
      <li key={group} className="recording-voices__voice">
        <div className="recording-voices__who">
          <HoldButton
            className={`recording-voices__play${isPlaying ? ' recording-voices__play--active' : ''}`}
            style={{ '--recording-played': `${Math.round(played * 100)}%` } as CSSProperties}
            aria-label={intl.formatMessage(isPlaying ? messages.pauseVoice : messages.playVoice, { voice })}
            title={holdText}
            hint={holdHint.at === choiceName(group) ? { text: holdText, leaving: holdHint.leaving } : null}
            onTap={() => (isPlaying ? stop() : startSample(current, choiceName(group)))}
            onHoldStart={() => holdSample(current)}
            onHoldEnd={() => player.setFast(false)}
          >
            {isPlaying && player.fast
              ? <span className="recording-voices__fast">{intl.formatMessage(messages.doubleSpeed)}</span>
              : <Icon src={isPlaying ? Pause : PlayArrow} />}
          </HoldButton>
          <div className="recording-voices__info">
            <h3 className="recording-voices__name">{voice}</h3>
            <p className="recording-voices__meta">
              {outcome ? intl.formatMessage(outcomeMessage[outcome], { time }) : time}
            </p>
          </div>
        </div>

        <div className="recording-voices__answer">
          {(lanesLoading || lane || samples.length > 1) && (
            <div className="recording-voices__track">
              {lanesLoading && <div className="recording-voices__lane" />}
              {lane && (
                <VoiceLane
                  bars={lane.bars}
                  label={intl.formatMessage(messages.laneLabel, {
                    voice, times: lane.times, first: clock(lane.first), last: clock(lane.last),
                  })}
                  outcome={outcome === 'part' ? undefined : outcome}
                />
              )}
              {/* Tagged sample by sample, each sample's line has its own play button: marks only to show where. */}
              {samples.length > 1 && (samplePlaces[group] || !answer.each) && (
                <SampleMarks
                  voice={voice}
                  count={samples.length}
                  places={samplePlaces[group] ?? null}
                  over={lanesLoading || !!lane}
                  current={current}
                  onPlay={(number) => startSample(number, null)}
                  others={samplesHint.at === group
                    ? {
                      text: intl.formatMessage(messages.otherSamples, {
                        count: samples.length - 1,
                        samples: intl.formatList(samples.slice(1).map((_url, other) => String(other + 2))),
                      }),
                      leaving: samplesHint.leaving,
                    }
                    : null}
                />
              )}
            </div>
          )}
          {answer.each ? (
            <SampleAnswers
              name={choiceName(group)}
              voice={voice}
              count={samples.length}
              tags={tags}
              choices={choices}
              playing={isPlaying ? current : null}
              fast={player.fast}
              hint={{ text: holdText, at: holdHint.at, leaving: holdHint.leaving }}
              onPlay={(number) => (isPlaying && number === current
                ? stop()
                : startSample(number, sampleName(choiceName(group), number)))}
              onHold={holdSample}
              onRelease={() => player.setFast(false)}
              onChange={(number, value) => chooseSample(speakers, number, value)}
              disabled={saving}
              showMissing={untagged.includes(group)}
            >
              {withPrayers && tags.includes('chanting') && (
                <p className="recording-choice__note">
                  {intl.formatMessage(messages.prayersNote, { names: prayerNames.join(', ') })}
                </p>
              )}
              {untagged.includes(group) && errorLine(messages.errorUntaggedSamples)}
            </SampleAnswers>
          ) : (
            <>
              <span id={`${choiceName(group)}-question`} className="sr-only">
                {intl.formatMessage(messages.whoIsThisVoice, { voice })}
              </span>
              <ChoiceCards<SpeakerLabel>
                inline
                name={choiceName(group)}
                labelledBy={`${choiceName(group)}-question`}
                choices={choices}
                value={answer.label ?? ''}
                onChange={(value) => answered(group, () => ({ each: false, label: value }))}
                disabled={saving}
                note={answer.label === 'chanting' && withPrayers
                  ? intl.formatMessage(messages.prayersNote, { names: prayerNames.join(', ') }) : undefined}
                error={untagged.includes(group) && errorLine(messages.errorUntagged)}
              />
            </>
          )}
          {/* Under the answers it changes: one answer for the voice, or one for each sample. */}
          {tagEachSample && samples.length > 1 && (
            <Button
              type="button"
              variant="link"
              size="inline"
              className="recording-voices__each-toggle"
              onClick={() => switchAnswer(speakers)}
              disabled={saving}
            >
              {intl.formatMessage(answer.each ? messages.oneAnswer : messages.tagEachSample)}
            </Button>
          )}
        </div>
      </li>
    );
  };

  return (
    <form className="recording-voices" onSubmit={onSubmit} noValidate>
      <div>
        <h2 className="recording-voices__title">{intl.formatMessage(messages.title)}</h2>
        {/* What to do, in a few words each; the last only when a voice has more than one sample. */}
        <ol className="recording-voices__steps">
          {[
            {
              icon: Headphones,
              title: intl.formatMessage(messages.stepListen, { count: job.speakerGroups.length }),
              note: severalSamples ? intl.formatMessage(messages.stepListenNote) : null,
            },
            {
              icon: TaskAlt,
              title: intl.formatMessage(messages.stepChoose),
              note: intl.formatMessage(withPrayers ? messages.stepChooseNoteWithPrayers : messages.stepChooseNote),
            },
            ...(tagEachSample && severalSamples ? [{
              icon: CallSplit,
              title: intl.formatMessage(messages.stepEach),
              note: intl.formatMessage(messages.stepEachNote),
            }] : []),
          ].map((step) => (
            <li key={step.title} className="recording-voices__step">
              <span className="recording-voices__step-icon" aria-hidden="true"><Icon src={step.icon} /></span>
              <span className="recording-voices__step-text">
                <span className="recording-voices__step-title">{step.title}</span>
                {step.note && <span className="recording-voices__step-note">{step.note}</span>}
              </span>
            </li>
          ))}
        </ol>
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
