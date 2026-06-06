import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { CrowdRunner } from '@/game/CrowdRunner';
import MainMenu from '@/components/MainMenu';
import HUD from '@/components/HUD';
import GameOver from '@/components/GameOver';
import PauseOverlay from '@/components/PauseOverlay';
import Tavern from '@/components/Tavern';     // kept for future re-enable
import SplashLoader from '@/components/SplashLoader';
import { useGameMusic } from '@/hooks/useGameMusic';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const initialState = {
  crew: 1, score: 0, distance: 0, coins: 0, kills: 0, speed: 22,
  shieldT: 0, magnetT: 0, boss: null, bossesDefeated: 0,
  biome: 'sunset', muted: false, firing: false,
  tavern: { open: false, offers: [] },
  upgrades: { coinMul: 1, cannonDmgMul: 1, fireRateMul: 1, shieldBonusS: 0, magnetBonusS: 0 },
  dead: false, paused: false, running: false,
};

export default function GamePage() {
  const canvasRef = useRef(null);
  const gameRef = useRef(null);
  const [state, setState] = useState(initialState);
  const [screen, setScreen] = useState('menu');
  const [scores, setScores] = useState([]);
  const [scoresLoading, setScoresLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [splash, setSplash] = useState(true);

  useGameMusic({
    running: state.running,
    paused: state.paused,
    dead: state.dead,
    muted: state.muted,
  });

  useEffect(() => {
    if (!canvasRef.current) return;
    const game = new CrowdRunner(canvasRef.current, { onState: setState });
    game.mount();
    gameRef.current = game;
    return () => game.unmount();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (state.dead && screen === 'play') setScreen('gameover');
  }, [state.dead, screen]);

  const loadScores = async () => {
    setScoresLoading(true);
    try {
      const res = await axios.get(`${API}/scores?limit=10`);
      setScores(res.data || []);
    } catch (e) {
      toast.error("Couldn't load the captain's ledger");
    } finally {
      setScoresLoading(false);
    }
  };
  // Mount-only: we want to load scores exactly once on first render. `loadScores`
  // is a stable closure inside this component, so omitting it from deps is intentional.
  useEffect(() => { loadScores(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleStart = () => { setScreen('play'); gameRef.current?.start(); };
  const handleRestart = () => { setScreen('play'); gameRef.current?.start(); };
  const handleMenu = () => {
    setScreen('menu');
    gameRef.current?.reset();
    loadScores();
  };

  const handleSubmit = async (name, cardDataUrl) => {
    if (!name) return false;
    setSubmitting(true);
    try {
      const body = {
        name: name.slice(0, 16),
        score: state.score,
        distance: state.distance,
        kills: state.kills,
        coins: state.coins,
      };
      if (cardDataUrl) body.card_image_b64 = cardDataUrl;
      const res = await axios.post(`${API}/scores`, body);
      toast.success(`Logged in the captain's ledger, ${name}!`);
      await loadScores();
      return res.data;     // returns the saved score (incl. id)
    } catch (e) {
      toast.error('The sea ate your score. Try again.');
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="game-shell" data-testid="game-shell">
      <canvas ref={canvasRef} className="game-canvas" data-testid="game-canvas" />

      {screen === 'play' && !state.dead && (
        <HUD
          state={state}
          onPause={() => gameRef.current?.togglePause()}
          onMute={() => gameRef.current?.toggleMute()}
          onFireDown={() => gameRef.current?.setFiring(true)}
          onFireUp={() => gameRef.current?.setFiring(false)}
        />
      )}

      {screen === 'play' && state.paused && (
        <PauseOverlay
          onResume={() => gameRef.current?.togglePause()}
          onQuit={handleMenu}
        />
      )}

      {/* Tavern disabled per design — engine still has the catalog if we re-enable later. */}
      {false && state.tavern?.open && (
        <Tavern
          state={state}
          onBuy={(id) => gameRef.current?.buyUpgrade(id)}
          onClose={() => gameRef.current?.closeTavern()}
        />
      )}

      {screen === 'menu' && (
        <MainMenu onStart={handleStart} scores={scores} scoresLoading={scoresLoading} />
      )}

      {screen === 'gameover' && (
        <GameOver
          state={state}
          onRestart={handleRestart}
          onMenu={handleMenu}
          onSubmit={handleSubmit}
          submitting={submitting}
        />
      )}

      {splash && <SplashLoader onDone={() => setSplash(false)} />}
    </div>
  );
}
