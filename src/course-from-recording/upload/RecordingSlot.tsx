import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, CSSProperties, DragEvent } from 'react';
import { useIntl } from '@edx/frontend-platform/i18n';
import { Button, Icon } from '@openedx/paragon';
import { AudioFile, Error as ErrorIcon } from '@openedx/paragon/icons';

import type { Job } from '../data/api';
import { ACCEPTED_EXTENSIONS, formatSize } from '../data/files';
import messages from './messages';
import RecordingPlayer from './RecordingPlayer';

export const FILE_INPUT_ID = 'recording-file';

// How high each bar of the sound line stands, 0-1: a phrase that swells and falls away, the same every time.
const BARS = 57;
const LEVELS = Array.from({ length: BARS }, (_, index) => {
  const swell = Math.sin((Math.PI * (index + 0.5)) / BARS);
  return 0.12 + 0.88 * swell * Math.abs(Math.sin(index * 1.7) * 0.6 + Math.cos(index * 0.9) * 0.4);
});

interface RecordingSlotProps {
  file: File | null;
  /** A started-over job whose recording is still in S3: shown instead of asking for a file. */
  kept: Job | null;
  /** The recording is all the page asks for now: the area is large, and takes a file dropped anywhere. */
  alone: boolean;
  /** The recording has just been chosen, the first on this page. */
  arriving: boolean;
  /** Studio's upload limit, for people ("2 GB"). */
  maxSize: string;
  error?: string;
  /** The kept recording is being deleted. */
  discarding: boolean;
  onChoose: (file: File | undefined) => void;
  onDiscardKept: (kept: Job) => void;
}

/** Where the recording goes: drop it or pick it, then listen to it, and swap it for another. */
const RecordingSlot = ({
  file, kept, alone, arriving, maxSize, error = undefined, discarding, onChoose, onDiscardKept,
}: RecordingSlotProps) => {
  const intl = useIntl();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const choose = useRef(onChoose);
  choose.current = onChoose;

  useEffect(() => {
    if (!alone) { return undefined; }
    const over = () => setDragging(true);
    // Leaving the window, not going from one thing on the page to the next.
    const leave = (event: globalThis.DragEvent) => { if (!event.relatedTarget) { setDragging(false); } };
    const drop = (event: globalThis.DragEvent) => {
      event.preventDefault();
      setDragging(false);
      choose.current(event.dataTransfer?.files[0]);
    };
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
      setDragging(false);
    };
  }, [alone]);

  if (kept) {
    return (
      <div className="recording-upload__file">
        <span className="recording-upload__file-icon"><Icon src={AudioFile} /></span>
        <div className="recording-upload__file-text">
          <span className="recording-upload__file-name" title={kept.originalFilename}>{kept.originalFilename}</span>
          <span className="recording-upload__file-size">
            {intl.formatMessage(messages.alreadyUploaded, { size: formatSize(kept.fileSize) })}
          </span>
        </div>
        {!confirming && (
          <Button variant="link" size="sm" className="recording-upload__replace" onClick={() => setConfirming(true)}>
            {intl.formatMessage(messages.useDifferentRecording)}
          </Button>
        )}
        {confirming && (
          <div className="recording-upload__discard" role="group" aria-labelledby="recording-discard-question">
            <span id="recording-discard-question">{intl.formatMessage(messages.discardQuestion)}</span>
            {/* eslint-disable-next-line jsx-a11y/no-autofocus -- the button that asked is gone: go on from here */}
            <Button variant="tertiary" autoFocus disabled={discarding} onClick={() => setConfirming(false)}>
              {intl.formatMessage(messages.discardCancel)}
            </Button>
            <Button
              variant="danger"
              className="recording-upload__discard-yes"
              disabled={discarding}
              onClick={() => onDiscardKept(kept)}
            >
              {intl.formatMessage(messages.discardConfirm)}
            </Button>
          </div>
        )}
      </div>
    );
  }

  // With the questions on the page too, only here; another recording can be dropped on the chosen one.
  const dropTarget = alone ? {} : {
    onDragOver: (event: DragEvent<HTMLDivElement>) => { event.preventDefault(); setDragging(true); },
    // Also fires on the way from the area to something inside it, which isn't leaving.
    onDragLeave: (event: DragEvent<HTMLDivElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) { setDragging(false); }
    },
    onDrop: (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setDragging(false);
      onChoose(event.dataTransfer.files[0]);
    },
  };

  return (
    <div
      className={`recording-upload__slot${alone ? ' recording-upload__slot--alone' : ''}${arriving ? ' recording-upload__slot--arriving' : ''}${dragging ? ' recording-upload__slot--dragging' : ''}`}
      {...dropTarget}
    >
      {/* The area is this input's label: a click anywhere on it, or Space on the input, opens the file picker. */}
      <input
        ref={input}
        id={FILE_INPUT_ID}
        type="file"
        accept={ACCEPTED_EXTENSIONS.join(',')}
        className="recording-upload__file-input sr-only"
        data-testid="recording-file-input"
        aria-label={file ? intl.formatMessage(messages.replaceFile) : undefined}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${FILE_INPUT_ID}-error` : undefined}
        tabIndex={file ? -1 : undefined}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          onChoose(event.target.files?.[0]);
          // eslint-disable-next-line no-param-reassign
          event.target.value = ''; // so choosing the same file again still fires onChange
        }}
      />
      {file ? (
        <RecordingPlayer
          file={file}
          action={(
            <Button
              variant="link"
              size="sm"
              className="recording-upload__replace"
              onClick={() => input.current?.click()}
            >
              {intl.formatMessage(messages.replaceFile)}
            </Button>
          )}
        />
      ) : (
        <label
          htmlFor={FILE_INPUT_ID}
          className={`recording-upload__drop${error ? ' recording-upload__drop--invalid' : ''}`}
        >
          <span className="recording-upload__sound" aria-hidden="true">
            {LEVELS.map((level, index) => (
              // eslint-disable-next-line react/no-array-index-key
              <span key={index} style={{ '--recording-level': level.toFixed(2) } as CSSProperties} />
            ))}
          </span>
          <span className="recording-upload__drop-prompt">
            {intl.formatMessage(alone ? messages.dropPrompt : messages.dropPromptHere)}
          </span>
          {/* Looks like a button; the label around it does the work. The main one while it is the only thing to do. */}
          <span className={`recording-upload__browse btn ${alone ? 'btn-primary' : 'btn-outline-primary'}`}>
            {intl.formatMessage(messages.browse)}
          </span>
          <span className="recording-upload__drop-rules">
            {intl.formatMessage(messages.fileRules, { maxSize })}
          </span>
        </label>
      )}
      {error && (
        <p id={`${FILE_INPUT_ID}-error`} className="recording-upload__error" role="alert">
          <Icon src={ErrorIcon} className="recording-upload__error-icon" />
          {error}
        </p>
      )}
    </div>
  );
};

export default RecordingSlot;
