import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skull, RotateCcw, Home, Coins, Footprints, Crosshair } from 'lucide-react';
import Logo from '@/components/Logo';

export default function GameOver({ state, onRestart, onMenu, onSubmit, submitting }) {
  const [name, setName] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || submitted) return;
    const ok = await onSubmit(name.trim());
    if (ok) setSubmitted(true);
  };

  return (
    <div
      className="absolute inset-0 flex items-center justify-center p-6"
      style={{ background: 'radial-gradient(ellipse at center, rgba(60,10,8,0.55) 0%, rgba(0,0,0,0.85) 70%)' }}
      data-testid="game-over"
    >
      <Card className="parchment p-8 max-w-md w-full fade-up">
        <div className="flex flex-col items-center text-center">
          <Logo size={64} glow={false} className="mb-1 opacity-70" />
          <Skull size={40} className="text-[#5a1a0a] mb-2 sway -mt-2" />
          <div className="font-pirate text-5xl text-[#2a1a08] title-glow" style={{ textShadow: '0 2px 0 #6b4423' }}>
            Dead Men Tell No Tales
          </div>
          <div className="text-[#5a3a10] font-display text-sm mt-2 mb-6 uppercase tracking-[0.3em]">
            Your crew is gone
          </div>

          <div className="grid grid-cols-3 gap-3 w-full mb-6">
            <StatBox label="Score" value={state.score.toLocaleString()} testid="final-score" />
            <StatBox icon={<Footprints size={14} />} label="Distance" value={`${state.distance}m`} testid="final-distance" />
            <StatBox icon={<Crosshair size={14} />} label="Slain" value={state.kills} testid="final-kills" />
            <StatBox icon={<Coins size={14} />} label="Coins" value={state.coins} testid="final-coins" />
            <StatBox label="Top Speed" value={state.speed} testid="final-speed" />
            <StatBox label="Final Crew" value={state.crew} testid="final-crew" />
          </div>

          {!submitted ? (
            <form onSubmit={handleSubmit} className="w-full space-y-3 mb-4">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={16}
                placeholder="Captain's name"
                className="bg-[#f6e6bc] border-[#6b4423] text-[#2a1a08] placeholder:text-[#8a6a40] font-display"
                data-testid="captain-name-input"
              />
              <Button
                type="submit"
                disabled={!name.trim() || submitting}
                className="brass-btn w-full h-12 text-lg rounded-md"
                data-testid="submit-score-btn"
              >
                {submitting ? 'Sealing the ledger…' : '📜 Sign the Ledger'}
              </Button>
            </form>
          ) : (
            <div className="text-[#2a1a08] font-display text-sm mb-4">
              Inked. May the tides remember you.
            </div>
          )}

          <div className="flex gap-3 w-full">
            <Button onClick={onRestart} className="brass-btn flex-1 h-12 text-base rounded-md" data-testid="restart-btn">
              <RotateCcw size={16} className="mr-2" /> Sail Again
            </Button>
            <Button onClick={onMenu} variant="outline"
              className="flex-1 h-12 text-base rounded-md border-[#6b4423] text-[#2a1a08] hover:bg-[#e8c98a]"
              data-testid="menu-btn">
              <Home size={16} className="mr-2" /> To Port
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

function StatBox({ label, value, icon, testid }) {
  return (
    <div
      className="bg-[#f6e6bc] border-2 border-[#6b4423] rounded p-2"
      data-testid={testid}
      style={{ boxShadow: 'inset 0 0 10px rgba(120,70,20,0.25)' }}
    >
      <div className="text-[#5a3a10] text-[10px] uppercase tracking-widest flex items-center justify-center gap-1">
        {icon}{label}
      </div>
      <div className="font-pirate text-xl text-[#2a1a08] mt-1 leading-none">{value}</div>
    </div>
  );
}
