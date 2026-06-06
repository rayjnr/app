import { Coins, Users, Shield, Sparkles, Wrench, Wind, Beer, Heart, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

const ICONS = {
  reinforcement: Users,
  reinforcement_big: Users,
  iron_hull: Shield,
  steady_hand: Zap,
  lucky_charm: Sparkles,
  longer_shield: Shield,
  longer_magnet: Wind,
  patch_kit: Heart,
};

export default function Tavern({ state, onBuy, onClose }) {
  const offers = state.tavern?.offers || [];
  return (
    <div
      className="absolute inset-0 flex items-center justify-center p-6 z-30"
      style={{ background: 'rgba(7,16,28,0.82)', backdropFilter: 'blur(14px)' }}
      data-testid="tavern-modal"
    >
      <Card className="parchment p-7 max-w-2xl w-full fade-up max-h-[92vh] overflow-y-auto">
        <div className="flex flex-col items-center text-center">
          <Beer size={48} className="text-[#6b4423] mb-1 sway" />
          <div className="font-pirate text-5xl text-[#2a1a08] title-glow" style={{ textShadow: '0 2px 0 #6b4423' }}>
            The Tavern
          </div>
          <div className="text-[#5a3a10] font-display text-sm mt-2 mb-5 uppercase tracking-[0.3em]">
            One round, captain. Pick your poison.
          </div>

          <div className="flex items-center gap-2 mb-5 bg-[#0c1a2a] text-[#f6c860] px-4 py-2 rounded font-display font-bold border-2 border-[#6b4423]">
            <Coins size={18} />
            <span data-testid="tavern-coins">{state.coins} doubloons</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 w-full mb-5" data-testid="tavern-offers">
            {offers.length === 0 ? (
              <div className="col-span-3 text-[#5a3a10] font-display text-sm py-10">
                The tavern is empty tonight. Hoist the sails.
              </div>
            ) : (
              offers.map((o) => {
                const Icon = ICONS[o.id] || Wrench;
                const afford = state.coins >= o.cost;
                return (
                  <div
                    key={o.id}
                    className="bg-[#f6e6bc] border-2 border-[#6b4423] rounded p-4 flex flex-col items-center text-center"
                    style={{ boxShadow: 'inset 0 0 14px rgba(120,70,20,0.2)' }}
                    data-testid={`tavern-offer-${o.id}`}
                  >
                    <div
                      className="w-12 h-12 rounded-full flex items-center justify-center mb-2"
                      style={{ background: 'linear-gradient(180deg, #f3c878 0%, #c8923a 100%)', border: '2px solid #4a2e10' }}
                    >
                      <Icon size={22} className="text-[#2a1a08]" />
                    </div>
                    <div className="font-pirate text-xl text-[#2a1a08] leading-tight">{o.name}</div>
                    <div className="text-[#5a3a10] font-display text-xs mt-1 mb-3 min-h-[2.5rem]">{o.desc}</div>
                    <Button
                      onClick={() => onBuy(o.id)}
                      disabled={!afford}
                      className={`brass-btn w-full h-10 text-sm rounded-md ${!afford ? 'opacity-50 cursor-not-allowed' : ''}`}
                      data-testid={`buy-${o.id}`}
                    >
                      <Coins size={14} className="mr-1" /> {o.cost}
                    </Button>
                  </div>
                );
              })
            )}
          </div>

          <Button
            onClick={onClose}
            variant="outline"
            className="border-[#6b4423] text-[#2a1a08] hover:bg-[#e8c98a] h-11 px-8 rounded-md"
            data-testid="tavern-close-btn"
          >
            ⚓ Back to the Sea
          </Button>
        </div>
      </Card>
    </div>
  );
}
