import { useEffect, useRef } from 'react';
import { useIntl } from '@edx/frontend-platform/i18n';
import { Button, Icon } from '@openedx/paragon';
import { Error as ErrorIcon } from '@openedx/paragon/icons';

import messages from './messages';

interface NotStartedPanelProps {
  filename: string;
  /** Studio's reason. */
  reason: string;
  courseUrl: string;
  onRetry: () => void;
}

/**
 * The recording is in S3 but Studio couldn't start it. Its details went with it and can't change any more, so in
 * the form's place there is just the one thing left to do. Drawn as a failed step is (FailedScreen).
 */
const NotStartedPanel = ({
  filename, reason, courseUrl, onRetry,
}: NotStartedPanelProps) => {
  const intl = useIntl();
  const retry = useRef<HTMLButtonElement>(null);
  useEffect(() => { retry.current?.focus(); }, []);

  return (
    <section className="recording-failed" aria-labelledby="recording-not-started-heading">
      <div className="recording-failed__header">
        <span className="recording-failed__badge" aria-hidden="true">
          <Icon src={ErrorIcon} className="recording-failed__icon" />
        </span>
        <div className="recording-failed__heading-text">
          <h2 className="recording-failed__heading" id="recording-not-started-heading">
            {intl.formatMessage(messages.notStartedTitle)}
          </h2>
          <p className="recording-failed__file">{filename}</p>
        </div>
      </div>
      <p className="recording-failed__reason" role="alert">{reason}</p>
      <div className="recording-failed__footer">
        <p className="recording-failed__help">{intl.formatMessage(messages.uploadedNotStarted)}</p>
        <div className="recording-failed__actions">
          <Button variant="tertiary" href={courseUrl}>{intl.formatMessage(messages.cancel)}</Button>
          <Button variant="primary" ref={retry} onClick={onRetry}>{intl.formatMessage(messages.submitUploaded)}</Button>
        </div>
      </div>
    </section>
  );
};

export default NotStartedPanel;
