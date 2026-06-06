import { Skull, Anchor, Hand, Coins, Users, Plus, Minus } from 'lucide-react';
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
          <div className="flex items-center gap-3 text-[#f6c860] font-display tracking-[0.4em] text-xs uppercase">
            <Anchor size={16} /> A Pirate Crew Brawl
          </div>
          <h1 className="font-pirate text-6xl md:text-7xl lg:text-8xl leading-[0.95] text-[#f4e8c1] title-glow">
            Pirate Crew<br />
            <span className="text-[#f6c860]">Runner</span>
          </h1>
          <p className="text-[#d8c89a] text-base md:text-lg max-w-xl leading-relaxed">
            Lead your crew across an endless red-rope bridge. Drag through{' '}
            <span className="text-[#5ec8ff] font-bold">blue gates</span> to recruit more pirates,
            dodge the <span className="text-[#ff5e6c] font-bold">red gates</span> that send them
            overboard, and slam into skeleton war-bands head-on. The bigger your crew, the longer you survive.
          </p>

          <div className="flex flex-wrap gap-3 items-center">
            <Button
              size="lg"
              data-testid="start-game-btn"
              onClick={onStart}
              className="brass-btn h-14 px-10 text-2xl rounded-md"
            >
              ⚓ Set Sail
            </Button>
            <div className="flex items-center gap-2 text-[#a89671] text-sm pl-3">
              <Hand size={18} /> Drag, swipe, or A / D
            </div>
          </div>

          <Card className="parchment p-6 fade-up fade-up-2 max-w-xl">
            <div className="font-pirate text-2xl mb-3 text-[#2a1a08]">Articles of Engagement</div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-[#2a1a08] font-display text-sm">
              <div><b>Drag</b> / <b>Swipe</b> — Steer crew</div>
              <div><b>A / D</b> or <b>← →</b> — Keyboard</div>
              <div><b>P / Esc</b> — Pause</div>
              <div><b>Hold center</b> — Stay still</div>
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
                title="Blue Gate"
                desc="Adds the printed number of crewmates to your gang." />
              <RuleRow color="#ff5e6c" icon={<Minus size={14} />}
                title="Red Gate"
                desc="Subtracts that many crewmates — pick the lesser evil." />
              <RuleRow color="#f4e8c1" icon={<Skull size={14} />}
                title="Skeleton Band"
                desc="Head-on clash. Both sides lose units 1-for-1." />
              <RuleRow color="#f6c860" icon={<Coins size={14} />}
                title="Doubloons"
                desc="Coin trails on the planks — sweet, sweet score." />
              <RuleRow color="#a8302b" icon={<Skull size={14} />}
                title="Wipeout"
                desc="If your crew hits zero, the kraken takes the captain." />
            </ul>
          </Card>

          <Card className="hud-panel p-5 rounded-md" data-testid="leaderboard">
            <div className="flex items-center gap-2 mb-3 text-[#f6c860] font-display uppercase tracking-[0.25em] text-xs">
              <Skull size={14} /> Captain's Ledger
            </div>
            {scoresLoading ? (
              <div className="text-[#a89671] text-sm">Hoisting the colors…</div>
            ) : scores.length === 0 ? (
              <div className="text-[#a89671] text-sm">No legends yet. Be the first.</div>
            ) : (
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
            )}
          </Card>
        </div>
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
