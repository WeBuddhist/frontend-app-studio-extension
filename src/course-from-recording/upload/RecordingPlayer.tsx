import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, CSSProperties, ReactNode } from 'react';
import { useIntl } from '@edx/frontend-platform/i18n';
import { Icon } from '@openedx/paragon';
import { AudioFile, Pause, PlayArrow } from '@openedx/paragon/icons';

import { formatSize } from '../data/files';
import { clock } from '../data/format';
import messages from './messages';

interface RecordingPlayerProps {
  file: File;
  /** Beside the file's name: the button that picks another one. */
  action: ReactNode;
}

/**
 * The chosen recording, to listen to before it is sent: a long upload of the wrong file costs the author an hour.
 * It plays from the author's computer, however large it is. Not every browser plays every kind of file; one that
 * can't says so, and the recording can be uploaded all the same.
 */
const RecordingPlayer = ({ file, action }: RecordingPlayerProps) => {
  const intl = useIntl();
  const player = useRef<HTMLAudioElement>(null);
  const [source, setSource] = useState('');
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [length, setLength] = useState(0);
  const [unplayable, setUnplayable] = useState(false);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSource(url);
    setPlaying(false);
    setPosition(0);
    setLength(0);
    setUnplayable(false);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const toggle = () => {
    if (playing) {
      player.current?.pause();
    } else {
      // Refused when the browser can't play the file: the player's error event says so too.
      player.current?.play()?.catch(() => {});
    }
  };

  const seek = (event: ChangeEvent<HTMLInputElement>) => {
    const time = Number(event.target.value);
    setPosition(time);
    if (player.current) { player.current.currentTime = time; }
  };

  // Whole seconds for the bar's dot and its filled part alike, so the fill always ends at the dot.
  const end = Math.floor(length);
  const at = Math.min(end, Math.floor(position));
  const times = { time: clock(at), total: clock(end) };

  return (
    <div className="recording-upload__file">
      {source && (
        // eslint-disable-next-line jsx-a11y/media-has-caption
        <audio
          ref={player}
          src={source}
          preload="metadata"
          data-testid="recording-player"
          onLoadedMetadata={(event) => {
            const { duration } = event.currentTarget;
            setLength(Number.isFinite(duration) ? duration : 0);
          }}
          onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={() => { setUnplayable(true); setPlaying(false); }}
        />
      )}
      {unplayable ? (
        <span className="recording-upload__file-icon"><Icon src={AudioFile} /></span>
      ) : (
        <button
          type="button"
          className={`recording-upload__play${playing ? ' recording-upload__play--active' : ''}`}
          aria-label={intl.formatMessage(playing ? messages.pauseRecording : messages.playRecording)}
          onClick={toggle}
        >
          <Icon src={playing ? Pause : PlayArrow} />
        </button>
      )}
      <div className="recording-upload__file-text">
        <span className="recording-upload__file-name" title={file.name}>{file.name}</span>
        <span className="recording-upload__file-size">{formatSize(file.size)}</span>
      </div>
      {action}
      {unplayable && (
        <p className="recording-upload__file-note">{intl.formatMessage(messages.unplayable)}</p>
      )}
      {!unplayable && end > 0 && (
        <div className="recording-upload__listen">
          <input
            type="range"
            className="recording-upload__seek"
            min={0}
            max={end}
            step={1}
            value={at}
            aria-label={intl.formatMessage(messages.seekRecording)}
            aria-valuetext={intl.formatMessage(messages.recordingTimeSpoken, times)}
            style={{ '--recording-played': `${(at / end) * 100}%` } as CSSProperties}
            onChange={seek}
          />
          <span className="recording-upload__time">{intl.formatMessage(messages.recordingTime, times)}</span>
        </div>
      )}
    </div>
  );
};

export default RecordingPlayer;
