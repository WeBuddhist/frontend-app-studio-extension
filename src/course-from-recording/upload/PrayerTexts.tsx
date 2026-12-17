import { useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { useIntl } from '@edx/frontend-platform/i18n';
import {
  Button, Icon, IconButton,
} from '@openedx/paragon';
import {
  Close, Description, Error as ErrorIcon, Upload,
} from '@openedx/paragon/icons';

import { PRAYER_LIMITS } from '../data/api';
import type { PrayerTextSummary } from '../data/api';
import { extensionOf, formatSmallSize } from '../data/files';
import FormRow from './FormRow';
import messages from './messages';

export const PRAYER_ERROR_ID = 'recording-prayers-error';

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
  /** It comes onto the page now, because of the author's answer. */
  arriving: boolean;
}

/**
 * The texts of the prayers chanted in the recording (.txt or .docx), for the service to match the chanting to.
 * Optional; Studio reads and checks them when the job is created, with the same limits as here.
 */
const PrayerTexts = ({
  files, kept, onFilesChange, onKeptChange, error, onError, arriving,
}: PrayerTextsProps) => {
  const intl = useIntl();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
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
  const dropTarget = {
    onDragOver: (event: DragEvent<HTMLElement>) => { event.preventDefault(); setDragging(true); },
    // Also fires on the way to something inside the section, which isn't leaving.
    onDragLeave: (event: DragEvent<HTMLElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) { setDragging(false); }
    },
    onDrop: (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      setDragging(false);
      add(Array.from(event.dataTransfer.files));
    },
  };

  return (
    <FormRow
      id="recording-prayers-heading"
      className={`recording-upload__prayers${arriving ? ' recording-upload__added' : ''}`}
      title={intl.formatMessage(messages.prayersHeading)}
      help={intl.formatMessage(messages.prayersHelp)}
      optional
      {...dropTarget}
    >
      <input
        ref={input}
        type="file"
        multiple
        accept={PRAYER_LIMITS.extensions.join(',')}
        className="sr-only"
        data-testid="prayer-file-input"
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
              <IconButton
                src={Close}
                iconAs={Icon}
                size="sm"
                alt={intl.formatMessage(messages.removePrayer, { name: prayer.name })}
                onClick={() => { onKeptChange(kept.filter((other) => other.id !== prayer.id)); onError(''); }}
              />
            </li>
          ))}
          {files.map((prayerFile, index) => (
            // eslint-disable-next-line react/no-array-index-key
            <li key={`${prayerFile.name}-${index}`} className="recording-upload__prayer">
              <Icon src={Description} className="recording-upload__prayer-icon" />
              <span className="recording-upload__prayer-name">{prayerFile.name}</span>
              <span className="recording-upload__prayer-meta">{formatSmallSize(prayerFile.size)}</span>
              <IconButton
                src={Close}
                iconAs={Icon}
                size="sm"
                alt={intl.formatMessage(messages.removePrayer, { name: prayerFile.name })}
                onClick={() => { onFilesChange(files.filter((_, other) => other !== index)); onError(''); }}
              />
            </li>
          ))}
        </ul>
      )}
      <div className={`recording-upload__prayers-drop${dragging ? ' recording-upload__prayers-drop--active' : ''}`}>
        {!full && (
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
        <span className="recording-upload__drop-rules">
          {intl.formatMessage(messages.prayersRules, { count: PRAYER_LIMITS.files, size: PRAYER_LIMITS.megabytes })}
        </span>
      </div>
      {error && (
        <p id={PRAYER_ERROR_ID} tabIndex={-1} className="recording-upload__error" role="alert">
          <Icon src={ErrorIcon} className="recording-upload__error-icon" />
          {error}
        </p>
      )}
    </FormRow>
  );
};

export default PrayerTexts;
