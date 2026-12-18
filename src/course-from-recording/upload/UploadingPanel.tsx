import { useIntl } from '@edx/frontend-platform/i18n';
import { Button } from '@openedx/paragon';

import { formatSize } from '../data/files';
import RecordingProgress from '../RecordingProgress';
import useMinutesLeft from '../useMinutesLeft';
import messages from './messages';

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
      <div className="recording-processing__intro">
        <div role="status"><h2 className="recording-processing__title">{title}</h2></div>
        <p className="recording-processing__lead">{intl.formatMessage(messages.keepOpen)}</p>
      </div>
      <RecordingProgress
        filename={filename}
        state={starting ? 'finishing' : 'moving'}
        percent={percent}
        label={title}
        soFar={starting ? '' : intl.formatMessage(messages.uploadedSoFar, { percent, size: formatSize(size) })}
        left={starting || minutes === null ? '' : intl.formatMessage(messages.minutesLeft, { minutes })}
        action={!starting && (
          <Button variant="link" size="sm" className="recording-upload__replace" onClick={onCancel}>
            {intl.formatMessage(messages.cancelUpload)}
          </Button>
        )}
      />
    </section>
  );
};

export default UploadingPanel;
