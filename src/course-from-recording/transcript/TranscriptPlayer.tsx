import { useState } from 'react';
import type { ChangeEvent, CSSProperties, RefObject } from 'react';
import { useIntl } from '@edx/frontend-platform/i18n';
import { Icon } from '@openedx/paragon';
import { Pause, PlayArrow } from '@openedx/paragon/icons';

import { clock } from '../data/format';
import messages from './messages';

interface TranscriptPlayerProps {
  audio: RefObject<HTMLAudioElement>;
  src: string;
  /** How long the recording is, in seconds. */
  total: number;
  onTime: (seconds: number) => void;
  onPaused: (paused: boolean) => void;
  /** It plays: the link works. */
  onPlaying: () => void;
  onError: () => void;
  /** The author moves to another place in the recording. */
  onSeek: (seconds: number) => void;
}

/**
 * The cleaned recording, kept in view while the author reads down the transcript. It keeps the time to itself, so
 * the long transcript isn't drawn again with every tick.
 */
const TranscriptPlayer = ({
  audio, src, total, onTime, onPaused, onPlaying, onError, onSeek,
}: TranscriptPlayerProps) => {
  const intl = useIntl();
  const [playing, setPlaying] = useState(false);
  // Asked to play, but there is nothing to hear yet: a long recording takes a moment to load.
  const [loading, setLoading] = useState(false);
  const [position, setPosition] = useState(0);

  const end = Math.floor(total);
  const at = Math.min(end, Math.floor(position));
  const times = { time: clock(at), total: clock(end) };

  return (
    <div className="recording-transcript__player">
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <audio
        ref={audio}
        preload="none"
        src={src}
        onTimeUpdate={(event) => {
          setPosition(event.currentTarget.currentTime);
          onTime(event.currentTarget.currentTime);
        }}
        onPlay={() => { setPlaying(true); setLoading(true); onPaused(false); }}
        onWaiting={() => setLoading(true)}
        onPlaying={() => { setLoading(false); onPlaying(); }}
        onPause={() => { setPlaying(false); setLoading(false); onPaused(true); }}
        onError={() => { setLoading(false); onError(); }}
      />
      <button
        type="button"
        className={`recording-transcript__play${loading ? ' recording-transcript__play--loading' : ''}`}
        aria-label={intl.formatMessage(playing ? messages.pauseRecording : messages.playRecording)}
        aria-busy={loading}
        onClick={() => (playing ? audio.current?.pause() : audio.current?.play()?.catch(() => {}))}
      >
        <Icon src={playing ? Pause : PlayArrow} />
      </button>
      <input
        type="range"
        className="recording-transcript__seek"
        min={0}
        max={end}
        step={1}
        value={at}
        aria-label={intl.formatMessage(messages.player)}
        aria-valuetext={intl.formatMessage(messages.timeSpoken, times)}
        style={{ '--recording-played': `${end ? (at / end) * 100 : 0}%` } as CSSProperties}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          const seconds = Number(event.target.value);
          setPosition(seconds);
          onSeek(seconds);
        }}
      />
      <span className="recording-transcript__clock">{intl.formatMessage(messages.time, times)}</span>
    </div>
  );
};

export default TranscriptPlayer;
