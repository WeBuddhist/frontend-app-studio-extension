import type { ReactNode } from 'react';
import { Icon } from '@openedx/paragon';
import { AudioFile } from '@openedx/paragon/icons';

import ProgressLine from './ProgressLine';
import type { Progress } from './ProgressLine';

interface RecordingProgressProps extends Progress {
  filename: string;
  /** Under the name: its size, or its length. */
  about?: string;
  /** Beside the name, e.g. the button that cancels the upload. */
  action?: ReactNode;
}

/**
 * The recording while it is uploaded or gone through, in the card it is in on the upload screen. The sound line it was
 * dropped on is the progress bar: it fills as far into the recording as the work has come.
 */
const RecordingProgress = ({
  filename, about = '', action = null, ...progress
}: RecordingProgressProps) => (
  <div className="recording-upload__file">
    <span className="recording-upload__file-icon"><Icon src={AudioFile} /></span>
    <div className="recording-upload__file-text">
      <span className="recording-upload__file-name" title={filename}>{filename}</span>
      {about && <span className="recording-upload__file-size">{about}</span>}
    </div>
    {action}
    <ProgressLine sound {...progress} />
  </div>
);

export default RecordingProgress;
