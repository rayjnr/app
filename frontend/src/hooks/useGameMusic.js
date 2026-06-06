import { useEffect, useRef, useState } from 'react';

// Plays a looping theme during gameplay, fades to silent on pause/menu/dead.
// Wired up via props from the game state.
const THEME_SRC = '/audio/theme.mp3';

export function useGameMusic({ running, paused, dead, muted }) {
  const audioRef = useRef(null);
  const [ready, setReady] = useState(false);

  // Lazy-create the Audio element once a user gesture has unlocked autoplay.
  useEffect(() => {
    if (audioRef.current) return;
    const a = new Audio(THEME_SRC);
    a.loop = true;
    a.volume = 0;
    a.preload = 'auto';
    audioRef.current = a;
    const onCanPlay = () => setReady(true);
    a.addEventListener('canplaythrough', onCanPlay);
    return () => a.removeEventListener('canplaythrough', onCanPlay);
  }, []);

  // Drive play/pause + volume based on state
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const shouldPlay = running && !paused && !dead;
    if (shouldPlay) {
      const playPromise = a.play();
      if (playPromise && playPromise.catch) playPromise.catch(() => { /* autoplay blocked */ });
    } else {
      a.pause();
    }
  }, [running, paused, dead]);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const target = muted ? 0 : 0.45;
    // simple fade
    const start = a.volume;
    const dur = 250;
    const t0 = performance.now();
    let raf;
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      a.volume = start + (target - start) * p;
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [muted, running]);

  return { ready };
}
