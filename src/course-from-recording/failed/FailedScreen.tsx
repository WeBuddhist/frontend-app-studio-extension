import { useState } from 'react';
import { useIntl } from '@edx/frontend-platform/i18n';
import { Alert, Button, Icon } from '@openedx/paragon';
import { Error as ErrorIcon } from '@openedx/paragon/icons';

import { apiErrorMessage, retryJob } from '../data/api';
import type { Job } from '../data/api';
import messages from './messages';

interface FailedScreenProps {
  job: Job;
  /** Called with the queued job after Try again. */
  onRetried: (job: Job) => void;
  /** Called when the author wants to start over with another file. */
  onUploadAnother: () => void;
}

/** Shown when processing stopped: what went wrong, then try again or upload a different recording. */
const FailedScreen = ({ job, onRetried, onUploadAnother }: FailedScreenProps) => {
  const intl = useIntl();
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState('');

  const retry = async () => {
    setRetrying(true);
    setRetryError('');
    try {
      onRetried(await retryJob(job.id));
    } catch (error) {
      setRetryError(apiErrorMessage(error, intl.formatMessage(messages.retryError)));
      setRetrying(false);
    }
  };

  // Laid out like the progress screens: the step's state and the recording on top, then what went wrong, then
  // what the author can do.
  return (
    <section className="recording-failed" aria-labelledby="recording-failed-heading">
      {retryError && <Alert variant="danger" className="recording-failed__alert">{retryError}</Alert>}
      <div className="recording-failed__header">
        <span className="recording-failed__badge" aria-hidden="true">
          <Icon src={ErrorIcon} className="recording-failed__icon" />
        </span>
        <div className="recording-failed__heading-text">
          <h2 className="recording-failed__heading" id="recording-failed-heading">
            {intl.formatMessage(messages.heading)}
          </h2>
          <p className="recording-failed__file">{job.originalFilename}</p>
        </div>
      </div>
      <p className="recording-failed__reason">{job.error || intl.formatMessage(messages.noReason)}</p>
      <div className="recording-failed__footer">
        <p className="recording-failed__help">{intl.formatMessage(messages.retryHelp)}</p>
        <div className="recording-failed__actions">
          <Button variant="tertiary" onClick={onUploadAnother} disabled={retrying}>
            {intl.formatMessage(messages.uploadAnother)}
          </Button>
          <Button variant="primary" onClick={retry} disabled={retrying}>
            {intl.formatMessage(retrying ? messages.retrying : messages.retry)}
          </Button>
        </div>
      </div>
    </section>
  );
};

export default FailedScreen;
