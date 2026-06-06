import { Skull, Anchor, Hand, Coins, Users, Plus, Minus, Shield, Sparkles, Crosshair, CloudRain, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export default function MainMenu({ onStart, scores = [], scoresLoading }) {
  return (
    <div
      className="absolute inset-0 flex items-center justify-center p-6 overflow-y-auto"
      style={{ background: 'radial-gradient(ellipse at 50% 30%, rgba(20,30,46,0.55) 0%, rgba(7,16,28,0.92) 70%)' }}
      data-testid="main-menu"
    >
      <div className="grid grid-cols-1 lg:grid-cols-[1.3fr_1fr] gap-10 max-w-6xl w-full items-start">
        <div className="space-y-7 fade-up">
          <div className="flex items-center gap-5">
            {/* Player character — Captnhack himself */}
            <img
              src="/images/character.png"
              alt="Captnhack"
              data-testid="splash-image"
              className="sway"
              style={{
                width: 220,
                height: 220,
                objectFit: 'contain',
                mixBlendMode: 'lighten',
                filter: 'drop-shadow(0 18px 36px rgba(0,0,0,0.6)) drop-shadow(0 0 28px rgba(255,90,180,0.45))',
              }}
            />
            <div>
              <div className="flex items-center gap-2 text-[#ff7ad9] font-display tracking-[0.4em] text-[10px] uppercase">
                <Anchor size={12} /> A Pirate Crew Brawl
              </div>
              <div className="font-pirate text-[#d8c89a] tracking-[0.15em] text-sm mt-1">Plunder · Pillage · Persist</div>
            </div>
          </div>
          <h1
            className="font-pirate text-6xl md:text-7xl lg:text-8xl leading-[0.95] title-glow"
            style={{ color: '#f4e8c1' }}
            data-testid="game-title"
          >
            <span style={{ color: '#ff7ad9', textShadow: '0 0 18px rgba(255,122,217,0.55), 0 2px 0 #2a1a08, 0 4px 0 #4a2e10, 0 6px 18px rgba(0,0,0,0.6)' }}>CAPTNHACK</span><br />
            <span className="text-[#f6c860]">ATTACK</span>
          </h1>
          <p className="text-[#d8c89a] text-base md:text-lg max-w-xl leading-relaxed">
            Captain Hack is back. Surf the endless red-rope bridge through{' '}
            <span className="text-[#d57a3a] font-bold">sunset</span>,{' '}
            <span className="text-[#9aa6c0] font-bold">storm</span>, and{' '}
            <span className="text-[#3a3a5e] font-bold">night</span>. Recruit pirates at{' '}
            <span className="text-[#5ec8ff] font-bold">blue gates</span>, dodge{' '}
            <span className="text-[#ff5e6c] font-bold">red gates</span>, and let your crew's
            muskets shred a sea of skeletons. Every <span className="gold-text font-bold">500 m</span>, a
            Skull Kraken rises. At <span className="gold-text font-bold">1 500 m</span> the Sea-Witch arrives — and her bones come for you.
          </p>

          <div className="flex flex-wrap gap-3 items-center text-[#a89671] text-sm">
            <Hand size={18} /> Drag, swipe, or A / D to steer
          </div>

          <Card className="parchment p-6 fade-up fade-up-2 max-w-xl">
            <div className="font-pirate text-2xl mb-3 text-[#2a1a08]">Articles of Engagement</div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-[#2a1a08] font-display text-sm">
              <div><b>Drag</b> / <b>Swipe</b> — Steer crew</div>
              <div><b>A / D</b> or <b>← →</b> — Keyboard</div>
              <div><b>Hold / Space</b> — Fire muskets</div>
              <div><b>P / Esc</b> — Pause</div>
              <div><b>M</b> — Mute SFX</div>
            </div>
          </Card>
        </div>

        <div className="space-y-6 fade-up fade-up-1">
          <Card className="hud-panel p-5 rounded-md" data-testid="rules-panel">
            <div className="flex items-center gap-2 mb-3 text-[#f6c860] font-display uppercase tracking-[0.25em] text-xs">
              <Users size={14} /> The Rules of the Run
            </div>
            <ul className="space-y-3 text-sm">
              <RuleRow color="#5ec8ff" icon={<Plus size={14} />}
                title="Blue Gate · +N"
                desc="Adds N crewmates to your gang." />
              <RuleRow color="#ff5e6c" icon={<Minus size={14} />}
                title="Red Gate · −N"
                desc="Subtracts N crew — pick the lesser evil." />
              <RuleRow color="#bdf67a" icon={<Users size={14} />}
                title="×2 / ×3 Gates"
                desc="Multiply your entire crew. ×3 is a rare jackpot." />
              <RuleRow color="#ff9a5a" icon={<Minus size={14} />}
                title="×½ Gate"
                desc="Halves the crew — avoid unless paired with ×3." />
              <RuleRow color="#7be0ff" icon={<Shield size={14} />}
                title="Shield Gate"
                desc="6 s of invincibility — blocks red gates, sweeps & cannonballs." />
              <RuleRow color="#f6c860" icon={<Sparkles size={14} />}
                title="Magnet Gate"
                desc="6 s of coin-pulling on every doubloon in sight." />
              <RuleRow color="#f4e8c1" icon={<Skull size={14} />}
                title="Skeleton Band"
                desc="Charging mob. Your crew shoots back — hold FIRE." />
              <RuleRow color="#a8302b" icon={<Crosshair size={14} />}
                title="Skull Kraken (Mk I @ 500m)"
                desc="Cannon-equipped. Each hit costs you 10 men — dodge sideways." />
              <RuleRow color="#7a3b8e" icon={<Crosshair size={14} />}
                title="Skull Kraken Mk II (1 000 m+)"
                desc="Cannon + sweeping tentacle. Telegraph then sweep." />
              <RuleRow color="#7be07b" icon={<Skull size={14} />}
                title="Sea-Witch Mk III (1 500 m+)"
                desc="Summons skeleton waves on top of the cannon & sweep — the bones never end." />
              <RuleRow color="#bdf67a" icon={<Plus size={14} />}
                title="Threaded Lane"
                desc="Double-red gates leave a narrow safe lane in the middle. Center up to thread it." />
              <RuleRow color="#8eb4ff" icon={<CloudRain size={14} />}
                title="Shifting Tides"
                desc="The bridge rotates through sunset, dawn, storm & night biomes." />
            </ul>
          </Card>

          <Card className="hud-panel p-5 rounded-md" data-testid="leaderboard">
            <div className="flex items-center gap-2 mb-3 text-[#f6c860] font-display uppercase tracking-[0.25em] text-xs">
              <Skull size={14} /> Captain's Ledger
            </div>
            {(() => {
              if (scoresLoading) {
                return <div className="text-[#a89671] text-sm">Hoisting the colors…</div>;
              }
              if (scores.length === 0) {
                return <div className="text-[#a89671] text-sm">No legends yet. Be the first.</div>;
              }
              return (
              <ol className="space-y-1.5 text-[#f4e8c1]">
                {scores.slice(0, 8).map((s, i) => (
                  <li key={s.id || i} className="flex items-center justify-between text-sm font-display" data-testid={`score-row-${i}`}>
                    <span className="flex items-center gap-3">
                      <span className={`w-6 inline-block text-right ${i < 3 ? 'text-[#f6c860]' : 'text-[#a89671]'}`}>{i + 1}</span>
                      <span className="truncate max-w-[120px]">{s.name}</span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="gold-text font-bold">{s.score.toLocaleString()}</span>
                      <span className="text-[#a89671] flex items-center gap-1 text-xs">
                        <Coins size={12} />{s.coins}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
              );
            })()}
          </Card>
        </div>
      </div>

      {/* Floating Play CTA — dead-centre over the entire menu so it's the unmistakable focal point */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-4 z-20">
        {scores.length > 0 && (
          <div
            className="pointer-events-auto flex items-center gap-2 px-5 py-2 rounded-full backdrop-blur-md"
            data-testid="top-captain-banner"
            style={{
              background: 'rgba(7,16,28,0.65)',
              border: '1px solid rgba(246,200,96,0.45)',
              boxShadow: '0 0 22px rgba(246,200,96,0.25)',
            }}
          >
            <Trophy size={14} className="text-[#f6c860]" />
            <span className="text-[#a89671] font-display tracking-[0.25em] uppercase text-[10px]">
              Top Captain
            </span>
            <span className="text-[#f4e8c1] font-bold text-sm truncate max-w-[160px]">
              {scores[0].name}
            </span>
            <span className="gold-text font-bold text-sm tabular-nums">
              {scores[0].score.toLocaleString()}
            </span>
          </div>
        )}
        <Button
          size="lg"
          data-testid="start-game-btn"
          onClick={onStart}
          className="brass-btn pointer-events-auto h-20 px-16 text-3xl rounded-md sway"
          style={{ boxShadow: '0 0 48px rgba(246,200,96,0.55), 0 18px 40px rgba(0,0,0,0.5)' }}
        >
          ⚓ Play Game
        </Button>
      </div>
    </div>
  );
}

function RuleRow({ color, icon, title, desc }) {
  return (
    <li className="flex gap-3 items-start">
      <span
        className="mt-0.5 inline-flex items-center justify-center w-6 h-6 rounded"
        style={{ background: `${color}22`, border: `1px solid ${color}88`, color }}
      >
        {icon}
      </span>
      <div>
        <div className="font-display font-bold" style={{ color }}>{title}</div>
        <div className="text-[#a89671] text-xs">{desc}</div>
      </div>
    </li>
  );
}
