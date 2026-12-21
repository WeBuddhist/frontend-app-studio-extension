import type { ReactNode } from 'react';
import { useIntl } from '@edx/frontend-platform/i18n';
import { Icon } from '@openedx/paragon';
import { Pause, PlayArrow } from '@openedx/paragon/icons';

import ChoiceCards from '../ChoiceCards';
import type { Choice } from '../ChoiceCards';
import type { SpeakerLabel } from '../data/api';
import HoldButton from './HoldButton';
import messages from './messages';

/** The radio buttons of one sample's answers have this name. */
export const sampleName = (name: string, index: number) => `${name}-sample-${index + 1}`;

interface SampleAnswersProps {
  /** The voice's radio name; each sample's is made from it. */
  name: string;
  voice: string;
  count: number;
  tags: (SpeakerLabel | undefined)[];
  choices: Choice<SpeakerLabel>[];
  /** The sample being heard, if one is. */
  playing: number | null;
  /** The sample being heard plays twice as fast, its button held down. */
  fast: boolean;
  /** Plays a sample, or pauses it while it is heard. */
  onPlay: (index: number) => void;
  /** A sample's button held down, and let go. */
  onHold: (index: number) => void;
  onRelease: () => void;
  /** The hold hint, and the button it is over (a sample's is named by sampleName). */
  hint: { text: string; at: string | null; leaving: boolean };
  onChange: (index: number, label: SpeakerLabel) => void;
  disabled: boolean;
  /** Marks the samples that still have no answer. */
  showMissing: boolean;
  /** Under the samples: the prayers the chanting is matched to, or what is missing. */
  children?: ReactNode;
}

/**
 * A voice whose samples don't all sound alike: a line for each sample, its name with ▶ to hear it, then the answers
 * beside it, each with its name on it, as for a whole voice.
 */
const SampleAnswers = ({
  name, voice, count, tags, choices, playing, fast, onPlay, onHold, onRelease, hint, onChange, disabled,
  showMissing, children = null,
}: SampleAnswersProps) => {
  const intl = useIntl();
  return (
    <div className="recording-voices__each">
      <p className="recording-voices__each-help">{intl.formatMessage(messages.eachSampleHelp, { voice })}</p>
      <ol className="recording-voices__each-list">
        {Array.from({ length: count }, (_, index) => {
          const id = sampleName(name, index);
          const heard = playing === index;
          return (
            <li key={id} className="recording-voices__each-sample">
              <HoldButton
                className={`recording-voices__each-play${heard ? ' recording-voices__each-play--active' : ''}`}
                aria-label={intl.formatMessage(heard ? messages.pauseSample : messages.playSample, {
                  number: index + 1, voice,
                })}
                title={hint.text}
                hint={hint.at === id ? { text: hint.text, leaving: hint.leaving } : null}
                onTap={() => onPlay(index)}
                onHoldStart={() => onHold(index)}
                onHoldEnd={onRelease}
              >
                {heard && fast
                  ? <span className="recording-voices__fast">{intl.formatMessage(messages.doubleSpeed)}</span>
                  : <Icon src={heard ? Pause : PlayArrow} />}
                {intl.formatMessage(messages.sampleNumber, { number: index + 1 })}
              </HoldButton>
              <span id={`${id}-question`} className="sr-only">
                {intl.formatMessage(messages.whoIsSample, { number: index + 1, voice })}
              </span>
              <ChoiceCards<SpeakerLabel>
                inline
                compact
                name={id}
                labelledBy={`${id}-question`}
                choices={choices}
                value={tags[index] ?? ''}
                onChange={(value) => onChange(index, value)}
                disabled={disabled}
                error={showMissing && !tags[index] && (
                  <span className="sr-only">{intl.formatMessage(messages.errorUntaggedSample)}</span>
                )}
              />
            </li>
          );
        })}
      </ol>
      {children}
    </div>
  );
};

export default SampleAnswers;
