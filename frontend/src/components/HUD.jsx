import { Users, Coins, Crosshair, Footprints, Pause, Gauge } from 'lucide-react';

export default function HUD({ state, onPause }) {
  return (
    <>
      {/* Top-left: crew + score */}
      <div className="absolute top-4 left-4 hud-panel rounded-md px-4 py-3 fade-up" data-testid="hud-top-left">
        <div className="flex items-center gap-2" data-testid="crew-count">
          <Users size={18} className="text-[#5ec8ff]" />
          <span className="font-pirate text-3xl text-[#5ec8ff] leading-none" style={{ textShadow: '0 0 14px rgba(94,200,255,0.5), 0 2px 0 #0c2a44' }}>
            {state.crew}
          </span>
          <span className="text-[#a89671] text-[10px] uppercase tracking-[0.3em] ml-1">Crew</span>
        </div>
        <div className="font-pirate text-2xl gold-text leading-none mt-2" data-testid="score-value">
          {state.score.toLocaleString()}
        </div>
        <div className="text-[#a89671] font-display text-[10px] tracking-[0.35em] uppercase mt-1">
          Doubloons of Glory
        </div>
      </div>

      {/* Top-right: stats + pause */}
      <div className="absolute top-4 right-4 hud-panel rounded-md px-4 py-3 fade-up fade-up-1 flex items-center gap-5" data-testid="hud-top-right">
        <Stat icon={<Footprints size={16} />} label="Wake" value={`${state.distance}m`} testid="stat-distance" />
        <Stat icon={<Coins size={16} className="text-[#f6c860]" />} label="Loot" value={state.coins} testid="stat-coins" />
        <Stat icon={<Crosshair size={16} className="text-[#d9543a]" />} label="Slain" value={state.kills} testid="stat-kills" />
        <Stat icon={<Gauge size={16} className="text-[#5ec8ff]" />} label="Speed" value={state.speed} testid="stat-speed" />
        <button
          onClick={onPause}
          className="ml-2 brass-btn px-3 py-1.5 rounded text-sm flex items-center gap-1"
          data-testid="pause-btn"
        >
          <Pause size={14} /> Pause
        </button>
      </div>

      {/* Bottom-center: drag hint */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-center pointer-events-none" data-testid="drag-hint">
        <div className="hud-panel rounded-md px-4 py-2 inline-flex items-center gap-2 flicker">
          <span className="font-display text-[#d8c89a] text-xs uppercase tracking-[0.3em]">
            ← drag to steer the crew →
          </span>
        </div>
      </div>
    </>
  );
}

function Stat({ icon, label, value, testid }) {
  return (
    <div className="flex items-center gap-2" data-testid={testid}>
      {icon}
      <div className="leading-tight">
        <div className="font-display font-bold text-sm text-[#f4e8c1]">{value}</div>
        <div className="text-[#a89671] text-[9px] tracking-[0.3em] uppercase">{label}</div>
      </div>
    </div>
  );
}
