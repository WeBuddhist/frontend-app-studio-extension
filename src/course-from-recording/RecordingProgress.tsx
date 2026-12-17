import type { ReactNode } from 'react';
import { Icon } from '@openedx/paragon';
import { AudioFile } from '@openedx/paragon/icons';

interface RecordingProgressProps {
  filename: string;
  /** Under the name: its size, or its length. */
  about?: string;
  /** Beside the name, e.g. the button that cancels the upload. */
  action?: ReactNode;
  /**
   * - waiting: nothing is being done yet, so there is no progress;
   * - starting: at work, but how far isn't known yet;
   * - moving: ``percent`` far;
   * - finishing: all of it is done but the last bit, which has no progress of its own.
   */
  state: 'waiting' | 'starting' | 'moving' | 'finishing';
  percent: number;
  /** What is being done, for screen readers. */
  label: string;
  /** Under the line: how far it is, and how long the rest takes. */
  soFar?: string;
  left?: string;
}

/**
 * The recording while it is uploaded or worked on, in the card it is in on the upload screen. The sound line it was
 * dropped on is the progress bar: it fills as far as the work has come.
 */
const RecordingProgress = ({
  filename, about = '', action = null, state, percent, label, soFar = '', left = '',
}: RecordingProgressProps) => (
  <div className="recording-upload__file">
    <span className="recording-upload__file-icon"><Icon src={AudioFile} /></span>
    <div className="recording-upload__file-text">
      <span className="recording-upload__file-name" title={filename}>{filename}</span>
      {about && <span className="recording-upload__file-size">{about}</span>}
    </div>
    {action}
    <div className="recording-processing__progress">
      {state === 'waiting' ? (
        <div className="recording-processing__line recording-processing__line--waiting" aria-hidden="true" />
      ) : (
        <div
          className={`recording-processing__line recording-processing__line--${state}`}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={state === 'moving' ? percent : undefined}
          aria-label={label}
        >
          <div
            className="recording-processing__line-fill"
            style={state === 'starting'
              ? undefined
              : { transform: `translateX(${(state === 'finishing' ? 100 : percent) - 100}%)` }}
          />
        </div>
      )}
      {(soFar || left) && (
        <p className="recording-processing__so-far">
          <span>{soFar}</span>
          <span>{left}</span>
        </p>
      )}
    </div>
  </div>
);

export default RecordingProgress;
