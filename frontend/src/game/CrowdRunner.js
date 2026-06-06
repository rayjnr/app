// Crowd Runner — Pirate Edition
// Faux-3D crowd-runner with guns, gates, bosses, biomes, and procedural SFX.

const ROAD_HALF = 1.0;
const FAR_Z = 60;
const SPAWN_Z = 55;
const PLAYER_Z = 0;
const BASE_SPEED = 22;
const MAX_SPEED = 42;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);

// ----- Biomes ---------------------------------------------------------------
const BIOMES = [
  {
    id: 'sunset',
    sky: ['#0b2440', '#3a3a5e', '#d57a3a'],
    sun: { x: 0.62, color: '#ffe39a', halo: ['rgba(255,225,150,1)','rgba(255,140,80,0.45)','rgba(255,80,40,0)'] },
    water: ['#1a3a5a', '#06121f'],
    rail: '#c43b2a',
    plank: ['#6b4423', '#8a5a1c'],
    accent: '#f6c860',
  },
  {
    id: 'night',
    sky: ['#06081e', '#0e1233', '#2a1d4a'],
    sun: { x: 0.7, color: '#e8ecff', halo: ['rgba(232,236,255,1)','rgba(150,170,255,0.4)','rgba(80,90,180,0)'] },
    water: ['#0a1638', '#03060e'],
    rail: '#7a3b8e',
    plank: ['#3a2e4a', '#241a36'],
    accent: '#8eb4ff',
    stars: true,
  },
  {
    id: 'storm',
    sky: ['#0d1418', '#1a1f24', '#3c3a36'],
    sun: { x: 0.5, color: '#cfd6dc', halo: ['rgba(207,214,220,0.8)','rgba(120,130,140,0.3)','rgba(40,50,60,0)'] },
    water: ['#1a2228', '#070c10'],
    rail: '#8a3a2c',
    plank: ['#3a2a1a', '#241810'],
    accent: '#e3e8ec',
    rain: true,
  },
  {
    id: 'dawn',
    sky: ['#1a2e58', '#9a6388', '#ffb988'],
    sun: { x: 0.32, color: '#fff0d4', halo: ['rgba(255,240,212,1)','rgba(255,180,140,0.4)','rgba(255,120,80,0)'] },
    water: ['#2a4870', '#0a1b30'],
    rail: '#e0556a',
    plank: ['#a8723a', '#6b4423'],
    accent: '#ffd2a8',
  },
];

// ----- Procedural SFX -------------------------------------------------------
class SFX {
  constructor() {
    this.muted = false;
    this.ctx = null;
  }
  _ensure() {
    if (this.ctx) return this.ctx;
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { this.ctx = null; }
    return this.ctx;
  }
  setMuted(m) { this.muted = m; }
  _tone({ freq = 440, type = 'sine', dur = 0.12, vol = 0.18, slide = 0, attack = 0.005, decay = 0.12 }) {
    if (this.muted) return;
    const ctx = this._ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slide) osc.frequency.linearRampToValueAtTime(freq + slide, ctx.currentTime + dur);
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(vol, ctx.currentTime + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + decay);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.05);
  }
  gatePos() {
    this._tone({ freq: 520, type: 'triangle', dur: 0.18, slide: 380, vol: 0.22, decay: 0.18 });
    setTimeout(() => this._tone({ freq: 800, type: 'triangle', dur: 0.12, slide: 220, vol: 0.18 }), 60);
  }
  gateNeg() {
    this._tone({ freq: 320, type: 'sawtooth', dur: 0.22, slide: -180, vol: 0.18, decay: 0.22 });
  }
  coin() {
    this._tone({ freq: 1100, type: 'square', dur: 0.06, vol: 0.1, decay: 0.06 });
    setTimeout(() => this._tone({ freq: 1500, type: 'square', dur: 0.08, vol: 0.1, decay: 0.08 }), 40);
  }
  shoot() {
    this._tone({ freq: 220, type: 'square', dur: 0.04, vol: 0.04, slide: -120, decay: 0.04 });
  }
  bossHit() {
    this._tone({ freq: 180, type: 'sawtooth', dur: 0.1, vol: 0.18, slide: -80, decay: 0.1 });
  }
  bossDie() {
    this._tone({ freq: 90, type: 'sawtooth', dur: 0.5, vol: 0.28, slide: -40, decay: 0.5 });
    setTimeout(() => this._tone({ freq: 220, type: 'triangle', dur: 0.4, vol: 0.2, slide: 220, decay: 0.4 }), 120);
  }
  death() {
    this._tone({ freq: 240, type: 'sawtooth', dur: 0.5, vol: 0.28, slide: -180, decay: 0.5 });
  }
  powerup() {
    this._tone({ freq: 660, type: 'triangle', dur: 0.1, vol: 0.18, slide: 400 });
    setTimeout(() => this._tone({ freq: 990, type: 'triangle', dur: 0.12, vol: 0.18, slide: 300 }), 80);
    setTimeout(() => this._tone({ freq: 1320, type: 'triangle', dur: 0.16, vol: 0.18, slide: 200 }), 160);
  }
  thunder() {
    this._tone({ freq: 60, type: 'sawtooth', dur: 0.6, vol: 0.18, slide: -30, decay: 0.6 });
  }
}

