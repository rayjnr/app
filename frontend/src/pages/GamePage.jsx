import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { CrowdRunner } from '@/game/CrowdRunner';
import MainMenu from '@/components/MainMenu';
import HUD from '@/components/HUD';
import GameOver from '@/components/GameOver';
import PauseOverlay from '@/components/PauseOverlay';
import { useGameMusic } from '@/hooks/useGameMusic';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const initialState = {
  crew: 1, score: 0, distance: 0, coins: 0, kills: 0, speed: 22,
  shieldT: 0, magnetT: 0, boss: null, bossesDefeated: 0,
  biome: 'sunset', muted: false, firing: false,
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
  }, []);

  useEffect(() => {
    if (state.dead && screen === 'play') setScreen('gameover');
  }, [state.dead, screen]);

  const loadScores = async () => {
    setScoresLoading(true);
    try {
      const res = await axios.get(`${API}/scores?limit=10`);
      setScores(res.data || []);
    } catch (e) {
      console.error(e);
      toast.error("Couldn't load the captain's ledger");
    } finally {
      setScoresLoading(false);
    }
  };
  useEffect(() => { loadScores(); }, []);

  const handleStart = () => { setScreen('play'); gameRef.current?.start(); };
  const handleRestart = () => { setScreen('play'); gameRef.current?.start(); };
  const handleMenu = () => {
    setScreen('menu');
    gameRef.current?.reset();
    loadScores();
  };

  const handleSubmit = async (name) => {
    if (!name) return false;
    setSubmitting(true);
    try {
      await axios.post(`${API}/scores`, {
        name: name.slice(0, 16),
        score: state.score,
        distance: state.distance,
        kills: state.kills,
        coins: state.coins,
      });
      toast.success(`Logged in the captain's ledger, ${name}!`);
      await loadScores();
      return true;
    } catch (e) {
      console.error(e);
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
    </div>
  );
}
