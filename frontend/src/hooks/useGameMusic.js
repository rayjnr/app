import { useEffect, useRef } from 'react';

// Plays a looping theme during gameplay, fades to silent on pause/menu/dead.
// Wired up via props from the game state.
const THEME_SRC = '/audio/theme.mp3';

export function useGameMusic({ running, paused, dead, muted }) {
  const audioRef = useRef(null);

  // Lazy-create the Audio element once. Mount-only — `audioRef` is a ref and
  // `THEME_SRC` / `Audio` are module-level constants/globals.
  useEffect(() => {
    if (audioRef.current) return undefined;
    const a = new Audio(THEME_SRC);
    a.loop = true;
    a.volume = 0;
    a.preload = 'auto';
    audioRef.current = a;
    return () => {
      a.pause();
      audioRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Drive play/pause based on game state. `audioRef` is a ref (intentionally not a dep).
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return undefined;
    const shouldPlay = running && !paused && !dead;
    if (shouldPlay) {
      const playPromise = a.play();
      if (playPromise && playPromise.catch) playPromise.catch(() => { /* autoplay blocked */ });
    } else {
      a.pause();
    }
    return undefined;
  }, [running, paused, dead]);

  // Fade volume on mute/unmute. `audioRef` is a ref; `cancelAnimationFrame` /
  // `requestAnimationFrame` / `performance` are browser globals.
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return undefined;
    const target = muted ? 0 : 0.45;
    const start = a.volume;
    const dur = 250;
    const t0 = performance.now();
    let raf;
    const step = (t) => {
      // Clamp BOTH ends of `p`. Mobile browsers occasionally fire the first
      // RAF callback with t < t0, which would otherwise produce a negative
      // volume and throw IndexSizeError on HTMLMediaElement.
      const p = Math.max(0, Math.min(1, (t - t0) / dur));
      const v = start + (target - start) * p;
      a.volume = Math.max(0, Math.min(1, v));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [muted, running]);

  return { ready: !!audioRef.current };
}
