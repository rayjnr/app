import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skull, RotateCcw, Home, Coins, Footprints, Crosshair, Share2, Download, Copy, Check } from 'lucide-react';
import Logo from '@/components/Logo';
import { buildShareCard, buildShareText, downloadDataUrl } from '@/utils/shareCard';
import { toast } from 'sonner';

export default function GameOver({ state, onRestart, onMenu, onSubmit, submitting }) {
  const [name, setName] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [cardUrl, setCardUrl] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savedScoreId, setSavedScoreId] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || submitted) return;
    // Generate card up-front so it can be attached to the score for OG sharing
    let cardData = cardUrl;
    if (!cardData) {
      try {
        cardData = await buildShareCard({
          name: name.trim(),
          score: state.score,
          distance: state.distance,
          kills: state.kills,
          coins: state.coins,
          crew: state.crew,
          bossesDefeated: state.bossesDefeated || 0,
          biome: state.biome,
        });
        setCardUrl(cardData);
      } catch {
        // Share-card rendering is best-effort. We deliberately swallow the error
        // so a canvas failure can't block score submission. Card stays null.
        cardData = null;
      }
    }
    const saved = await onSubmit(name.trim(), cardData);
    if (saved) {
      setSubmitted(true);
      if (saved.id) setSavedScoreId(saved.id);
    }
  };

  const generateCard = async () => {
    setGenerating(true);
    try {
      const url = await buildShareCard({
        name: name.trim() || 'Captain',
        score: state.score,
        distance: state.distance,
        kills: state.kills,
        coins: state.coins,
        crew: state.crew,
        bossesDefeated: state.bossesDefeated || 0,
        biome: state.biome,
      });
      setCardUrl(url);
    } catch (err) {
      toast.error('Could not draw the share card.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = () => {
    if (!cardUrl) return;
    downloadDataUrl(cardUrl, `pirate-crew-runner-${(name || 'captain').toLowerCase().replace(/\s+/g, '-')}.png`);
    toast.success('Card saved to your spoils.');
  };

  const handleCopyLink = async () => {
    try {
      const apiBase = process.env.REACT_APP_BACKEND_URL || window.location.origin;
      const shareUrl = savedScoreId
        ? `${apiBase}/api/r/${savedScoreId}`
        : window.location.origin;
      const text = buildShareText({
        name: name.trim() || 'Captain',
        score: state.score,
        distance: state.distance,
        kills: state.kills,
        coins: state.coins,
      }).replace(/Out-plunder me:.*$/, `Out-plunder me: ${shareUrl}`);
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success(savedScoreId
        ? 'Share link copied — your card will preview on Discord/Twitter.'
        : 'Brag text copied — sign the ledger first for a live preview link.');
      setTimeout(() => setCopied(false), 1800);
    } catch (err) {
      toast.error('Clipboard refused. Copy manually.');
    }
  };

  return (
    <div
      className="absolute inset-0 flex items-center justify-center p-6"
      style={{ background: 'radial-gradient(ellipse at center, rgba(60,10,8,0.55) 0%, rgba(0,0,0,0.85) 70%)' }}
      data-testid="game-over"
    >
      <Card className="parchment p-8 max-w-lg w-full fade-up max-h-[95vh] overflow-y-auto">
        <div className="flex flex-col items-center text-center">
          <Logo size={64} glow={false} className="mb-1 opacity-80" />
          <Skull size={40} className="text-[#5a1a0a] mb-2 sway -mt-2" />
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

          {/* Share-your-run card */}
          <div className="w-full mt-5 pt-5 border-t border-[#6b4423]/40" data-testid="share-section">
            <div className="flex items-center justify-center gap-2 text-[#5a3a10] font-display text-xs tracking-[0.3em] uppercase mb-3">
              <Share2 size={14} /> Brag at the Next Port
            </div>
            {!cardUrl ? (
              <Button
                onClick={generateCard}
                disabled={generating}
                className="brass-btn w-full h-11 text-sm rounded-md"
                data-testid="generate-card-btn"
              >
                {generating ? 'Etching the canvas…' : '🎨 Generate Share Card'}
              </Button>
            ) : (
              <div className="space-y-3">
                <div
                  className="rounded-md overflow-hidden border-2 border-[#6b4423]"
                  style={{ boxShadow: '0 6px 18px rgba(0,0,0,0.35)' }}
                  data-testid="share-card-preview"
                >
                  <img src={cardUrl} alt="Your run card" className="block w-full" />
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={handleDownload}
                    className="brass-btn flex-1 h-10 text-sm rounded-md"
                    data-testid="download-card-btn"
                  >
                    <Download size={14} className="mr-2" /> Download PNG
                  </Button>
                  <Button
                    onClick={handleCopyLink}
                    variant="outline"
                    className="flex-1 h-10 text-sm rounded-md border-[#6b4423] text-[#2a1a08] hover:bg-[#e8c98a]"
                    data-testid="copy-link-btn"
                  >
                    {copied ? <Check size={14} className="mr-2" /> : <Copy size={14} className="mr-2" />}
                    {copied ? 'Copied' : 'Copy Brag + Link'}
                  </Button>
                </div>
              </div>
            )}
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
