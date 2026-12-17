import { useRef } from 'react';
import type { ChangeEvent } from 'react';
import { useIntl } from '@edx/frontend-platform/i18n';
import {
  Button, Icon, IconButton,
} from '@openedx/paragon';
import { Close, Description, Upload } from '@openedx/paragon/icons';

import { PRAYER_LIMITS } from '../data/api';
import type { PrayerTextSummary } from '../data/api';
import { extensionOf, formatSmallSize } from '../data/files';
import messages from './messages';

interface PrayerTextsProps {
  /** Files chosen this time. */
  files: File[];
  /** Prayer texts of the job the author started over, kept unless removed. */
  kept: PrayerTextSummary[];
  onFilesChange: (files: File[]) => void;
  onKeptChange: (kept: PrayerTextSummary[]) => void;
  /** A problem with the files, from here or from Studio. */
  error: string;
  onError: (message: string) => void;
  disabled: boolean;
}

/**
 * The texts of the prayers chanted in the recording (.txt or .docx), for the service to match the chanting to.
 * Optional; Studio reads and checks them when the job is created, with the same limits as here.
 */
const PrayerTexts = ({
  files, kept, onFilesChange, onKeptChange, error, onError, disabled,
}: PrayerTextsProps) => {
  const intl = useIntl();
  const input = useRef<HTMLInputElement>(null);
  const maxBytes = PRAYER_LIMITS.megabytes * 1024 * 1024;

  const add = (chosen: File[]) => {
    const problems: string[] = [];
    const accepted = chosen.filter((candidate) => {
      if (!PRAYER_LIMITS.extensions.includes(extensionOf(candidate.name))) {
        problems.push(intl.formatMessage(messages.errorPrayerType, { filename: candidate.name }));
        return false;
      }
      if (candidate.size > maxBytes) {
        problems.push(intl.formatMessage(messages.errorPrayerSize, {
          filename: candidate.name, size: PRAYER_LIMITS.megabytes,
        }));
        return false;
      }
      return true;
    });
    const room = PRAYER_LIMITS.files - kept.length - files.length;
    if (accepted.length > room) {
      problems.push(intl.formatMessage(messages.errorPrayerCount, { count: PRAYER_LIMITS.files }));
    }
    onFilesChange([...files, ...accepted.slice(0, Math.max(0, room))]);
    onError(problems.join(' '));
  };

  const full = kept.length + files.length >= PRAYER_LIMITS.files;

  return (
    <section className="recording-upload__section recording-upload__prayers" aria-labelledby="recording-prayers-heading">
      <h2 className="recording-upload__heading" id="recording-prayers-heading">
        {intl.formatMessage(messages.prayersHeading)}{' '}
        <span className="recording-upload__optional">{intl.formatMessage(messages.optional)}</span>
      </h2>
      <p className="recording-upload__help">{intl.formatMessage(messages.prayersHelp)}</p>
      <input
        ref={input}
        type="file"
        multiple
        accept={PRAYER_LIMITS.extensions.join(',')}
        className="sr-only"
        data-testid="prayer-file-input"
        disabled={disabled}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          add(Array.from(event.target.files ?? []));
          // eslint-disable-next-line no-param-reassign
          event.target.value = ''; // so choosing the same file again still fires onChange
        }}
      />
      {(kept.length > 0 || files.length > 0) && (
        <ul className="recording-upload__prayers-list">
          {kept.map((prayer) => (
            <li key={prayer.id} className="recording-upload__prayer">
              <Icon src={Description} className="recording-upload__prayer-icon" />
              <span className="recording-upload__prayer-name">{prayer.name}</span>
              <span className="recording-upload__prayer-meta">{intl.formatMessage(messages.prayerFromLastTime)}</span>
              {!disabled && (
                <IconButton
                  src={Close}
                  iconAs={Icon}
                  size="sm"
                  alt={intl.formatMessage(messages.removePrayer, { name: prayer.name })}
                  onClick={() => { onKeptChange(kept.filter((other) => other.id !== prayer.id)); onError(''); }}
                />
              )}
            </li>
          ))}
          {files.map((prayerFile, index) => (
            // eslint-disable-next-line react/no-array-index-key
            <li key={`${prayerFile.name}-${index}`} className="recording-upload__prayer">
              <Icon src={Description} className="recording-upload__prayer-icon" />
              <span className="recording-upload__prayer-name">{prayerFile.name}</span>
              <span className="recording-upload__prayer-meta">{formatSmallSize(prayerFile.size)}</span>
              {!disabled && (
                <IconButton
                  src={Close}
                  iconAs={Icon}
                  size="sm"
                  alt={intl.formatMessage(messages.removePrayer, { name: prayerFile.name })}
                  onClick={() => { onFilesChange(files.filter((_, other) => other !== index)); onError(''); }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {!disabled && !full && (
        <Button
          variant="outline-primary"
          size="sm"
          iconBefore={Upload}
          className="recording-upload__prayers-add"
          onClick={() => input.current?.click()}
        >
          {intl.formatMessage(messages.prayersAdd)}
        </Button>
      )}
      <p className="recording-upload__drop-rules recording-upload__prayers-rules">
        {intl.formatMessage(messages.prayersRules, { count: PRAYER_LIMITS.files, size: PRAYER_LIMITS.megabytes })}
      </p>
      {error && <p className="recording-upload__error" role="alert">{error}</p>}
    </section>
  );
};

export default PrayerTexts;
