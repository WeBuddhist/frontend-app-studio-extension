import { useEffect, useRef, useState } from 'react';

/** How much faster a sample plays while its play button is held down. */
const FAST_RATE = 2;

/**
 * Plays the voices' samples, one at a time, in the one ``<audio>`` element that gets ``audioProps``. A paused sample
 * goes on from where it was. Samples go by a key of their own, not by their link: that is a new one each time the job
 * is read. While a play button is held down the sample plays at double speed (``fast``); another sample starts at
 * normal speed.
 */
const useSamplePlayer = (onExpired: () => void) => {
  const audio = useRef<HTMLAudioElement>(null);
  /** The sample that plays or is paused. */
  const [sample, setSample] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  /** How far the sample is, 0 to 1. */
  const [played, setPlayed] = useState(0);
  const [fast, setFastState] = useState(false);

  // Stop any sample when the screen goes away.
  useEffect(() => () => audio.current?.pause(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const setFast = (on: boolean) => {
    if (audio.current) { audio.current.playbackRate = on ? FAST_RATE : 1; }
    setFastState(on);
  };
  const play = (key: string, url: string) => {
    const player = audio.current;
    if (!player) { return; }
    if (key !== sample) {
      player.src = url;
      setSample(key);
      setPlayed(0);
      setFast(false);
    }
    player.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  };
  const pause = () => {
    audio.current?.pause();
    setPlaying(false);
  };

  return {
    sample,
    playing,
    played,
    fast,
    play,
    pause,
    setFast,
    audioProps: {
      ref: audio,
      // Paused or played from outside the page too (media keys, earphones taken out): the buttons follow.
      onPlay: () => setPlaying(true),
      onPause: () => setPlaying(false),
      onTimeUpdate: () => {
        const { currentTime = 0, duration = 0 } = audio.current ?? {};
        setPlayed(duration > 0 ? Math.min(1, currentTime / duration) : 0);
      },
      onEnded: () => { setPlaying(false); setPlayed(0); },
      onError: () => {
        // A sample that won't load has most likely expired: ask for fresh links.
        if (audio.current?.getAttribute('src')) { onExpired(); }
        setPlaying(false);
        setSample(null);
      },
    },
  };
};

export default useSamplePlayer;
