import { Users, Coins, Crosshair, Footprints, Pause, Gauge, Shield, Sparkles, Volume2, VolumeX, Skull, Flame } from 'lucide-react';

const BIOME_LABEL = {
  sunset: 'Sunset',
  night: 'Black Night',
  storm: 'Stormwall',
  dawn: 'Dawn Tide',
};

export default function HUD({ state, onPause, onMute, onFireDown, onFireUp }) {
  return (
    <>
      {/* Top-left: crew + score */}
      <div className="absolute top-4 left-4 hud-panel rounded-md px-4 py-3 fade-up" data-testid="hud-top-left">
        <div className="flex items-center gap-2" data-testid="crew-count">
          <Users size={18} className="text-[#5ec8ff]" />
          <span
            className="font-pirate text-3xl text-[#5ec8ff] leading-none"
            style={{ textShadow: '0 0 14px rgba(94,200,255,0.5), 0 2px 0 #0c2a44' }}
          >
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
        {/* Power-up timers + streak */}
        {(state.shieldT > 0 || state.magnetT > 0 || state.streakMul > 1) && (
          <div className="flex gap-2 mt-3 flex-wrap" data-testid="powerup-timers">
            {state.streakMul > 1 && (
              <div
                className="flex items-center gap-1 px-2 py-0.5 rounded text-xs font-display font-bold"
                style={{
                  color: '#ff7a2a',
                  background: 'rgba(255,122,42,0.14)',
                  border: '1px solid rgba(255,122,42,0.55)',
                  boxShadow: '0 0 12px rgba(255,122,42,0.4) inset',
                }}
                data-testid="streak-chip"
              >
                <Flame size={12} />
                <span>×{state.streakMul} · {state.streak}</span>
              </div>
            )}
            {state.shieldT > 0 && (
              <PowerChip color="#7be0ff" icon={<Shield size={12} />} value={state.shieldT} testid="shield-timer" />
            )}
            {state.magnetT > 0 && (
              <PowerChip color="#f6c860" icon={<Sparkles size={12} />} value={state.magnetT} testid="magnet-timer" />
            )}
          </div>
        )}
      </div>

      {/* Boss HP */}
      {state.boss && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 hud-panel rounded-md px-5 py-3 fade-up" data-testid="boss-hud">
          <div className="flex items-center gap-2 justify-center mb-1">
            <Skull size={16} className="text-[#ff5e6c]" />
            <span className="font-pirate text-lg text-[#ff5e6c] tracking-wider">
              SKULL KRAKEN {state.boss.tier > 0 ? `MK ${state.boss.tier + 1}` : ''}
            </span>
            <Skull size={16} className="text-[#ff5e6c]" />
          </div>
          <div className="w-72 h-4 bg-[#1a0c12] border border-[#6b1a26] rounded-sm overflow-hidden relative" data-testid="boss-hp-bar">
            <div
              className="h-full transition-[width] duration-100"
              style={{
                width: `${(state.boss.hp / state.boss.max) * 100}%`,
                background: 'linear-gradient(90deg, #ff7a2a 0%, #ff5e6c 60%, #b91f3a 100%)',
              }}
              data-testid="boss-hp-fill"
            />
            <div className="absolute inset-0 flex items-center justify-center font-display font-bold text-xs text-white" style={{ textShadow: '0 1px 1px #000' }}>
              {state.boss.hp} / {state.boss.max}
            </div>
          </div>
        </div>
      )}

      {/* Top-right: stats + pause + mute */}
      <div className="absolute top-4 right-4 hud-panel rounded-md px-4 py-3 fade-up fade-up-1 flex items-center gap-5" data-testid="hud-top-right">
        <Stat icon={<Footprints size={16} />} label="Wake" value={`${state.distance}m`} testid="stat-distance" />
        <Stat icon={<Coins size={16} className="text-[#f6c860]" />} label="Loot" value={state.coins} testid="stat-coins" />
        <Stat icon={<Crosshair size={16} className="text-[#d9543a]" />} label="Slain" value={state.kills} testid="stat-kills" />
        <Stat icon={<Gauge size={16} className="text-[#5ec8ff]" />} label="Speed" value={state.speed} testid="stat-speed" />
        <Stat icon={<Skull size={16} className="text-[#b8893f]" />} label="Bosses" value={state.bossesDefeated || 0} testid="stat-bosses" />
        <button
          onClick={onMute}
          className="ml-1 hud-panel border border-[#b8893f] px-2 py-1.5 rounded text-xs text-[#d8c89a] hover:text-[#f6c860]"
          data-testid="mute-btn"
          title="Mute (M)"
        >
          {state.muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
        </button>
        <button
          onClick={onPause}
          className="brass-btn px-3 py-1.5 rounded text-sm flex items-center gap-1"
          data-testid="pause-btn"
        >
          <Pause size={14} /> Pause
        </button>
      </div>

      {/* Biome chip */}
      <div className="absolute bottom-6 right-6 hud-panel rounded-md px-3 py-1.5 text-[10px] font-display tracking-[0.3em] uppercase text-[#d8c89a]" data-testid="biome-chip">
        {BIOME_LABEL[state.biome] || state.biome}
      </div>

      {/* FIRE button — hold to shoot. Works for mouse + touch. */}
      <button
        type="button"
        onMouseDown={(e) => { e.preventDefault(); onFireDown?.(); }}
        onMouseUp={(e) => { e.preventDefault(); onFireUp?.(); }}
        onMouseLeave={() => onFireUp?.()}
        onTouchStart={(e) => { e.preventDefault(); onFireDown?.(); }}
        onTouchEnd={(e) => { e.preventDefault(); onFireUp?.(); }}
        data-testid="fire-btn"
        aria-label="Fire muskets"
        className={`absolute bottom-24 right-6 select-none touch-none rounded-full flex items-center justify-center
          font-pirate text-2xl transition-transform active:scale-95
          ${state.firing ? 'scale-95' : ''}`}
        style={{
          width: 96,
          height: 96,
          background: state.firing
            ? 'radial-gradient(circle at 35% 30%, #ff9a4a 0%, #c43b2a 60%, #5a1a0a 100%)'
            : 'radial-gradient(circle at 35% 30%, #ff6a3a 0%, #a8302b 60%, #4a1a0a 100%)',
          color: '#fff5d6',
          border: '3px solid #2a0a08',
          boxShadow: state.firing
            ? 'inset 0 2px 0 rgba(255,255,255,0.4), 0 2px 0 #2a0a08, 0 6px 18px rgba(196,59,42,0.6)'
            : 'inset 0 2px 0 rgba(255,255,255,0.45), 0 6px 0 #2a0a08, 0 12px 24px rgba(196,59,42,0.45)',
          textShadow: '0 1px 0 #2a0a08, 0 0 14px rgba(255,200,120,0.6)',
        }}
      >
        <Flame size={28} className="absolute" style={{ opacity: 0.85, marginTop: -22 }} />
        <span className="mt-3">FIRE</span>
      </button>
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

function PowerChip({ color, icon, value, testid }) {
  return (
    <div
      className="flex items-center gap-1 px-2 py-0.5 rounded text-xs font-display font-bold"
      style={{
        color,
        background: `${color}1a`,
        border: `1px solid ${color}55`,
        boxShadow: `0 0 10px ${color}33 inset`,
      }}
      data-testid={testid}
    >
      {icon}
      <span>{value.toFixed(1)}s</span>
    </div>
  );
}
