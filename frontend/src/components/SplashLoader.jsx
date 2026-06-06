import { useEffect, useState } from 'react';

// Splash loading screen — full-bleed Captnhack surfing the wave with the game title.
// Auto-fades out once the splash image + theme audio have either loaded or 2.5s have passed.
export default function SplashLoader({ onDone }) {
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    // Track real asset loads with a soft timeout floor so it never blocks the user.
    let cancelled = false;
    const assets = [
      '/images/splash-hero.png',
      '/images/character.png',
      '/audio/theme.mp3',
    ];
    let loaded = 0;
    const tick = () => {
      loaded += 1;
      if (!cancelled) setProgress(Math.min(1, loaded / assets.length));
    };
    assets.forEach((src) => {
      if (src.endsWith('.mp3')) {
        const a = new Audio();
        a.preload = 'auto';
        a.oncanplaythrough = tick;
        a.onerror = tick;
        a.src = src;
      } else {
        const img = new Image();
        img.onload = tick;
        img.onerror = tick;
        img.src = src;
      }
    });

    const min = setTimeout(() => {
      if (!cancelled) setProgress((p) => Math.max(p, 1));
    }, 1800);
    const max = setTimeout(() => {
      if (!cancelled) finish();
    }, 4500);

    return () => { cancelled = true; clearTimeout(min); clearTimeout(max); };
    // Effect is intentionally mount-only — `onDone` is stable in our usage,
    // and the asset list is a fixed constant.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finish = () => {
    setDone(true);
    setTimeout(() => onDone?.(), 480);
  };

  useEffect(() => {
    if (progress >= 1 && !done) {
      const t = setTimeout(finish, 600);
      return () => clearTimeout(t);
    }
    return undefined;
    // `finish` is a stable closure; including it would loop on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress, done]);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center transition-opacity duration-500 ${done ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
      style={{
        background:
          'radial-gradient(ellipse at 50% 35%, #1a1240 0%, #06081e 55%, #03060e 100%)',
      }}
      data-testid="splash-loader"
    >
      {/* Decorative starfield */}
      <div
        className="absolute inset-0 opacity-50"
        style={{
          backgroundImage:
            'radial-gradient(1px 1px at 20% 30%, #fff 50%, transparent 51%),' +
            'radial-gradient(1px 1px at 70% 60%, #fff 50%, transparent 51%),' +
            'radial-gradient(1px 1px at 40% 80%, #fff 50%, transparent 51%),' +
            'radial-gradient(1px 1px at 85% 25%, #ffd 50%, transparent 51%),' +
            'radial-gradient(1px 1px at 15% 70%, #fff 50%, transparent 51%),' +
            'radial-gradient(1px 1px at 60% 15%, #fff 50%, transparent 51%)',
          backgroundSize: '300px 300px',
          backgroundRepeat: 'repeat',
        }}
      />

      {/* Hero image */}
      <img
        src="/images/splash-hero.png"
        alt="Captnhack riding the bridge"
        className="relative z-10 sway"
        style={{
          maxWidth: 'min(60vw, 460px)',
          maxHeight: '52vh',
          objectFit: 'contain',
          filter:
            'drop-shadow(0 22px 60px rgba(0,0,0,0.65)) drop-shadow(0 0 36px rgba(255,90,180,0.5))',
        }}
        data-testid="splash-hero"
      />

      {/* Title */}
      <h1
        className="font-pirate text-6xl md:text-7xl lg:text-8xl mt-2 leading-none relative z-10 title-glow"
        style={{ color: '#f4e8c1' }}
      >
        <span
          style={{
            color: '#ff7ad9',
            textShadow:
              '0 0 24px rgba(255,122,217,0.6), 0 2px 0 #2a1a08, 0 4px 0 #4a2e10, 0 8px 22px rgba(0,0,0,0.7)',
          }}
        >
          CAPTNHACK
        </span>
        <span className="text-[#f6c860] ml-3" style={{ textShadow: '0 0 24px rgba(246,200,96,0.45), 0 2px 0 #2a1a08, 0 4px 0 #4a2e10' }}>
          ATTACK
        </span>
      </h1>
      <div className="text-[#a89671] font-display tracking-[0.4em] text-[10px] uppercase mt-2 z-10">
        Plunder · Pillage · Persist
      </div>

      {/* Progress bar */}
      <div className="relative z-10 mt-8 w-[min(70vw,360px)]" data-testid="splash-progress">
        <div className="h-2 rounded-full overflow-hidden border border-[#6b4423] bg-[#0c1a2a]">
          <div
            className="h-full transition-[width] duration-150"
            style={{
              width: `${Math.floor(progress * 100)}%`,
              background:
                'linear-gradient(90deg, #ff7ad9 0%, #f6c860 60%, #fff5d6 100%)',
              boxShadow: '0 0 12px rgba(246,200,96,0.6)',
            }}
          />
        </div>
        <div className="text-center text-[#a89671] text-xs mt-2 font-display tracking-[0.25em] uppercase flicker">
          Hoisting the colors…
        </div>
      </div>
    </div>
  );
}
