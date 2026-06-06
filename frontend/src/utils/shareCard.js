// Generates a shareable PNG of a player's run + a copy/share helper.
// Renders to an offscreen canvas using the same brass/parchment palette as the game.

const PALETTE = {
  ink: '#2a1a08',
  ink2: '#5a3a10',
  parchTop: '#efd9a3',
  parchMid: '#e3c382',
  parchBot: '#c89d59',
  brass: '#f6c860',
  brassEdge: '#8a5a1c',
  blood: '#a8302b',
  navy: '#0b1623',
};

export async function buildShareCard({ name, score, distance, coins, kills, crew, bossesDefeated, biome }) {
  const W = 1200, H = 630;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');

  // Background — moody navy with sunset gradient
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0b2440');
  sky.addColorStop(0.55, '#3a3a5e');
  sky.addColorStop(0.85, '#d57a3a');
  sky.addColorStop(1, '#1a3a5a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Sun
  const sunGrad = ctx.createRadialGradient(W * 0.78, H * 0.65, 8, W * 0.78, H * 0.65, 220);
  sunGrad.addColorStop(0, 'rgba(255,225,150,1)');
  sunGrad.addColorStop(0.4, 'rgba(255,140,80,0.55)');
  sunGrad.addColorStop(1, 'rgba(255,40,0,0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(W * 0.4, H * 0.4, W * 0.55, H * 0.5);
  ctx.fillStyle = '#ffe39a';
  ctx.beginPath(); ctx.arc(W * 0.78, H * 0.65, 50, 0, Math.PI * 2); ctx.fill();

  // Bridge silhouette
  ctx.fillStyle = 'rgba(20,12,8,0.55)';
  ctx.beginPath();
  ctx.moveTo(W * 0.5, H * 0.62);
  ctx.lineTo(0, H);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  // Parchment panel
  const px = 60, py = 60, pw = W - 120, ph = H - 120;
  const parchGrad = ctx.createLinearGradient(px, py, px, py + ph);
  parchGrad.addColorStop(0, PALETTE.parchTop);
  parchGrad.addColorStop(0.6, PALETTE.parchMid);
  parchGrad.addColorStop(1, PALETTE.parchBot);
  ctx.fillStyle = parchGrad;
  roundRect(ctx, px, py, pw, ph, 12);
  ctx.fill();
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 5;
  ctx.stroke();
  // outer brass border
  ctx.strokeStyle = '#2a1a08';
  ctx.lineWidth = 3;
  roundRect(ctx, px - 6, py - 6, pw + 12, ph + 12, 14);
  ctx.stroke();

  // Corner rivets
  for (const [cx, cy] of [[px+18, py+18], [px+pw-18, py+18], [px+18, py+ph-18], [px+pw-18, py+ph-18]]) {
    ctx.fillStyle = '#6b4423';
    ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a2410';
    ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
  }

  // Logo medallion (top-left of parchment)
  drawLogoMedallion(ctx, px + 110, py + 130, 80);

  // Title
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 64px "Cinzel", serif';
  ctx.textAlign = 'left';
  ctx.fillText('PIRATE CREW RUNNER', px + 220, py + 110);
  ctx.font = '700 22px "DM Sans", sans-serif';
  ctx.fillStyle = PALETTE.ink2;
  ctx.fillText('A Captain\u2019s Tale Inked in the Ledger', px + 220, py + 142);

  // Captain name & score, big
  ctx.font = '900 78px "Cinzel", serif';
  ctx.fillStyle = PALETTE.blood;
  ctx.fillText(safe(name).toUpperCase(), px + 60, py + 250);
  ctx.font = '900 96px "Cinzel", serif';
  ctx.fillStyle = PALETTE.brassEdge;
  ctx.fillText(`${score.toLocaleString()} dbl`, px + 60, py + 340);

  // Stat strip
  const stats = [
    { label: 'DISTANCE', value: `${distance}m` },
    { label: 'SLAIN', value: kills },
    { label: 'COINS', value: coins },
    { label: 'CREW', value: crew },
    { label: 'BOSSES', value: bossesDefeated || 0 },
  ];
  const sx = px + 60, sy = py + ph - 130;
  const sw = (pw - 120) / stats.length;
  for (let i = 0; i < stats.length; i++) {
    const s = stats[i];
    const x = sx + i * sw;
    ctx.fillStyle = 'rgba(120,70,20,0.18)';
    roundRect(ctx, x, sy, sw - 12, 90, 8);
    ctx.fill();
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink2;
    ctx.font = '700 16px "DM Sans", sans-serif';
    ctx.fillText(s.label, x + 16, sy + 30);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '900 38px "Cinzel", serif';
    ctx.fillText(String(s.value), x + 16, sy + 72);
  }

  // Biome chip
  ctx.fillStyle = '#0c1a2a';
  roundRect(ctx, px + pw - 220, py + 200, 160, 36, 6);
  ctx.fill();
  ctx.fillStyle = '#f6c860';
  ctx.font = '700 14px "DM Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText((biome || 'SUNSET').toUpperCase(), px + pw - 140, py + 224);
  ctx.textAlign = 'left';

  // Footer URL prompt
  ctx.fillStyle = PALETTE.ink2;
  ctx.font = '700 18px "DM Sans", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('⚓  CAN YOU OUT-PLUNDER THIS?', px + pw - 24, py + ph - 18);
  ctx.textAlign = 'left';

  // Grain
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = '#3a2410';
  for (let i = 0; i < 500; i++) {
    ctx.fillRect(px + Math.random() * pw, py + Math.random() * ph, 1, 1);
  }
  ctx.globalAlpha = 1;

  return cv.toDataURL('image/png');
}

function drawLogoMedallion(ctx, cx, cy, r) {
  // brass circle
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#fff5d6');
  g.addColorStop(0.55, '#f6c860');
  g.addColorStop(1, '#8a5a1c');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#3a2410';
  ctx.lineWidth = 3;
  ctx.stroke();

  // crossed muskets
  ctx.save();
  ctx.translate(cx, cy);
  for (const rot of [Math.PI / 4, -Math.PI / 4]) {
    ctx.save();
    ctx.rotate(rot);
    ctx.fillStyle = '#7a4f1a';
    ctx.fillRect(-r * 0.55, -r * 0.04, r * 1.05, r * 0.08);
    ctx.fillStyle = '#c8923a';
    ctx.fillRect(r * 0.35, -r * 0.05, r * 0.12, r * 0.10);
    ctx.fillStyle = '#4a2e10';
    ctx.fillRect(-r * 0.65, -r * 0.06, r * 0.18, r * 0.12);
    ctx.restore();
  }
  ctx.restore();

  // skull
  ctx.fillStyle = '#fffaea';
  ctx.beginPath(); ctx.ellipse(cx, cy - r * 0.05, r * 0.35, r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#3a2410';
  ctx.lineWidth = 2;
  ctx.stroke();
  // eyes
  ctx.fillStyle = '#1a0a0a';
  ctx.beginPath(); ctx.ellipse(cx - r * 0.12, cy - r * 0.08, r * 0.08, r * 0.10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + r * 0.12, cy - r * 0.08, r * 0.08, r * 0.10, 0, 0, Math.PI * 2); ctx.fill();
  // jaw
  ctx.fillRect(cx - r * 0.2, cy + r * 0.16, r * 0.4, r * 0.14);
  ctx.fillStyle = '#fffaea';
  for (let i = 0; i < 5; i++) ctx.fillRect(cx - r * 0.16 + i * (r * 0.08), cy + r * 0.18, r * 0.05, r * 0.10);
  // bandana
  ctx.fillStyle = '#a8302b';
  ctx.fillRect(cx - r * 0.3, cy - r * 0.26, r * 0.6, r * 0.10);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function safe(s) {
  if (!s) return 'CAPTAIN';
  return String(s).slice(0, 18);
}

export function buildShareText({ name, score, distance, kills, coins }) {
  return `⚓ ${name || 'Captain'} just pillaged ${score.toLocaleString()} doubloons ` +
    `across ${distance}m, slew ${kills} skeletons, and pocketed ${coins} coins in Pirate Crew Runner. ` +
    `Out-plunder me: ${window.location.origin}`;
}

export function downloadDataUrl(dataUrl, filename) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
