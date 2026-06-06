import { Button } from '@/components/ui/button';
import { Play, Home } from 'lucide-react';

export default function PauseOverlay({ onResume, onQuit }) {
  return (
    <div
      className="absolute inset-0 flex items-center justify-center p-6"
      style={{ background: 'rgba(7,16,28,0.78)', backdropFilter: 'blur(16px)' }}
      data-testid="pause-overlay"
    >
      <div className="text-center fade-up">
        <div className="font-pirate text-6xl text-[#f6c860] title-glow mb-2">Becalmed</div>
        <div className="text-[#a89671] font-display uppercase tracking-[0.3em] text-xs mb-8">
          The wind has stopped
        </div>
        <div className="flex flex-col gap-3 items-center">
          <Button
            onClick={onResume}
            className="brass-btn h-12 px-10 text-lg rounded-md"
            data-testid="resume-btn"
          >
            <Play size={16} className="mr-2" /> Catch the Wind
          </Button>
          <Button
            onClick={onQuit}
            variant="ghost"
            className="text-[#a89671] hover:text-[#f4e8c1] hover:bg-transparent"
            data-testid="quit-btn"
          >
            <Home size={14} className="mr-2" /> Abandon Run
          </Button>
        </div>
      </div>
    </div>
  );
}