// ----- Engine ---------------------------------------------------------------
export class CrowdRunner {
  constructor(canvas, { onState } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onState = onState || (() => {});
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.sfx = new SFX();

    this._kd = this._onKey.bind(this, true);
    this._ku = this._onKey.bind(this, false);
    this._pointerDown = this._pointerDown.bind(this);
    this._pointerMove = this._pointerMove.bind(this);
    this._pointerUp = this._pointerUp.bind(this);
    this._resize = this._resize.bind(this);

    this.keys = new Set();
    this.dragging = false;
    this.firing = false;
    this.dragStartX = 0;
    this.dragStartPlayerX = 0;

    this.tFrame = 0;
    this.running = false;
    this.paused = false;
    this.dead = false;
    this._screenShakeT = 0;

    // Preload the captain character image (used to render the player on the bridge).
    // Chroma-key the solid black background to transparent at load.
    this.captainImg = new Image();
    this.captainImgReady = false;
    this.captainImg.crossOrigin = 'anonymous';
    this.captainImg.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = this.captainImg.naturalWidth;
        c.height = this.captainImg.naturalHeight;
        const cctx = c.getContext('2d');
        cctx.drawImage(this.captainImg, 0, 0);
        const data = cctx.getImageData(0, 0, c.width, c.height);
        const px = data.data;
        for (let i = 0; i < px.length; i += 4) {
          // any near-black pixel becomes transparent
          if (px[i] < 28 && px[i + 1] < 28 && px[i + 2] < 28) {
            px[i + 3] = 0;
          }
        }
        cctx.putImageData(data, 0, 0);
        this.captainSprite = c;
        this.captainImgReady = true;
      } catch (e) {
        // fall back to direct image if canvas access blocked
        this.captainSprite = this.captainImg;
        this.captainImgReady = true;
      }
    };
    this.captainImg.src = '/images/character.png';

    this.reset(true);
    this._resize();
  }

  // ---- Lifecycle ----
  mount() {
    window.addEventListener('keydown', this._kd);
    window.addEventListener('keyup', this._ku);
    window.addEventListener('resize', this._resize);
    const c = this.canvas;
    c.addEventListener('mousedown', this._pointerDown);
    window.addEventListener('mousemove', this._pointerMove);
    window.addEventListener('mouseup', this._pointerUp);
    c.addEventListener('touchstart', this._pointerDown, { passive: false });
    c.addEventListener('touchmove', this._pointerMove, { passive: false });
    c.addEventListener('touchend', this._pointerUp);
  }
  unmount() {
    window.removeEventListener('keydown', this._kd);
    window.removeEventListener('keyup', this._ku);
    window.removeEventListener('resize', this._resize);
    this.canvas.removeEventListener('mousedown', this._pointerDown);
    window.removeEventListener('mousemove', this._pointerMove);
    window.removeEventListener('mouseup', this._pointerUp);
    this.running = false;
    cancelAnimationFrame(this._raf);
  }
  start() {
    this.reset();
    this.running = true; this.paused = false; this.dead = false;
    this.lastTime = performance.now();
    this._loop(this.lastTime);
    this._emit();
  }
  togglePause() {
    if (!this.running || this.dead) return;
    if (this.tavern && this.tavern.open) return;   // can't toggle while shopping
    this.paused = !this.paused;
    if (!this.paused) {
      this.lastTime = performance.now();
      this._loop(this.lastTime);
    }
    this._emit();
  }
  toggleMute() {
    this.sfx.setMuted(!this.sfx.muted);
    this._emit();
  }
  reset(initial = false) {
    const W = this.canvas.width / this.dpr;
    const H = this.canvas.height / this.dpr;
    this.world = { W, H, horizonY: H * 0.32, groundY: H * 0.96 };
    this.player = { x: 0, z: PLAYER_Z, targetX: 0 };
    this.crewCount = 3;
    this.crew = [
      { ox: 0, oz: 0, jitterT: 0, fireCd: 0 },
      { ox: -0.15, oz: 0.18, jitterT: Math.random() * 6, fireCd: 0.1 },
      { ox: 0.15, oz: 0.18, jitterT: Math.random() * 6, fireCd: 0.2 },
    ];
    this.battleGraceT = 0;        // brief grace after a battle so waves can't compound
    this.bullets = [];
    this.gates = [];
    this.enemyGroups = [];
    this.boss = null;
    this.cannonBalls = [];      // boss cannon projectiles
    this.bossesDefeated = 0;
    this.nextBossAt = 500;
    this.pickups = [];
    this.floatingTexts = [];
    this.particles = [];
    this.rainDrops = [];

    this.shieldT = 0;
    this.magnetT = 0;
    this.firing = false;
    // Tavern (mid-run shop) state
    this.tavern = { open: false, offers: [] };
    // Permanent (per-run) upgrades from the Tavern
    this.upgrades = {
      coinMul: 1,
      cannonDmgMul: 1,
      fireRateMul: 1,
      shieldBonusS: 0,
      magnetBonusS: 0,
    };

    this.spawnZ = SPAWN_Z;
    this.distance = 0;
    this.coins = 0;
    this.kills = 0;
    this.score = 0;
    this.speed = BASE_SPEED;
    this.gateCd = 3;
    this.enemyCd = 2.2;     // first wave arrives sooner
    this.coinCd = 1.5;
    // Kill-streak coin multiplier
    this.streak = 0;
    this.streakT = 0;
    this.streakMul = 1;
    this.dead = false;
    this.tFrame = 0;
    this.biome = BIOMES[0];
    this._lastThunderT = 0;
    this._peakCrew = 1;
    // Reset tavern + per-run upgrades on a fresh run
    this.tavern = { open: false, offers: [] };
    this.upgrades = { coinMul: 1, cannonDmgMul: 1, fireRateMul: 1, shieldBonusS: 0, magnetBonusS: 0 };
    if (!initial) this._emit();
  }

  // ---- Input ----
  _onKey(down, e) {
    const k = e.key.toLowerCase();
    if (down) this.keys.add(k); else this.keys.delete(k);
    if (down && (k === 'p' || k === 'escape')) this.togglePause();
    if (down && k === 'm') this.toggleMute();
    // Fire on Space
    if (k === ' ' || k === 'spacebar') {
      e.preventDefault();
      this.firing = down;
    }
  }
  _evtX(e) {
    if (e.touches && e.touches[0]) return e.touches[0].clientX;
    if (e.changedTouches && e.changedTouches[0]) return e.changedTouches[0].clientX;
    return e.clientX;
  }
  _pointerDown(e) {
    if (this.dead || this.paused || !this.running) return;
    e.preventDefault();
    this.dragging = true;
    this.dragStartX = this._evtX(e);
    this.dragStartPlayerX = this.player.targetX;
    // Pressing also triggers fire (mobile-friendly)
    this.firing = true;
  }
  _pointerMove(e) {
    if (!this.dragging) return;
    e.preventDefault?.();
    const dx = this._evtX(e) - this.dragStartX;
    const w = this.canvas.getBoundingClientRect().width;
    const delta = (dx / (w * 0.32));
    this.player.targetX = clamp(this.dragStartPlayerX + delta, -ROAD_HALF, ROAD_HALF);
  }
  _pointerUp() { this.dragging = false; this.firing = false; }

  // Public method for an on-screen FIRE button (mouse/touch toggleable hold-to-fire)
  setFiring(on) { this.firing = !!on && !this.dead && !this.paused; }

  _resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = Math.floor(rect.width * this.dpr);
    this.canvas.height = Math.floor(rect.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.world) {
      this.world.W = rect.width;
      this.world.H = rect.height;
      this.world.horizonY = rect.height * 0.32;
      this.world.groundY = rect.height * 0.96;
    }
  }

  // ---- Projection ----
  _project(x, z) {
    const depth = 1 / (1 + Math.max(0, z) * 0.055);
    const W = this.world.W;
    const horizon = this.world.horizonY;
    const ground = this.world.groundY;
    const screenY = horizon + (ground - horizon) * depth;
    const roadW = W * 0.45 * depth + W * 0.05;
    const screenX = W / 2 + x * roadW;
    return { x: screenX, y: screenY, scale: depth, roadW };
  }

  // ---- Main loop ----
  _loop(t) {
    if (!this.running || this.paused) return;
    const dt = Math.min(0.05, (t - this.lastTime) / 1000);
    this.lastTime = t;
    this.tFrame++;
    if (!this.dead) this._update(dt);
    this._render();
    this._raf = requestAnimationFrame(this._loop.bind(this));
  }

  _update(dt) {
    // Biome rotation every 350m
    const biomeIdx = Math.floor(this.distance / 350) % BIOMES.length;
    this.biome = BIOMES[biomeIdx];

    // Movement — gentle linear ramp; max speed reached around 2400m so the
    // first kilometre stays comfortable and the late game still has bite.
    this.speed = Math.min(MAX_SPEED, BASE_SPEED + this.distance / 140);
    this.distance += this.speed * dt;

    // Power-up timers
    if (this.shieldT > 0) this.shieldT -= dt;
    if (this.magnetT > 0) this.magnetT -= dt;

    // Kill-streak decay
    if (this.streakT > 0) {
      this.streakT -= dt;
      if (this.streakT <= 0) {
        this.streak = 0;
        this.streakMul = 1;
      }
    }

    // Keyboard fallback
    let kbDir = 0;
    if (this.keys.has('arrowleft') || this.keys.has('a')) kbDir -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) kbDir += 1;
    if (kbDir !== 0) this.player.targetX = clamp(this.player.targetX + kbDir * dt * 1.6, -ROAD_HALF, ROAD_HALF);
    this.player.x += (this.player.targetX - this.player.x) * Math.min(1, dt * 14);

    // Move world toward camera (only if no active boss)
    const dz = this.boss && this.boss.locked ? 0 : this.speed * dt;
    for (const g of this.gates) g.z -= dz;
    for (const eg of this.enemyGroups) {
      eg.z -= dz;
      // Skeletons charge forward only — no lateral drift toward the player.
      // Whatever lane they spawned in, they stay in. If you steer away from a
      // cluster, those skeletons fall past your camera without costing crew.
      if (eg.chargeSpeed && !eg.resolved) {
        eg.z -= eg.chargeSpeed * dt;
        for (const sc of eg.scattered) {
          sc.bobT = (sc.bobT || 0) + dt * 8;     // foot animation jitter only
        }
      }
    }
    for (const p of this.pickups) p.z -= dz;
    if (this.boss) this.boss.z = Math.max(this.boss.targetZ, this.boss.z - dz);

    // Spawns (paused if boss locked)
    if (!(this.boss && this.boss.locked)) {
      this.gateCd -= dt;
      if (this.gateCd <= 0) {
        this._spawnGate();
        this.gateCd = rand(2.6, 4.0) - Math.min(1.4, this.distance / 500);
      }
      this.enemyCd -= dt;
      if (this.enemyCd <= 0) {
        this._spawnEnemyGroup();
        this.enemyCd = Math.max(1.4, rand(1.8, 3.2) - Math.min(1.6, this.distance / 350));
      }
      this.coinCd -= dt;
      if (this.coinCd <= 0) {
        this._spawnCoinCluster();
        this.coinCd = rand(1.2, 2.4);
      }
    }

    // Spawn boss every 500m
    if (!this.boss && this.distance >= this.nextBossAt) {
      this._spawnBoss();
    }

    // Lock boss into view when it gets close
    if (this.boss && !this.boss.locked && this.boss.z <= 14) {
      this.boss.locked = true;
      this.boss.targetZ = 12;
      this.sfx.thunder();
    }

    // Update boss behavior (cannon + tentacle sweep)
    if (this.boss && this.boss.locked && !this.boss.dying) this._updateBoss(dt);
    // Update cannonballs
    this._updateCannonBalls(dt);

    // Crew auto-fire
    this._updateCrewFire(dt);

    // Update bullets
    this._updateBullets(dt);

    // Gate interaction
    for (const g of this.gates) {
      if (!g.applied && g.z <= PLAYER_Z + 0.6 && g.z >= PLAYER_Z - 0.6) {
        // Double-negative gates leave a safe gap in the middle: if player is centered, no penalty
        if (g.gap && Math.abs(this.player.x) <= g.gapW) {
          const proj = this._project(this.player.x, 0.5);
          this._floatTextAt(proj.x, proj.y - 100, 'THREADED!', '#bdf67a', 1.2);
          this._addBurst(proj.x, proj.y - 60, '#bdf67a', 16);
          this.sfx.gatePos();
        } else {
          const side = this.player.x < 0 ? g.left : g.right;
          this._applyGate(side, g);
        }
        g.applied = true;
      }
    }
    this.gates = this.gates.filter(g => g.z > -3 && !g.dead);

    // Enemy collision (with brief grace between waves)
    if (this.battleGraceT > 0) this.battleGraceT -= dt;
    for (const eg of this.enemyGroups) {
      if (eg.z <= PLAYER_Z + 1.0 && !eg.resolved) {
        if (this.battleGraceT > 0) {
          // skip this wave — fly off behind player without combat
          eg.resolved = true;
          eg.dead = true;
        } else {
          this._battle(eg);
          eg.resolved = true;
          this.battleGraceT = 0.7;
        }
      }
    }
    this.enemyGroups = this.enemyGroups.filter(eg => eg.z > -3 && !eg.dead);

    // Boss touch wipe — only if boss has somehow passed the player (extreme edge case)
    if (this.boss && this.boss.locked && !this.boss.dying && this.boss.z <= PLAYER_Z) {
      if (this.shieldT <= 0) this._setCrewCount(0);
    }

    // Pickups (with magnet)
    for (const p of this.pickups) {
      if (p.taken) continue;
      if (this.magnetT > 0 && p.z < 8 && p.z > -1) {
        // pull toward player
        p.x += (this.player.x - p.x) * Math.min(1, dt * 6);
      }
      if (p.z <= PLAYER_Z + 0.5 && p.z >= PLAYER_Z - 0.5) {
        const dx = Math.abs(p.x - this.player.x);
        const radius = this.magnetT > 0 ? 0.9 : 0.18;
        if (dx < radius) {
          p.taken = true;
          this._collectCoin(p);
        }
      }
    }
    this.pickups = this.pickups.filter(p => p.z > -3 && !p.taken);

    // Crew jitter
    for (const c of this.crew) c.jitterT += dt * 6;

    // Floating texts
    for (const f of this.floatingTexts) {
      f.life -= dt;
      f.vy -= 60 * dt;
      f.screenY += f.vy * dt;
    }
    this.floatingTexts = this.floatingTexts.filter(f => f.life > 0);

    // Particles
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 600 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter(p => p.life > 0);

    // Rain
    if (this.biome.rain) this._updateRain(dt);
    else this.rainDrops.length = 0;

    // Thunder occasionally during storm
    if (this.biome.rain) {
      this._lastThunderT -= dt;
      if (this._lastThunderT <= 0) {
        this._lastThunderT = rand(6, 14);
        if (Math.random() < 0.6) { this.sfx.thunder(); this._screenShake(0.2); }
      }
    }

    // Score
    this.score = Math.floor(this.distance * 2) + this.kills * 10 + this.coins * 5 + this.crewCount * 15 + this.bossesDefeated * 500;

    if (this._screenShakeT > 0) this._screenShakeT -= dt;

    if (this.tFrame % 4 === 0) this._emit();
  }

  // ---- Crew ----
  _setCrewCount(n) {
    n = Math.max(0, Math.min(50, Math.floor(n)));    // hard cap at 50 crew
    while (this.crew.length < n) {
      const r = Math.sqrt(Math.random()) * 0.45;
      const a = Math.random() * Math.PI * 2;
      this.crew.push({
        ox: Math.cos(a) * r,
        oz: Math.abs(Math.sin(a)) * r + 0.05,
        jitterT: Math.random() * Math.PI * 2,
        fireCd: Math.random() * 0.4,
      });
    }
    while (this.crew.length > n) this.crew.pop();
    this.crewCount = n;
    this._peakCrew = Math.max(this._peakCrew || 0, n);
    if (n <= 0 && !this.dead) this._die();
  }

  _updateCrewFire(dt) {
    // Manual fire only — fires while `this.firing` is true (pointer held or Space key)
    if (!this.firing) return;
    const playerX = this.player.x;
    let shotsThisTick = 0;
    for (const c of this.crew) {
      c.fireCd -= dt;
      if (c.fireCd <= 0 && shotsThisTick < 4) {
        c.fireCd = rand(0.32, 0.55) * this.upgrades.fireRateMul;
        const cx = playerX + c.ox;
        const cz = c.oz;
        this.bullets.push({ x: cx, z: cz, vz: 32, life: 2.5 });
        shotsThisTick++;
      }
    }
    if (shotsThisTick > 0) this.sfx.shoot();
  }

  _updateBullets(dt) {
    for (const b of this.bullets) {
      b.z += b.vz * dt;
      b.life -= dt;
    }
    // bullet vs boss
    if (this.boss && !this.boss.dying) {
      for (const b of this.bullets) {
        if (b.dead) continue;
        if (b.z >= this.boss.z - 1 && b.z <= this.boss.z + 3 && Math.abs(b.x - this.boss.x) < 0.5) {
          this.boss.hp -= 1;
          this.boss.flash = 0.1;
          b.dead = true;
          const proj = this._project(this.boss.x, this.boss.z);
          this._addBurst(proj.x, proj.y - 70 * proj.scale, '#7be0ff', 4);
          this.sfx.bossHit();
          if (this.boss.hp <= 0) this._killBoss();
        }
      }
    }
    // bullet vs enemy groups
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const eg of this.enemyGroups) {
        if (eg.dead) continue;
        if (b.z >= eg.z - 0.8 && b.z <= eg.z + 0.8 && Math.abs(b.x) < 0.85 && eg.count > 0) {
          // hit closest scattered enemy
          let hit = false;
          for (let i = 0; i < Math.min(eg.count, eg.scattered.length); i++) {
            const sc = eg.scattered[i];
            if (Math.abs(b.x - sc.ox) < 0.18) {
              // remove this enemy
              eg.scattered.splice(i, 1);
              eg.count -= 1;
              this.kills += 1;
              this._registerKill();
              hit = true;
              b.dead = true;
              const proj = this._project(sc.ox, eg.z + sc.oz);
              this._addBurst(proj.x, proj.y - 30 * proj.scale, '#f4e8c1', 8);
              if (eg.count <= 0) eg.dead = true;
              break;
            }
          }
          if (hit) break;
        }
      }
    }
    this.bullets = this.bullets.filter(b => !b.dead && b.life > 0 && b.z < FAR_Z + 5);
  }

  // ---- Spawners ----
  _spawnGate() {
    const positive = (val) => ({ val, kind: 'add' });
    const negative = (val) => ({ val: -val, kind: 'sub' });
    const baseAdd = 4 + (Math.random() * 6 | 0);
    const baseSub = 4 + (Math.random() * 6 | 0);
    const lPos = Math.random() < 0.5;
    let left = lPos ? positive(baseAdd) : negative(baseSub);
    let right = lPos ? negative(baseSub) : positive(baseAdd);
    const r = Math.random();
    // Rebalanced odds: harder & meaner, with rare multiplier rewards
    if (r > 0.96) {
      // very rare multiplier pair
      const variants = [
        { kind: 'mult', val: 3, label: '×3' },
        { kind: 'mult', val: 2, label: '×2' },
        { kind: 'half', val: 0.5, label: '×½' },
      ];
      left = variants[Math.random() * variants.length | 0];
      right = variants[Math.random() * variants.length | 0];
      if (left.val === 3 && right.val === 3) right = { kind: 'half', val: 0.5, label: '×½' };
    } else if (r > 0.92) {
      // power-up gate
      const choices = ['shield', 'magnet', 'mult'];
      const pType = choices[Math.random() * choices.length | 0];
      // Pick the power-up side without nested ternaries
      let pSide;
      if (pType === 'mult') {
        pSide = Math.random() < 0.3
          ? { kind: 'mult', val: 3, label: '×3' }
          : { kind: 'mult', val: 2, label: '×2' };
      } else {
        pSide = { kind: pType, val: 5 };
      }
      if (Math.random() < 0.5) left = pSide; else right = pSide;
    } else if (r > 0.55) {
      // Twice as common: double-negative pair — leaves a thin SAFE GAP between them
      const l = 3 + (Math.random() * 5 | 0);
      const rv = 3 + (Math.random() * 5 | 0);
      left = negative(l); right = negative(rv);
      // Mark a center gap so player can thread through
      this.gates.push({
        z: this.spawnZ, left, right, applied: false,
        gap: true,
        gapW: 0.32,                // wider, more forgiving safe lane
      });
      return;
    } else if (r > 0.45) {
      // double-positive (rare now)
      left = positive(2 + (Math.random()*3|0)); right = positive(2 + (Math.random()*3|0));
    }
    this.gates.push({ z: this.spawnZ, left, right, applied: false });
  }

  _spawnEnemyGroup() {
    // Swarm size now caps at ~waves, never walls. Even the post-Mk III bone
    // tide stays as a thick cluster instead of a solid line across the bridge.
    const tier = this.bossesDefeated;
    let swarmMul;
    if (tier === 0) swarmMul = 1.2;          // pre-Mk I  → just a taste
    else if (tier === 1) swarmMul = 2.2;     // pre-Mk II → small band
    else if (tier === 2) swarmMul = 3.5;     // pre-Mk III → solid pack
    else swarmMul = 4.5 + (tier - 2) * 0.6;  // post-Mk III → climbs gently

    const base = 3 + Math.floor(this.distance / 90) + (Math.random() * 3 | 0);
    // Hard ceiling so we never produce a wall.
    const n = Math.min(70, Math.round(base * swarmMul));
    const scattered = [];
    // Tighter lateral spread so the group reads as a charging band, not a row.
    for (let i = 0; i < n; i++) {
      scattered.push({ ox: rand(-0.55, 0.55), oz: rand(-0.6, 1.0) });
    }
    this.enemyGroups.push({
      z: this.spawnZ + 5,
      count: n,
      scattered,
      resolved: false,
      chargeSpeed: Math.min(11, rand(5, 8) + this.distance / 280),
    });
  }

  _spawnCoinCluster() {
    const lane = (Math.random() * 3 | 0) - 1;
    const x = lane * 0.6 + rand(-0.05, 0.05);
    for (let i = 0; i < 5; i++) {
      this.pickups.push({ x, z: this.spawnZ + i * 1.4, kind: 'coin', taken: false });
    }
  }

  _spawnBoss() {
    const tier = this.bossesDefeated;
    // Dramatically beefier bosses so the fight actually feels like a duel.
    // Tier 0 (Mk I @ 500m):   80 HP
    // Tier 1 (Mk II @ 1000m): 150 HP
    // Tier 2 (Mk III @ 1500m): 230 HP
    // Tier 3+ keep scaling
    const hp = 80 + tier * 70;
    this.boss = {
      x: 0, z: this.spawnZ + 10, targetZ: 12,
      hp, maxHp: hp, locked: false, dying: false, dyingT: 0,
      flash: 0, tier,
      // attack timers
      cannonCd: 2.6,
      cannonBalls: [],
      // tentacle sweep available from tier 1 (Mk II)
      hasTentacle: tier >= 1,
      tentacleCd: 5.0,
      tentaclePhase: 'idle',
      tentaclePhaseT: 0,
      tentacleX: 0,
      tentacleSweepFrom: 0,
      tentacleSweepTo: 0,
      // sea-witch summoning (Mk III tier 2+)
      isWitch: tier >= 2,
      summonCd: 4.5,
      // x-axis drift for boss
      driftT: 0,
    };
    this.cannonBalls = [];
    // clear other enemies/pickups ahead so the fight stays clean
    this.enemyGroups = this.enemyGroups.filter(eg => eg.z < this.boss.z - 4);
  }

  _killBoss() {
    if (!this.boss || this.boss.dying) return;
    this.boss.dying = true;
    this.boss.dyingT = 0.8;
    this.bossesDefeated += 1;
    this.nextBossAt += 500;
    this.score += 500;
    this.sfx.bossDie();
    this._screenShake(0.8);
    const proj = this._project(this.boss.x, this.boss.z);
    this._addBurst(proj.x, proj.y - 100 * proj.scale, '#f6c860', 60);
    this._addBurst(proj.x, proj.y - 100 * proj.scale, '#ff7a2a', 40);
    this._floatTextAt(proj.x, proj.y - 160 * proj.scale, '+500', '#f6c860', 1.8);
    // Coin shower as the reward (no crew bonus)
    for (let i = 0; i < 10; i++) {
      this.pickups.push({
        x: rand(-0.5, 0.5), z: this.boss.z - 1 + Math.random() * 2,
        kind: 'coin', taken: false,
      });
    }
    setTimeout(() => {
      if (this.boss && this.boss.dying) this.boss = null;
    }, 800);
  }

  // ---- Tavern (mid-run shop) ----
  _openTavern() {
    if (this.dead || !this.running) return;
    // pick 3 unique random offers from the pool
    const pool = this._tavernCatalog().filter(o => o.available(this));
    const offers = [];
    while (offers.length < 3 && pool.length > 0) {
      const idx = Math.floor(Math.random() * pool.length);
      offers.push(pool.splice(idx, 1)[0]);
    }
    this.tavern = { open: true, offers };
    this.paused = true;
    this._emit();
  }

  closeTavern() {
    this.tavern = { open: false, offers: [] };
    if (this.running && !this.dead) {
      this.paused = false;
      this.lastTime = performance.now();
      this._loop(this.lastTime);
    }
    this._emit();
  }

  buyUpgrade(id) {
    const offer = (this.tavern.offers || []).find(o => o.id === id);
    if (!offer) return false;
    if (this.coins < offer.cost) return false;
    this.coins -= offer.cost;
    offer.apply(this);
    this.sfx.powerup();
    this._emit();
    return true;
  }

  _tavernCatalog() {
    return [
      {
        id: 'reinforcement',
        name: 'Press Gang',
        desc: 'Hire +10 crewmates on the spot.',
        cost: 8,
        available: () => true,
        apply: (g) => g._setCrewCount(g.crewCount + 10),
      },
      {
        id: 'reinforcement_big',
        name: 'Royal Levy',
        desc: 'Recruit +25 hardened sailors.',
        cost: 22,
        available: () => true,
        apply: (g) => g._setCrewCount(g.crewCount + 25),
      },
      {
        id: 'iron_hull',
        name: 'Iron Hull',
        desc: 'Boss cannonballs deal half damage for the run.',
        cost: 18,
        available: (g) => g.upgrades.cannonDmgMul > 0.5,
        apply: (g) => { g.upgrades.cannonDmgMul *= 0.5; },
      },
      {
        id: 'steady_hand',
        name: 'Steady Hand',
        desc: 'Crew muskets fire 30% faster (permanent).',
        cost: 15,
        available: (g) => g.upgrades.fireRateMul > 0.5,
        apply: (g) => { g.upgrades.fireRateMul *= 0.7; },
      },
      {
        id: 'lucky_charm',
        name: "Davy's Luck",
        desc: 'Coin pickups grant double doubloons.',
        cost: 12,
        available: (g) => g.upgrades.coinMul < 4,
        apply: (g) => { g.upgrades.coinMul *= 2; },
      },
      {
        id: 'longer_shield',
        name: 'Salted Aegis',
        desc: 'Shield gates last +3 seconds.',
        cost: 14,
        available: () => true,
        apply: (g) => { g.upgrades.shieldBonusS += 3; },
      },
      {
        id: 'longer_magnet',
        name: 'Loadstone Locket',
        desc: 'Magnet gates last +3 seconds.',
        cost: 10,
        available: () => true,
        apply: (g) => { g.upgrades.magnetBonusS += 3; },
      },
      {
        id: 'patch_kit',
        name: 'Surgeon\u2019s Kit',
        desc: 'Heal back to your previous peak crew count.',
        cost: 16,
        available: (g) => g._peakCrew > g.crewCount + 4,
        apply: (g) => g._setCrewCount(Math.max(g.crewCount, g._peakCrew || g.crewCount)),
      },
    ];
  }

  _updateBoss(dt) {
    const b = this.boss;
    // gentle horizontal sway
    b.driftT += dt;
    b.x = Math.sin(b.driftT * 0.8) * 0.35;
    // Cannon attack — fires aimed cannonball at player
    b.cannonCd -= dt;
    if (b.cannonCd <= 0) {
      b.cannonCd = rand(2.2, 3.4) - Math.min(1.0, b.tier * 0.3);
      this._bossFireCannon();
    }
    // Tentacle sweep (Mk II+ only)
    if (b.hasTentacle) {
      b.tentacleCd -= dt;
      if (b.tentaclePhase === 'idle' && b.tentacleCd <= 0) {
        // begin telegraph
        b.tentaclePhase = 'telegraph';
        b.tentaclePhaseT = 1.4;  // 1.4s warning
        // sweep direction toggle
        const dir = Math.random() < 0.5 ? 1 : -1;
        b.tentacleSweepFrom = -1.0 * dir;
        b.tentacleSweepTo = 1.0 * dir;
        b.tentacleX = b.tentacleSweepFrom;
      } else if (b.tentaclePhase === 'telegraph') {
        b.tentaclePhaseT -= dt;
        if (b.tentaclePhaseT <= 0) {
          b.tentaclePhase = 'sweep';
          b.tentaclePhaseT = 0.9;  // sweep duration
          this._screenShake(0.3);
        }
      } else if (b.tentaclePhase === 'sweep') {
        const t = 1 - Math.max(0, b.tentaclePhaseT / 0.9);
        b.tentacleX = b.tentacleSweepFrom + (b.tentacleSweepTo - b.tentacleSweepFrom) * t;
        // hit detection
        if (Math.abs(this.player.x - b.tentacleX) < 0.18 && !b._sweptThisPhase) {
          if (this.shieldT > 0) {
            const proj = this._project(this.player.x, 0.5);
            this._floatTextAt(proj.x, proj.y - 100, 'BLOCKED', '#7be0ff', 1.2);
          } else {
            const dmg = 4 + b.tier * 2;
            const before = this.crewCount;
            this._setCrewCount(Math.max(0, before - dmg));
            const proj = this._project(this.player.x, 0.5);
            this._floatTextAt(proj.x, proj.y - 100, `-${dmg}`, '#ff5e6c', 1.4);
            this._addBurst(proj.x, proj.y - 60, '#7a3b8e', 30);
            this._screenShake(0.5);
            this.sfx.gateNeg();
          }
          b._sweptThisPhase = true;
        }
        b.tentaclePhaseT -= dt;
        if (b.tentaclePhaseT <= 0) {
          b.tentaclePhase = 'idle';
          b.tentacleCd = rand(4.5, 6.5);
          b._sweptThisPhase = false;
        }
      }
    }
    // Sea-witch summoning (Mk III+)
    if (b.isWitch) {
      b.summonCd -= dt;
      if (b.summonCd <= 0) {
        b.summonCd = rand(4.5, 6.5);
        this._summonSkeletonWave();
      }
    }
  }

  _summonSkeletonWave() {
    // Spawn a wave of skeletons just in front of the boss, charging at player
    if (!this.boss) return;
    const n = 4 + (Math.random() * 4 | 0);
    const scattered = [];
    for (let i = 0; i < n; i++) {
      scattered.push({ ox: rand(-0.7, 0.7), oz: rand(-0.3, 0.5) });
    }
    this.enemyGroups.push({
      z: Math.max(this.boss.z - 4, 6),
      count: n,
      scattered,
      resolved: false,
      chargeSpeed: rand(10, 14),
    });
    // Visual: green summoning burst around boss
    const proj = this._project(this.boss.x, this.boss.z);
    this._addBurst(proj.x, proj.y - 120, '#7be07b', 30);
    this._floatTextAt(proj.x, proj.y - 220 * proj.scale, 'SKELETON WAVE!', '#7be07b', 1.4);
    this._screenShake(0.25);
    this.sfx.powerup();
  }

  _bossFireCannon() {
    const b = this.boss;
    if (!b) return;
    const aimX = clamp(this.player.x + this.player.targetX * 0.2, -ROAD_HALF, ROAD_HALF);
    this.cannonBalls.push({
      x: b.x, z: b.z - 1,
      vx: (aimX - b.x) * 0.6,
      vz: -18,
      life: 3.5,
      dmg: Math.max(1, Math.round(6 * this.upgrades.cannonDmgMul)),
    });
    this.sfx.bossHit();
    this._screenShake(0.18);
    const proj = this._project(b.x, b.z);
    this._addBurst(proj.x, proj.y - 110, '#ff8a30', 16);
  }

  _updateCannonBalls(dt) {
    for (const c of this.cannonBalls) {
      c.x += c.vx * dt;
      c.z += c.vz * dt;
      c.life -= dt;
      if (c.dead) continue;
      // collision with player
      if (c.z <= PLAYER_Z + 0.5 && c.z >= PLAYER_Z - 0.8) {
        if (Math.abs(c.x - this.player.x) < 0.22) {
          if (this.shieldT > 0) {
            const proj = this._project(this.player.x, 0.5);
            this._floatTextAt(proj.x, proj.y - 100, 'BLOCKED', '#7be0ff', 1.2);
          } else {
            const before = this.crewCount;
            this._setCrewCount(Math.max(0, before - c.dmg));
            const proj = this._project(this.player.x, 0.5);
            this._floatTextAt(proj.x, proj.y - 100, `-${c.dmg}`, '#ff5e6c', 1.4);
            this._addBurst(proj.x, proj.y - 60, '#ff7a2a', 40);
            this._screenShake(0.55);
            this.sfx.gateNeg();
          }
          c.dead = true;
        }
      }
    }
    this.cannonBalls = this.cannonBalls.filter(c => !c.dead && c.life > 0 && c.z > -3);
  }

  // ---- Events ----
  _applyGate(side, gate) {
    if (side.kind === 'add' || side.kind === 'sub') {
      const before = this.crewCount;
      // SAFETY: 'add' gates can never reduce crew, even with weird values.
      const delta = side.kind === 'add' ? Math.max(0, side.val) : Math.min(0, side.val);
      const after = Math.max(0, before + delta);
      this._setCrewCount(after);
      const proj = this._project(this.player.x, 0.5);
      const color = delta > 0 ? '#5ec8ff' : '#ff5e6c';
      this._floatTextAt(proj.x, proj.y - 80, `${delta > 0 ? '+' : ''}${delta}`, color, 1.4);
      this._addBurst(proj.x, proj.y - 30, color, 22);
      this._screenShake(0.18);
      if (delta > 0) { this._addBurst(proj.x, proj.y - 60, '#f6c860', 18); this.sfx.gatePos(); }
      else if (delta < 0) {
        if (this.shieldT > 0) {
          // shielded — refund the loss
          this._setCrewCount(before);
          this._floatTextAt(proj.x, proj.y - 100, 'BLOCKED', '#7be0ff', 1.2);
        } else {
          this.sfx.gateNeg();
        }
      }
      if (this.crewCount === 0) this._die();
    } else {
      // power-up
      const proj = this._project(this.player.x, 0.5);
      if (side.kind === 'shield') {
        this.shieldT = 6 + this.upgrades.shieldBonusS;
        this._floatTextAt(proj.x, proj.y - 80, 'SHIELD', '#7be0ff', 1.5);
        this._addBurst(proj.x, proj.y - 30, '#7be0ff', 30);
      } else if (side.kind === 'magnet') {
        this.magnetT = 6 + this.upgrades.magnetBonusS;
        this._floatTextAt(proj.x, proj.y - 80, 'MAGNET', '#f6c860', 1.5);
        this._addBurst(proj.x, proj.y - 30, '#f6c860', 30);
      } else if (side.kind === 'mult') {
        const before = this.crewCount;
        const mul = side.val || 2;
        // Multipliers never reduce crew below 1
        this._setCrewCount(Math.max(1, Math.floor(before * mul)));
        this._floatTextAt(proj.x, proj.y - 80, `×${mul} CREW`, '#bdf67a', 1.6);
        this._addBurst(proj.x, proj.y - 30, '#bdf67a', 40);
      } else if (side.kind === 'half') {
        const before = this.crewCount;
        if (this.shieldT > 0) {
          this._floatTextAt(proj.x, proj.y - 80, 'BLOCKED', '#7be0ff', 1.4);
        } else {
          // Halving leaves at least 1 — can't kill the captain outright
          this._setCrewCount(Math.max(1, Math.floor(before * 0.5)));
          this._floatTextAt(proj.x, proj.y - 80, '×½ CREW', '#ff5e6c', 1.6);
          this._addBurst(proj.x, proj.y - 30, '#ff5e6c', 36);
          this.sfx.gateNeg();
        }
      }
      this.sfx.powerup();
      this._screenShake(0.22);
    }
  }

  _battle(eg) {
    if (this.shieldT > 0) {
      // shield wipes the enemy group
      this.kills += eg.count;
      eg.count = 0; eg.dead = true;
      const proj = this._project(this.player.x, 0.5);
      this._floatTextAt(proj.x, proj.y - 100, 'BLOCKED', '#7be0ff', 1.2);
      this._addBurst(proj.x, proj.y - 50, '#7be0ff', 28);
      this.sfx.bossHit();
      return;
    }
    // Only the skeletons actually in the player's lateral lane hit. Off-lane
    // stragglers fall past harmlessly (they don't even count as kills now —
    // the player chose not to ram them).
    const lane = 0.28;
    const inLaneCount = eg.scattered
      .slice(0, eg.count)
      .filter((s) => Math.abs(s.ox - this.player.x) < lane)
      .length;
    const crewN = this.crewCount;
    const lost = Math.min(crewN, inLaneCount);
    const newCrew = crewN - lost;
    this.kills += inLaneCount;
    this._setCrewCount(newCrew);
    eg.count = 0; eg.dead = true;
    if (lost > 0) {
      const proj = this._project(this.player.x, 0.5);
      this._floatTextAt(proj.x, proj.y - 100, `-${lost}`, '#ff5e6c', 1.2);
      this._addBurst(proj.x, proj.y - 60, '#ff7a2a', 40);
      this._screenShake(0.4);
      this.sfx.gateNeg();
    }
    if (newCrew <= 0) this._die();
  }

  _registerKill() {
    this.streak += 1;
    this.streakT = 1.2;
    // tiers: 5 → ×2, 15 → ×3, 35 → ×5
    const before = this.streakMul;
    if (this.streak >= 35) this.streakMul = 5;
    else if (this.streak >= 15) this.streakMul = 3;
    else if (this.streak >= 5) this.streakMul = 2;
    else this.streakMul = 1;
    if (this.streakMul > before) {
      const proj = this._project(this.player.x, 0.5);
      this._floatTextAt(proj.x, proj.y - 140, `×${this.streakMul} COINS`, '#ff7a2a', 1.4);
      this.sfx.powerup();
    }
  }

  _collectCoin(p) {
    const gained = (this.upgrades?.coinMul || 1) * this.streakMul;
    this.coins += gained;
    const proj = this._project(p.x, p.z);
    this._addBurst(proj.x, proj.y, '#f6c860', 8);
    if (this.streakMul > 1) {
      this._floatTextAt(proj.x, proj.y - 18, `+${gained}`, '#f6c860', 0.8);
    }
    this.sfx.coin();
  }

  _die() {
    if (this.dead) return;
    this.dead = true;
    this.running = false;
    this._screenShake(0.6);
    this.sfx.death();
    this._emit();
  }

  // ---- Helpers ----
  _floatTextAt(x, y, txt, color, life = 1.0) {
    this.floatingTexts.push({ screenX: x, screenY: y, txt, color, life, vy: -110 });
  }
  _addBurst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = rand(80, 240);
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80,
        life: rand(0.4, 0.9), color, size: rand(2, 5),
      });
    }
  }
  _screenShake(s) { this._screenShakeT = Math.max(this._screenShakeT, s); }

  _updateRain(dt) {
    if (this.rainDrops.length < 80) {
      for (let i = this.rainDrops.length; i < 80; i++) {
        this.rainDrops.push({
          x: Math.random() * this.world.W,
          y: Math.random() * this.world.H,
          vy: rand(800, 1200),
          len: rand(10, 18),
        });
      }
    }
    for (const r of this.rainDrops) {
      r.y += r.vy * dt;
      r.x -= 80 * dt;
      if (r.y > this.world.H) { r.y = -20; r.x = Math.random() * this.world.W; }
    }
  }

  _emit() {
    this.onState({
      crew: this.crewCount,
      score: this.score,
      distance: Math.floor(this.distance),
      coins: this.coins,
      kills: this.kills,
      speed: Math.round(this.speed * 10) / 10,
      shieldT: Math.max(0, +this.shieldT.toFixed(1)),
      magnetT: Math.max(0, +this.magnetT.toFixed(1)),
      streak: this.streak,
      streakMul: this.streakMul,
      streakT: +Math.max(0, this.streakT).toFixed(1),
      boss: this.boss ? { hp: this.boss.hp, max: this.boss.maxHp, tier: this.boss.tier } : null,
      bossesDefeated: this.bossesDefeated,
      biome: this.biome.id,
      muted: this.sfx.muted,
      firing: this.firing,
      tavern: { ...this.tavern },
      upgrades: { ...this.upgrades },
      dead: this.dead,
      paused: this.paused,
      running: this.running,
    });
  }

  // ---- Rendering ----
  _render() {
    const ctx = this.ctx;
    const W = this.world.W, H = this.world.H;
    const horizon = this.world.horizonY;
    const b = this.biome;

    let sx = 0, sy = 0;
    if (this._screenShakeT > 0) {
      const m = Math.min(12, this._screenShakeT * 30);
      sx = rand(-m, m); sy = rand(-m, m);
    }
    ctx.save();
    ctx.translate(sx, sy);

    // Sky
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, b.sky[0]);
    sky.addColorStop(0.6, b.sky[1]);
    sky.addColorStop(1, b.sky[2]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizon);

    // Stars (night)
    if (b.stars) {
      ctx.fillStyle = '#e8ecff';
      for (let i = 0; i < 60; i++) {
        const sx2 = ((i * 91 + this.tFrame * 0.05) % W);
        const sy2 = ((i * 37) % (horizon * 0.85)) + 4;
        const tw = 0.5 + 0.5 * Math.sin(this.tFrame * 0.05 + i);
        ctx.globalAlpha = tw;
        ctx.fillRect(sx2, sy2, 1.5, 1.5);
      }
      ctx.globalAlpha = 1;
    }

    // Sun/Moon
    const sunX = W * b.sun.x, sunY = horizon - 18;
    const sg = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 140);
    sg.addColorStop(0, b.sun.halo[0]);
    sg.addColorStop(0.5, b.sun.halo[1]);
    sg.addColorStop(1, b.sun.halo[2]);
    ctx.fillStyle = sg;
    ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
    ctx.fillStyle = b.sun.color;
    ctx.beginPath(); ctx.arc(sunX, sunY, 38, 0, Math.PI * 2); ctx.fill();

    // Water
    const water = ctx.createLinearGradient(0, horizon, 0, H);
    water.addColorStop(0, b.water[0]);
    water.addColorStop(1, b.water[1]);
    ctx.fillStyle = water;
    ctx.fillRect(0, horizon, W, H - horizon);
    let wakeColor;
    if (b.id === 'night') wakeColor = 'rgba(142,180,255,0.25)';
    else if (b.id === 'storm') wakeColor = 'rgba(207,214,220,0.2)';
    else wakeColor = 'rgba(246,200,96,0.25)';
    ctx.strokeStyle = wakeColor;
    ctx.lineWidth = 1;
    for (let i = 0; i < 14; i++) {
      const y = horizon + 8 + i * 14;
      ctx.beginPath();
      const off = (this.distance * (0.4 + i * 0.05)) % 60;
      for (let x = -off; x < W; x += 60) {
        ctx.moveTo(x, y);
        ctx.lineTo(x + 22, y);
      }
      ctx.stroke();
    }

    // Bridge
    this._drawBridge(ctx);

    // Build draw list (depth sort)
    const drawables = [];
    for (const p of this.pickups) drawables.push({ z: p.z, fn: () => this._drawCoin(ctx, p) });
    for (const g of this.gates) drawables.push({ z: g.z, fn: () => this._drawGate(ctx, g) });
    for (const eg of this.enemyGroups) drawables.push({ z: eg.z, fn: () => this._drawEnemyGroup(ctx, eg) });
    if (this.boss) drawables.push({ z: this.boss.z, fn: () => this._drawBoss(ctx, this.boss) });
    drawables.push({ z: PLAYER_Z, fn: () => this._drawCrew(ctx) });
    // bullets drawn after crew but with their depth
    for (const bu of this.bullets) drawables.push({ z: bu.z, fn: () => this._drawBullet(ctx, bu) });
    // boss cannonballs
    for (const cb of this.cannonBalls) drawables.push({ z: cb.z, fn: () => this._drawCannonBall(ctx, cb) });
    drawables.sort((a, b2) => b2.z - a.z);
    for (const d of drawables) d.fn();

    // Particles (foreground)
    for (const p of this.particles) {
      ctx.globalAlpha = clamp(p.life * 2, 0, 1);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Rain overlay
    if (b.rain) {
      ctx.strokeStyle = 'rgba(180,200,220,0.45)';
      ctx.lineWidth = 1.2;
      for (const r of this.rainDrops) {
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - 6, r.y + r.len);
        ctx.stroke();
      }
    }

    // Shield aura around player
    if (this.shieldT > 0) {
      const proj = this._project(this.player.x, 0.2);
      const r = 60 + Math.sin(this.tFrame * 0.3) * 6;
      const g = ctx.createRadialGradient(proj.x, proj.y - 30, 4, proj.x, proj.y - 30, r);
      g.addColorStop(0, 'rgba(123,224,255,0)');
      g.addColorStop(0.7, 'rgba(123,224,255,0.18)');
      g.addColorStop(1, 'rgba(123,224,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(proj.x, proj.y - 30, r, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = 'rgba(123,224,255,0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Floating texts
    for (const f of this.floatingTexts) {
      ctx.globalAlpha = clamp(f.life, 0, 1);
      ctx.font = '900 56px "Cinzel", serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#0c1a2a';
      ctx.strokeText(f.txt, f.screenX, f.screenY);
      ctx.fillStyle = f.color;
      ctx.fillText(f.txt, f.screenX, f.screenY);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';

    // Vignette
    const vg = ctx.createRadialGradient(W/2, H/2, Math.min(W,H)*0.3, W/2, H/2, Math.max(W,H)*0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    ctx.restore();
  }

  _drawBridge(ctx) {
    const b = this.biome;
    const horizon = this.world.horizonY;
    const ground = this.world.groundY;
    const farL = this._project(-ROAD_HALF, FAR_Z);
    const farR = this._project(ROAD_HALF, FAR_Z);
    const nearL = this._project(-ROAD_HALF, 0);
    const nearR = this._project(ROAD_HALF, 0);

    const roadGrad = ctx.createLinearGradient(0, horizon, 0, ground);
    roadGrad.addColorStop(0, b.plank[0]);
    roadGrad.addColorStop(1, b.plank[1]);
    ctx.fillStyle = roadGrad;
    ctx.beginPath();
    ctx.moveTo(farL.x, farL.y);
    ctx.lineTo(farR.x, farR.y);
    ctx.lineTo(nearR.x, nearR.y);
    ctx.lineTo(nearL.x, nearL.y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(20,10,5,0.55)';
    ctx.lineWidth = 1.5;
    const plankSpacing = 2.0;
    const phase = this.distance % plankSpacing;
    for (let z = FAR_Z; z >= 0; z -= plankSpacing) {
      const zz = z - phase;
      if (zz < 0) continue;
      const a = this._project(-ROAD_HALF, zz);
      const c = this._project(ROAD_HALF, zz);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke();
    }

    this._drawRail(ctx, -ROAD_HALF, b.rail);
    this._drawRail(ctx, ROAD_HALF, b.rail);

    const postSpacing = 8;
    const postPhase = this.distance % postSpacing;
    for (let z = FAR_Z; z >= 0; z -= postSpacing) {
      const zz = z - postPhase;
      if (zz < 0.5) continue;
      this._drawPost(ctx, -ROAD_HALF, zz, b.rail);
      this._drawPost(ctx, ROAD_HALF, zz, b.rail);
    }

    ctx.strokeStyle = b.id === 'night' ? 'rgba(142,180,255,0.6)' : 'rgba(246,200,96,0.6)';
    ctx.lineWidth = 2;
    const dashSp = 1.4;
    const dashPhase = this.distance % (dashSp * 2);
    for (let z = FAR_Z; z >= 0; z -= dashSp * 2) {
      const zz = z - dashPhase;
      if (zz < 0) continue;
      const a = this._project(0, zz);
      const c = this._project(0, zz + dashSp);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke();
    }
  }

  _drawRail(ctx, side, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    const segments = 24;
    ctx.beginPath();
    for (let i = 0; i <= segments; i++) {
      const z = (i / segments) * FAR_Z;
      const p = this._project(side, z);
      const yTop = p.y - 22 * p.scale;
      if (i === 0) ctx.moveTo(p.x, yTop); else ctx.lineTo(p.x, yTop);
    }
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i <= segments; i++) {
      const z = (i / segments) * FAR_Z;
      const p = this._project(side, z);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }

  _drawPost(ctx, side, z, color) {
    const p = this._project(side, z);
    const h = 60 * p.scale + 8;
    ctx.fillStyle = color;
    ctx.fillRect(p.x - 2 * p.scale - 1, p.y - h, 4 * p.scale + 2, h);
    if (z > 4) {
      ctx.strokeStyle = color + '99';
      ctx.lineWidth = 1;
      const p2 = this._project(side, z + 8);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - h);
      ctx.quadraticCurveTo((p.x + p2.x)/2, p.y - h * 1.4, p2.x, p2.y - (60 * p2.scale + 8));
      ctx.stroke();
    }
  }

  _drawGate(ctx, g) {
    if (g.z > FAR_Z || g.z < -2) return;
    const lProj = this._project(-0.5, g.z);
    const rProj = this._project(0.5, g.z);
    const midProj = this._project(0, g.z);
    const gateH = 130 * lProj.scale;
    const postW = 12 * lProj.scale + 2;

    if (g.gap) {
      // Two narrower panels with a safe gap in the middle (no penalty zone)
      const gapHalf = (g.gapW || 0.18);
      const innerL = this._project(-gapHalf, g.z);
      const innerR = this._project(gapHalf, g.z);
      this._drawGatePanel(ctx, lProj, innerL, gateH, g.left);
      this._drawGatePanel(ctx, innerR, rProj, gateH, g.right);
      ctx.fillStyle = '#1a2a40';
      ctx.fillRect(lProj.x - postW/2, lProj.y - gateH, postW, gateH);
      ctx.fillRect(rProj.x - postW/2, rProj.y - gateH, postW, gateH);
      ctx.fillRect(innerL.x - postW/2, innerL.y - gateH, postW, gateH);
      ctx.fillRect(innerR.x - postW/2, innerR.y - gateH, postW, gateH);
      // Glow up the safe gap so the player sees the threadable lane
      const safeGrad = ctx.createLinearGradient(innerL.x, innerL.y - gateH, innerR.x, innerR.y);
      safeGrad.addColorStop(0, 'rgba(189,246,122,0.0)');
      safeGrad.addColorStop(0.5, 'rgba(189,246,122,0.35)');
      safeGrad.addColorStop(1, 'rgba(189,246,122,0.0)');
      ctx.fillStyle = safeGrad;
      ctx.fillRect(innerL.x, innerL.y - gateH, innerR.x - innerL.x, gateH);
      // arrow icon glyph
      const fs = Math.max(14, 28 * lProj.scale);
      ctx.font = `900 ${fs}px "Cinzel", serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = Math.max(2, 4 * lProj.scale);
      ctx.strokeStyle = '#0c1a2a';
      ctx.strokeText('▲', midProj.x, lProj.y - gateH * 0.45);
      ctx.fillStyle = '#bdf67a';
      ctx.fillText('▲', midProj.x, lProj.y - gateH * 0.45);
      ctx.textAlign = 'left';
      // caps
      ctx.fillStyle = '#bdf67a';
      ctx.fillRect(innerL.x - postW/2, innerL.y - gateH, postW, 6);
      ctx.fillRect(innerR.x - postW/2, innerR.y - gateH, postW, 6);
      ctx.fillStyle = '#5ec8ff';
      ctx.fillRect(lProj.x - postW/2, lProj.y - gateH, postW, 6);
      ctx.fillRect(rProj.x - postW/2, rProj.y - gateH, postW, 6);
      return;
    }

    this._drawGatePanel(ctx, lProj, midProj, gateH, g.left);
    this._drawGatePanel(ctx, midProj, rProj, gateH, g.right);
    ctx.fillStyle = '#1a2a40';
    ctx.fillRect(lProj.x - postW/2, lProj.y - gateH, postW, gateH);
    ctx.fillRect(rProj.x - postW/2, rProj.y - gateH, postW, gateH);
    ctx.fillRect(midProj.x - postW/2, midProj.y - gateH, postW, gateH);
    ctx.fillStyle = '#5ec8ff';
    ctx.fillRect(lProj.x - postW/2, lProj.y - gateH, postW, 6);
    ctx.fillRect(rProj.x - postW/2, rProj.y - gateH, postW, 6);
    ctx.fillRect(midProj.x - postW/2, midProj.y - gateH, postW, 6);
  }

  _drawGatePanel(ctx, leftProj, rightProj, gateH, side) {
    const x1 = leftProj.x, x2 = rightProj.x;
    const y1 = leftProj.y - gateH;
    const y2 = leftProj.y;
    let gradTop, gradBot, textColor = '#fff', label = '';
    if (side.kind === 'add') { gradTop = 'rgba(94,200,255,0.85)'; gradBot = 'rgba(40,130,200,0.55)'; label = `+${side.val}`; }
    else if (side.kind === 'sub') { gradTop = 'rgba(255,94,108,0.85)'; gradBot = 'rgba(200,40,60,0.55)'; label = `${side.val}`; }
    else if (side.kind === 'shield') { gradTop = 'rgba(123,224,255,0.9)'; gradBot = 'rgba(40,160,200,0.55)'; label = '🛡'; textColor = '#fff'; }
    else if (side.kind === 'magnet') { gradTop = 'rgba(246,200,96,0.9)'; gradBot = 'rgba(180,120,30,0.55)'; label = '✦'; }
    else if (side.kind === 'mult') {
      gradTop = 'rgba(189,246,122,0.9)';
      gradBot = 'rgba(80,160,60,0.55)';
      label = side.label || `×${side.val || 2}`;
    }
    else if (side.kind === 'half') {
      gradTop = 'rgba(255,154,90,0.9)';
      gradBot = 'rgba(170,60,30,0.55)';
      label = side.label || '×½';
    }
    const grad = ctx.createLinearGradient(0, y1, 0, y2);
    grad.addColorStop(0, gradTop); grad.addColorStop(1, gradBot);
    ctx.fillStyle = grad;
    ctx.fillRect(x1, y1, x2 - x1, gateH);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(x1, y1, x2 - x1, 5);
    const fontSize = Math.max(18, 70 * leftProj.scale);
    ctx.font = `900 ${fontSize}px "Cinzel", serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = Math.max(2, 5 * leftProj.scale);
    ctx.strokeStyle = '#0c1a2a';
    const tx = (x1 + x2) / 2;
    const ty = (y1 + y2) / 2 + fontSize * 0.35;
    ctx.strokeText(label, tx, ty);
    ctx.fillStyle = textColor;
    ctx.fillText(label, tx, ty);
    // tiny label below for power-ups
    if (side.kind === 'shield' || side.kind === 'magnet' || side.kind === 'mult' || side.kind === 'half') {
      let sub;
      if (side.kind === 'shield') sub = 'SHIELD';
      else if (side.kind === 'magnet') sub = 'MAGNET';
      else if (side.kind === 'half') sub = 'HALF';
      else sub = 'MULTIPLY';
      ctx.font = `700 ${Math.max(8, 14 * leftProj.scale)}px "DM Sans", sans-serif`;
      ctx.fillStyle = '#0c1a2a';
      ctx.fillText(sub, tx, ty + fontSize * 0.5);
    }
    ctx.textAlign = 'left';
  }

  _drawCoin(ctx, p) {
    if (p.z > FAR_Z || p.z < -1) return;
    const proj = this._project(p.x, p.z);
    const r = Math.max(2, 14 * proj.scale);
    const bob = Math.sin(this.tFrame * 0.18 + p.z) * 4 * proj.scale;
    const cy = proj.y - 24 * proj.scale + bob;
    const g = ctx.createRadialGradient(proj.x, cy, 1, proj.x, cy, r);
    g.addColorStop(0, '#fff5d6');
    g.addColorStop(0.5, '#f6c860');
    g.addColorStop(1, '#8a5a1c');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(proj.x, cy, r, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = '#5a3a10';
    ctx.lineWidth = Math.max(1, 1.5 * proj.scale);
    ctx.stroke();
  }

  _drawCrew(ctx) {
    const baseX = this.player.x;
    const baseZ = this.player.z;
    const all = this.crew.map((c, i) => ({
      ox: c.ox + Math.sin(c.jitterT) * 0.02,
      oz: c.oz + Math.sin(c.jitterT * 0.7) * 0.04,
      isCaptain: i === 0,
      idx: i,
    }));
    all.sort((a, b) => b.oz - a.oz);
    for (const m of all) {
      const proj = this._project(baseX + m.ox, baseZ + m.oz);
      this._drawPirate(ctx, proj, m.isCaptain, m.idx);
    }
  }

  _drawPirate(ctx, proj, captain, idx) {
    const s = proj.scale;
    const bob = Math.sin(this.tFrame * 0.35 + idx * 0.4) * 2;
    const x = proj.x;
    const y = proj.y;

    // Captain uses the uploaded character sprite when loaded
    if (captain && this.captainImgReady && this.captainSprite) {
      const sprite = this.captainSprite;
      const targetH = 150 * s;
      const aspect = sprite.width / sprite.height || 1;
      const targetW = targetH * aspect;
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(x, y - 2, targetW * 0.32, 6 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(sprite, x - targetW / 2, y - targetH - bob, targetW, targetH);
      return;
    }

    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(x, y - 2, 20 * s, 5 * s, 0, 0, Math.PI*2);
    ctx.fill();
    const bodyH = (captain ? 78 : 64) * s;
    const bodyW = (captain ? 36 : 30) * s;
    const headR = (captain ? 12 : 10) * s;
    const top = y - bodyH - bob;
    // legs
    ctx.fillStyle = '#1a1208';
    const legW = bodyW * 0.32;
    const legSwing = Math.sin(this.tFrame * 0.5 + idx * 0.6) * 3 * s;
    ctx.fillRect(x - bodyW/2 + 2, y - bodyH * 0.35, legW, bodyH * 0.32 + Math.max(0, legSwing));
    ctx.fillRect(x + bodyW/2 - legW - 2, y - bodyH * 0.35, legW, bodyH * 0.32 + Math.max(0, -legSwing));
    let coatColor;
    if (captain) coatColor = '#7a221d';
    else if (idx % 3 === 0) coatColor = '#a8302b';
    else if (idx % 3 === 1) coatColor = '#5a3a10';
    else coatColor = '#2a4a3a';
    ctx.fillStyle = coatColor;
    ctx.fillRect(x - bodyW/2, top + headR * 1.6, bodyW, bodyH - headR * 1.6 - bodyH * 0.32);
    if (captain) {
      ctx.fillStyle = '#f6c860';
      ctx.fillRect(x - bodyW/2, top + headR * 1.6, bodyW, 2 * s);
      ctx.fillRect(x - bodyW/2, top + bodyH * 0.55, bodyW, 2 * s);
    }
    ctx.fillStyle = '#2a1a08';
    ctx.fillRect(x - bodyW/2, top + bodyH * 0.62, bodyW, 4 * s);
    ctx.fillStyle = '#f6c860';
    ctx.fillRect(x - 3*s, top + bodyH * 0.62, 6 * s, 4 * s);
    ctx.fillStyle = '#e8c39a';
    ctx.beginPath(); ctx.arc(x, top + headR, headR, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#1a1208';
    ctx.fillRect(x - headR * 0.6, top + headR * 1.1, headR * 1.2, headR * 0.5);
    ctx.fillStyle = '#0d0a05';
    ctx.beginPath();
    ctx.moveTo(x - headR * 1.4, top + headR * 0.4);
    ctx.lineTo(x + headR * 1.4, top + headR * 0.4);
    ctx.lineTo(x + headR * 0.9, top - headR * 0.6);
    ctx.lineTo(x - headR * 0.9, top - headR * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = captain ? '#f6c860' : '#3a2a1a';
    ctx.fillRect(x - headR * 1.2, top + headR * 0.3, headR * 2.4, 1.8 * s);
    if (captain && s > 0.18) {
      ctx.fillStyle = '#f4e8c1';
      ctx.beginPath(); ctx.arc(x, top - headR * 0.05, 3 * s, 0, Math.PI*2); ctx.fill();
    }
    // gun (musket pointing up-forward)
    if (s > 0.16) {
      ctx.save();
      ctx.translate(x, top + bodyH * 0.45);
      // wood stock
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(0, -2 * s, 9 * s, 6 * s);
      // brass barrel pointing forward (up)
      ctx.fillStyle = '#c8923a';
      ctx.fillRect(2 * s, -16 * s, 4 * s, 14 * s);
      // muzzle highlight
      ctx.fillStyle = '#f6c860';
      ctx.fillRect(2 * s, -17 * s, 4 * s, 2 * s);
      ctx.restore();
    }
  }

  _drawBullet(ctx, bu) {
    if (bu.z > FAR_Z || bu.z < -1) return;
    const proj = this._project(bu.x, bu.z);
    const r = Math.max(1.5, 4 * proj.scale);
    // tracer
    ctx.strokeStyle = 'rgba(246,200,96,0.55)';
    ctx.lineWidth = Math.max(1, 2 * proj.scale);
    const back = this._project(bu.x, bu.z - 1.2);
    ctx.beginPath(); ctx.moveTo(back.x, back.y - 30 * back.scale); ctx.lineTo(proj.x, proj.y - 30 * proj.scale); ctx.stroke();
    ctx.fillStyle = '#fff5d6';
    ctx.beginPath(); ctx.arc(proj.x, proj.y - 30 * proj.scale, r, 0, Math.PI*2); ctx.fill();
  }

  _drawEnemyGroup(ctx, eg) {
    if (eg.z > FAR_Z || eg.z < -2) return;
    const max = Math.min(eg.count, eg.scattered.length);
    const drawList = [];
    for (let i = 0; i < max; i++) {
      const sc = eg.scattered[i];
      const px = clamp(sc.ox, -0.9, 0.9);
      const pz = eg.z + sc.oz;
      drawList.push({ px, pz });
    }
    drawList.sort((a, b) => b.pz - a.pz);
    for (const e of drawList) {
      const proj = this._project(e.px, e.pz);
      this._drawSkeleton(ctx, proj);
    }
    if (eg.z > 2 && eg.z < FAR_Z - 5) {
      const top = this._project(0, eg.z);
      const txt = String(eg.count);
      const fs = Math.max(14, 36 * top.scale);
      ctx.font = `900 ${fs}px "Cinzel", serif`;
      ctx.textAlign = 'center';
      const ty = top.y - 200 * top.scale;
      ctx.lineWidth = Math.max(2, 5 * top.scale);
      ctx.strokeStyle = '#0c1a2a';
      ctx.strokeText(txt, top.x, ty);
      ctx.fillStyle = '#ff5e6c';
      ctx.fillText(txt, top.x, ty);
      ctx.textAlign = 'left';
    }
  }

  _drawSkeleton(ctx, proj) {
    const s = proj.scale * 0.5;     // half-size skeletons
    const x = proj.x, y = proj.y;
    const bodyH = 64 * s, bodyW = 28 * s, headR = 10 * s;
    const top = y - bodyH;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(x, y - 1, 16 * s, 4 * s, 0, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#e8e0c8';
    ctx.fillRect(x - bodyW/2 + 2, y - bodyH * 0.32, 5 * s, bodyH * 0.32);
    ctx.fillRect(x + bodyW/2 - 7 * s, y - bodyH * 0.32, 5 * s, bodyH * 0.32);
    ctx.fillStyle = '#2a2a3a';
    ctx.fillRect(x - bodyW/2, top + headR * 1.8, bodyW, bodyH - headR * 1.8 - bodyH * 0.32);
    ctx.fillStyle = '#e8e0c8';
    ctx.fillRect(x - bodyW/2 + 3*s, top + headR * 2, 2*s, bodyH * 0.4);
    ctx.fillRect(x + bodyW/2 - 5*s, top + headR * 2, 2*s, bodyH * 0.4);
    ctx.fillStyle = '#f4e8c1';
    ctx.beginPath(); ctx.arc(x, top + headR, headR, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#000';
    ctx.fillRect(x - headR * 0.5, top + headR * 0.8, 2.5*s, 3*s);
    ctx.fillRect(x + headR * 0.1, top + headR * 0.8, 2.5*s, 3*s);
    ctx.fillStyle = '#c43b2a';
    ctx.fillRect(x - headR, top + headR * 0.2, headR * 2, headR * 0.6);
  }

  _drawBoss(ctx, boss) {
    const proj = this._project(boss.x, boss.z);
    const s = proj.scale;
    const x = proj.x;
    const baseY = proj.y;
    const flash = boss.flash > 0 ? 0.4 : 0;
    boss.flash = Math.max(0, boss.flash - 0.016);

    const dying = boss.dying;
    const scale = dying ? clamp(1 + boss.dyingT * 0.2, 0.5, 1.4) : 1;
    const opacity = dying ? clamp(boss.dyingT, 0, 1) : 1;
    if (dying) boss.dyingT -= 0.016;

    ctx.globalAlpha = opacity;

    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.ellipse(x, baseY - 4, 120 * s * scale, 18 * s * scale, 0, 0, Math.PI*2);
    ctx.fill();

    const headR = 70 * s * scale;
    const cy = baseY - 110 * s * scale;
    // tentacles (4 wavy lines hanging down)
    ctx.strokeStyle = '#3a2a4a';
    ctx.lineWidth = Math.max(2, 12 * s * scale);
    for (let i = -2; i <= 2; i++) {
      if (i === 0) continue;
      const tx = x + i * 30 * s * scale;
      ctx.beginPath();
      ctx.moveTo(tx, cy + headR * 0.7);
      const wave = Math.sin(this.tFrame * 0.1 + i) * 18 * s * scale;
      ctx.quadraticCurveTo(tx + wave, cy + headR * 1.6, tx + wave * 0.5, baseY - 8 * s * scale);
      ctx.stroke();
    }
    // body — giant skull (color shifts by tier — Mk III is sea-witch green)
    const skullGrad = ctx.createRadialGradient(x - headR * 0.3, cy - headR * 0.3, headR * 0.1, x, cy, headR);
    if (boss.isWitch) {
      skullGrad.addColorStop(0, '#dfffe0');
      skullGrad.addColorStop(0.7, '#7bcaa0');
      skullGrad.addColorStop(1, '#1f5a3a');
    } else {
      skullGrad.addColorStop(0, '#fffaea');
      skullGrad.addColorStop(0.7, '#e0d3a8');
      skullGrad.addColorStop(1, '#7a6a40');
    }
    ctx.fillStyle = flash > 0 ? '#ffcccc' : skullGrad;
    ctx.beginPath(); ctx.ellipse(x, cy, headR, headR * 0.95, 0, 0, Math.PI*2); ctx.fill();
    // eye sockets glowing red
    ctx.fillStyle = '#1a0a0a';
    ctx.beginPath(); ctx.arc(x - headR * 0.32, cy - headR * 0.1, headR * 0.22, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + headR * 0.32, cy - headR * 0.1, headR * 0.22, 0, Math.PI*2); ctx.fill();
    // inner glow
    const eyeGlow = (Math.sin(this.tFrame * 0.2) + 1) * 0.5;
    ctx.fillStyle = `rgba(255, ${80 - eyeGlow * 30}, 50, ${0.7 + eyeGlow * 0.3})`;
    ctx.beginPath(); ctx.arc(x - headR * 0.32, cy - headR * 0.1, headR * 0.12, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + headR * 0.32, cy - headR * 0.1, headR * 0.12, 0, Math.PI*2); ctx.fill();
    // jaw / teeth
    ctx.fillStyle = '#1a0a0a';
    ctx.fillRect(x - headR * 0.45, cy + headR * 0.25, headR * 0.9, headR * 0.35);
    ctx.fillStyle = '#fffaea';
    for (let i = 0; i < 6; i++) {
      const tx = x - headR * 0.4 + i * (headR * 0.16);
      ctx.beginPath();
      ctx.moveTo(tx, cy + headR * 0.27);
      ctx.lineTo(tx + headR * 0.06, cy + headR * 0.55);
      ctx.lineTo(tx + headR * 0.12, cy + headR * 0.27);
      ctx.closePath(); ctx.fill();
    }
    // nasal cavity
    ctx.fillStyle = '#1a0a0a';
    ctx.beginPath();
    ctx.moveTo(x, cy + headR * 0.05);
    ctx.lineTo(x - headR * 0.08, cy + headR * 0.2);
    ctx.lineTo(x + headR * 0.08, cy + headR * 0.2);
    ctx.closePath(); ctx.fill();
    // crown (kraken horns)
    ctx.fillStyle = '#3a2a4a';
    ctx.beginPath();
    ctx.moveTo(x - headR * 0.5, cy - headR * 0.65);
    ctx.lineTo(x - headR * 0.8, cy - headR * 1.1);
    ctx.lineTo(x - headR * 0.35, cy - headR * 0.85);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + headR * 0.5, cy - headR * 0.65);
    ctx.lineTo(x + headR * 0.8, cy - headR * 1.1);
    ctx.lineTo(x + headR * 0.35, cy - headR * 0.85);
    ctx.closePath(); ctx.fill();

    // ---- Boss cannon (mounted below jaw) ----
    const cannonY = cy + headR * 0.7;
    const cannonX = x;
    const cannonW = headR * 0.95;
    const cannonH = headR * 0.5;
    // wheel
    ctx.fillStyle = '#3a1a08';
    ctx.beginPath(); ctx.arc(cannonX - cannonW * 0.35, cannonY + cannonH * 0.55, cannonH * 0.45, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(cannonX + cannonW * 0.35, cannonY + cannonH * 0.55, cannonH * 0.45, 0, Math.PI*2); ctx.fill();
    // wheel hub
    ctx.fillStyle = '#f6c860';
    ctx.beginPath(); ctx.arc(cannonX - cannonW * 0.35, cannonY + cannonH * 0.55, cannonH * 0.15, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(cannonX + cannonW * 0.35, cannonY + cannonH * 0.55, cannonH * 0.15, 0, Math.PI*2); ctx.fill();
    // carriage
    ctx.fillStyle = '#5a3a10';
    ctx.fillRect(cannonX - cannonW / 2, cannonY + cannonH * 0.3, cannonW, cannonH * 0.3);
    // barrel
    const barrelGrad = ctx.createLinearGradient(cannonX - cannonW/2, cannonY, cannonX - cannonW/2, cannonY + cannonH * 0.4);
    barrelGrad.addColorStop(0, '#3a3a3a');
    barrelGrad.addColorStop(1, '#0a0a0a');
    ctx.fillStyle = barrelGrad;
    ctx.fillRect(cannonX - cannonW * 0.45, cannonY - cannonH * 0.05, cannonW * 0.9, cannonH * 0.4);
    // muzzle ring + glow if recently fired
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(cannonX + cannonW * 0.35, cannonY - cannonH * 0.1, cannonW * 0.1, cannonH * 0.5);
    if (boss.cannonCd > 2.0) {
      // recently fired (cannonCd was reset to ~2.6 after fire) -> draw flash
      const flashR = headR * 0.35 * Math.max(0, (boss.cannonCd - 2.0) / 0.6);
      const fg = ctx.createRadialGradient(cannonX + cannonW * 0.5, cannonY + cannonH * 0.05, 1,
        cannonX + cannonW * 0.5, cannonY + cannonH * 0.05, flashR);
      fg.addColorStop(0, 'rgba(255,255,200,1)');
      fg.addColorStop(0.4, 'rgba(255,140,40,0.7)');
      fg.addColorStop(1, 'rgba(255,40,0,0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.arc(cannonX + cannonW * 0.5, cannonY + cannonH * 0.05, flashR, 0, Math.PI*2); ctx.fill();
    }
    // Mk II / Mk III badge for tier 1+
    if (boss.tier >= 1) {
      ctx.fillStyle = boss.isWitch ? '#7be07b' : '#f6c860';
      ctx.font = `900 ${Math.max(10, 18 * s * scale)}px "Cinzel", serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = Math.max(2, 4 * s * scale);
      ctx.strokeStyle = '#3a1a08';
      const mkY = cy - headR * 1.25;
      const label = boss.isWitch ? 'Mk III · SEA-WITCH' : 'Mk II';
      ctx.strokeText(label, x, mkY);
      ctx.fillText(label, x, mkY);
      ctx.textAlign = 'left';
    }

    // Sea-witch summoning aura (pulsing green halo)
    if (boss.isWitch && !boss.dying) {
      const pulse = 0.5 + 0.5 * Math.sin(this.tFrame * 0.18);
      const auraR = headR * (1.6 + pulse * 0.2);
      const aura = ctx.createRadialGradient(x, cy, headR * 0.8, x, cy, auraR);
      aura.addColorStop(0, 'rgba(123,224,123,0)');
      aura.addColorStop(0.7, `rgba(123,224,123,${0.18 + pulse * 0.12})`);
      aura.addColorStop(1, 'rgba(20,80,40,0)');
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(x, cy, auraR, 0, Math.PI*2); ctx.fill();
      // floating bone wisps
      for (let i = 0; i < 4; i++) {
        const a = this.tFrame * 0.04 + i * (Math.PI / 2);
        const r = headR * (1.2 + 0.15 * Math.sin(this.tFrame * 0.1 + i));
        const bx = x + Math.cos(a) * r;
        const by = cy + Math.sin(a) * r * 0.6;
        ctx.fillStyle = 'rgba(220,255,220,0.7)';
        ctx.fillRect(bx - 4, by - 1, 8, 2);
        ctx.fillRect(bx - 1, by - 4, 2, 8);
      }
    }

    ctx.globalAlpha = 1;

    // ---- Tentacle telegraph / sweep (Mk II+) ----
    if (boss.hasTentacle && !boss.dying) {
      if (boss.tentaclePhase === 'telegraph') {
        // glowing warning line at sweepFrom position, vibrating
        const tProj = this._project(boss.tentacleX, 0.5);
        const flicker = 0.5 + 0.5 * Math.sin(this.tFrame * 0.7);
        ctx.fillStyle = `rgba(255,40,80,${0.35 + flicker * 0.35})`;
        // vertical danger zone
        const w = 22 * tProj.scale + 8;
        const top = tProj.y - 240 * tProj.scale;
        ctx.fillRect(tProj.x - w / 2, top, w, tProj.y - top);
        ctx.strokeStyle = `rgba(255,80,100,${0.7 + flicker * 0.3})`;
        ctx.lineWidth = 3;
        ctx.strokeRect(tProj.x - w / 2, top, w, tProj.y - top);
      } else if (boss.tentaclePhase === 'sweep') {
        // draw a thick tentacle snaking down to ground at tentacleX
        const tProj = this._project(boss.tentacleX, 0.4);
        ctx.strokeStyle = '#5a2a6e';
        ctx.lineWidth = Math.max(8, 28 * tProj.scale);
        const segs = 8;
        ctx.beginPath();
        const headProj = this._project(boss.tentacleX, boss.z - 0.6);
        ctx.moveTo(headProj.x, headProj.y - 60 * headProj.scale);
        for (let i = 1; i <= segs; i++) {
          const tt = i / segs;
          const zz = (boss.z - 0.6) * (1 - tt) + 0 * tt;
          const xx = boss.tentacleX + Math.sin(tt * 6 + this.tFrame * 0.3) * 0.08;
          const sp = this._project(xx, zz);
          ctx.lineTo(sp.x, sp.y - 40 * sp.scale * (1 - tt));
        }
        ctx.stroke();
        // suckers (decorative)
        ctx.fillStyle = '#8e4ba0';
        for (let i = 1; i <= segs; i += 2) {
          const tt = i / segs;
          const zz = (boss.z - 0.6) * (1 - tt);
          const xx = boss.tentacleX + Math.sin(tt * 6 + this.tFrame * 0.3) * 0.08;
          const sp = this._project(xx, zz);
          ctx.beginPath(); ctx.arc(sp.x, sp.y - 40 * sp.scale * (1 - tt), 5 * sp.scale + 2, 0, Math.PI*2); ctx.fill();
        }
      }
    }
  }

  _drawCannonBall(ctx, c) {
    if (c.z > FAR_Z || c.z < -1) return;
    const proj = this._project(c.x, c.z);
    const r = Math.max(4, 18 * proj.scale);
    const cy = proj.y - 50 * proj.scale;
    // trailing smoke
    for (let i = 1; i <= 5; i++) {
      const back = this._project(c.x - (c.vx * 0.04 * i), c.z + 0.6 * i);
      ctx.globalAlpha = (5 - i) / 6 * 0.5;
      ctx.fillStyle = '#a0a0a0';
      ctx.beginPath();
      ctx.arc(back.x, back.y - 50 * back.scale, r * 0.7 * back.scale / proj.scale, 0, Math.PI*2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // ball
    const g = ctx.createRadialGradient(proj.x - r * 0.3, cy - r * 0.3, 1, proj.x, cy, r);
    g.addColorStop(0, '#666');
    g.addColorStop(0.7, '#1a1a1a');
    g.addColorStop(1, '#000');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(proj.x, cy, r, 0, Math.PI*2); ctx.fill();
    // glowing ember at center
    ctx.fillStyle = '#ff7a2a';
    ctx.beginPath(); ctx.arc(proj.x - r * 0.2, cy - r * 0.2, r * 0.25, 0, Math.PI*2); ctx.fill();
  }
}
