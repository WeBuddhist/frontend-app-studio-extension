import { useEffect, useRef, useState } from 'react';
import { useIntl } from '@edx/frontend-platform/i18n';
import { Button, Icon } from '@openedx/paragon';
import { Info } from '@openedx/paragon/icons';

import { formatSize } from '../data/files';
import messages from './messages';

/** How long to watch the upload before saying how long the rest takes: the first moments say little. */
const MEASURE_SECONDS = 3;

/** Whole minutes left at the speed since the upload got going (0: less than one), or null while too early to say. */
const useMinutesLeft = (percent: number): number | null => {
  const first = useRef<{ at: number; percent: number } | null>(null);
  const [minutes, setMinutes] = useState<number | null>(null);
  useEffect(() => {
    if (percent <= 0) { return; }
    if (!first.current) {
      first.current = { at: Date.now(), percent };
      return;
    }
    const seconds = (Date.now() - first.current.at) / 1000;
    const gained = percent - first.current.percent;
    if (gained > 0 && seconds >= MEASURE_SECONDS) {
      const left = (seconds / gained) * (100 - percent);
      setMinutes(left < 60 ? 0 : Math.round(left / 60));
    }
  }, [percent]);
  return minutes;
};

interface UploadingPanelProps {
  filename: string;
  /** Bytes. */
  size: number;
  /** 0-100. */
  percent: number;
  /** The recording is in S3 and Studio is being told: no percentage for that, and nothing to cancel. */
  starting: boolean;
  onCancel: () => void;
}

/**
 * In the form's place while the recording is on its way. Drawn as the next step's progress is (ProgressScreen), so
 * the page carries on from one to the other.
 */
const UploadingPanel = ({
  filename, size, percent, starting, onCancel,
}: UploadingPanelProps) => {
  const intl = useIntl();
  const minutes = useMinutesLeft(percent);
  const title = intl.formatMessage(starting ? messages.startingTitle : messages.uploadingTitle);

  return (
    <section className="recording-processing recording-processing--arriving">
      <div className="recording-processing__header">
        <span className="recording-processing__activity" aria-hidden="true">
          <span /><span /><span /><span />
        </span>
        <div className="recording-processing__heading">
          <h2 className="recording-processing__title" role="status">{title}</h2>
          <p className="recording-processing__recording">{filename}</p>
        </div>
      </div>
      <div
        className={`recording-processing__bar${starting ? ' recording-processing__bar--finishing' : ''}`}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={starting ? undefined : percent}
        aria-label={title}
      >
        {/* Full while starting: all of the recording is there. */}
        <div
          className="recording-processing__bar-fill"
          style={{ transform: `translateX(${(starting ? 100 : percent) - 100}%)` }}
        />
      </div>
      <p className="recording-upload__sent">
        {!starting && (
          <>
            <span>{intl.formatMessage(messages.uploadedSoFar, { percent, size: formatSize(size) })}</span>
            {minutes !== null && <span>{intl.formatMessage(messages.minutesLeft, { minutes })}</span>}
          </>
        )}
      </p>
      <div className="recording-upload__sending">
        <p className="recording-processing__note">
          <Icon src={Info} className="recording-processing__note-icon" />
          {intl.formatMessage(messages.keepOpen)}
        </p>
        {!starting && (
          <Button variant="tertiary" onClick={onCancel}>{intl.formatMessage(messages.cancelUpload)}</Button>
        )}
      </div>
    </section>
  );
};

export default UploadingPanel;
