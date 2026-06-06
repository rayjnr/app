// Crowd Runner — pirate edition
// 3D-perspective canvas renderer where the player commands a crew of pirates
// running down a long bridge-plank. Gates add/subtract crew. Enemy crews block
// the path and fight your crew (larger number wins the exchange).
//
// Controls: drag (mouse or touch) horizontally to steer.

const ROAD_HALF = 1.0;            // world x bounds: [-1, 1]
const FAR_Z = 60;                 // farthest visible z
const SPAWN_Z = 55;
const PLAYER_Z = 0;
const BASE_SPEED = 22;            // world z units per second
const MAX_SPEED = 38;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);

export class CrowdRunner {
  constructor(canvas, { onState } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onState = onState || (() => {});
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    // bound handlers
    this._kd = this._onKey.bind(this, true);
    this._ku = this._onKey.bind(this, false);
    this._pointerDown = this._pointerDown.bind(this);
    this._pointerMove = this._pointerMove.bind(this);
    this._pointerUp = this._pointerUp.bind(this);
    this._resize = this._resize.bind(this);

    this.keys = new Set();
    this.dragging = false;
    this.dragStartX = 0;
    this.dragStartPlayerX = 0;

    this.tFrame = 0;
    this.running = false;
    this.paused = false;
    this.dead = false;

    this._screenShakeT = 0;
    this.reset(true);
    this._resize();
  }

  // ---- Lifecycle ----------------------------------------------------------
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
    this.running = true;
    this.paused = false;
    this.dead = false;
    this.lastTime = performance.now();
    this._loop(this.lastTime);
    this._emit();
  }
  togglePause() {
    if (!this.running || this.dead) return;
    this.paused = !this.paused;
    if (!this.paused) {
      this.lastTime = performance.now();
      this._loop(this.lastTime);
    }
    this._emit();
  }
  reset(initial = false) {
    const W = this.canvas.width / this.dpr;
    const H = this.canvas.height / this.dpr;
    this.world = { W, H, horizonY: H * 0.32, groundY: H * 0.96 };
    this.player = { x: 0, z: PLAYER_Z, targetX: 0 };
    this.crewCount = 1;             // visible crowd size
    this.crew = [{ ox: 0, oz: 0, jitterT: 0 }]; // crowd member offsets relative to player
    this.gates = [];                // [{ z, sideL:{val,kind}, sideR:{val,kind} }]
    this.enemyGroups = [];          // [{ z, count, scattered: [{x,z}], engaging: bool }]
    this.pickups = [];              // [{ x, z, kind }]
    this.bridgeMarks = [];          // for centerline animation
    this.floatingTexts = [];        // [{ screenX, screenY, txt, color, life, vy }]
    this.particles = [];
    this.spawnZ = SPAWN_Z;
    this.distance = 0;
    this.coins = 0;
    this.kills = 0;
    this.score = 0;
    this.speed = BASE_SPEED;
    this.gateCd = 4;                // seconds until next gate
    this.enemyCd = 6;
    this.coinCd = 1.5;
    this.dead = false;
    this.tFrame = 0;
    if (!initial) this._emit();
  }

  // ---- Input --------------------------------------------------------------
  _onKey(down, e) {
    const k = e.key.toLowerCase();
    if (down) this.keys.add(k); else this.keys.delete(k);
    if (down && (k === 'p' || k === 'escape')) this.togglePause();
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
  }
  _pointerMove(e) {
    if (!this.dragging) return;
    e.preventDefault?.();
    const dx = this._evtX(e) - this.dragStartX;
    const w = this.canvas.getBoundingClientRect().width;
    // sensitivity: full road width across ~60% of screen width
    const delta = (dx / (w * 0.32));
    this.player.targetX = clamp(this.dragStartPlayerX + delta, -ROAD_HALF, ROAD_HALF);
  }
  _pointerUp() { this.dragging = false; }

  // ---- Resize -------------------------------------------------------------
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

  // ---- Projection ---------------------------------------------------------
  _project(x, z) {
    // perspective: depth shrinks as z grows
    const depth = 1 / (1 + Math.max(0, z) * 0.055);
    const W = this.world.W, H = this.world.H;
    const horizon = this.world.horizonY;
    const ground = this.world.groundY;
    const screenY = horizon + (ground - horizon) * depth;
    // road half-width on screen
    const roadW = W * 0.45 * depth + W * 0.05; // taper but keep min width
    const screenX = W / 2 + x * roadW;
    return { x: screenX, y: screenY, scale: depth, roadW };
  }

  // ---- Main loop ----------------------------------------------------------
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
    // Difficulty scales with distance
    this.speed = Math.min(MAX_SPEED, BASE_SPEED + this.distance / 80);
    this.distance += this.speed * dt;

    // Keyboard fallback for lateral movement
    let kbDir = 0;
    if (this.keys.has('arrowleft') || this.keys.has('a')) kbDir -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) kbDir += 1;
    if (kbDir !== 0) this.player.targetX = clamp(this.player.targetX + kbDir * dt * 1.6, -ROAD_HALF, ROAD_HALF);

    // Ease player x toward target
    this.player.x += (this.player.targetX - this.player.x) * Math.min(1, dt * 14);

    // Move world toward camera (decrease z)
    const dz = this.speed * dt;
    for (const g of this.gates) g.z -= dz;
    for (const eg of this.enemyGroups) eg.z -= dz;
    for (const p of this.pickups) p.z -= dz;

    // Spawns
    this.gateCd -= dt;
    if (this.gateCd <= 0) {
      this._spawnGate();
      this.gateCd = rand(2.6, 4.0) - Math.min(1.4, this.distance / 500);
    }
    this.enemyCd -= dt;
    if (this.enemyCd <= 0) {
      this._spawnEnemyGroup();
      this.enemyCd = rand(5.5, 8.5) - Math.min(2.5, this.distance / 400);
    }
    this.coinCd -= dt;
    if (this.coinCd <= 0) {
      this._spawnCoinCluster();
      this.coinCd = rand(1.2, 2.4);
    }

    // Gate interaction (when gate passes player z)
    for (const g of this.gates) {
      if (!g.applied && g.z <= PLAYER_Z + 0.6 && g.z >= PLAYER_Z - 0.6) {
        const side = this.player.x < 0 ? g.left : g.right;
        this._applyGate(side, g);
        g.applied = true;
      }
    }
    this.gates = this.gates.filter(g => g.z > -3 && !g.dead);

    // Enemy collision (when they reach player z)
    for (const eg of this.enemyGroups) {
      if (eg.z <= PLAYER_Z + 1.0 && !eg.resolved) {
        this._battle(eg);
        eg.resolved = true;
      }
    }
    this.enemyGroups = this.enemyGroups.filter(eg => eg.z > -3 && !eg.dead);

    // Pickups
    for (const p of this.pickups) {
      if (p.taken) continue;
      if (p.z <= PLAYER_Z + 0.5 && p.z >= PLAYER_Z - 0.5) {
        // check lateral proximity to player or any crew member
        const dx = Math.abs(p.x - this.player.x);
        if (dx < 0.18) {
          p.taken = true;
          this._collectCoin(p);
        }
      }
    }
    this.pickups = this.pickups.filter(p => p.z > -3 && !p.taken);

    // Crew jitter / formation
    this._updateCrew(dt);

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

    // Score
    this.score = Math.floor(this.distance * 2) + this.kills * 10 + this.coins * 5 + this.crewCount * 15;

    if (this._screenShakeT > 0) this._screenShakeT -= dt;

    if (this.tFrame % 4 === 0) this._emit();
  }

  // ---- Crew helpers -------------------------------------------------------
  _setCrewCount(n) {
    n = Math.max(0, Math.floor(n));
    while (this.crew.length < n) {
      // add new crewmate with random offset
      const r = Math.sqrt(Math.random()) * 0.45;
      const a = Math.random() * Math.PI * 2;
      this.crew.push({ ox: Math.cos(a) * r, oz: Math.abs(Math.sin(a)) * r + 0.05, jitterT: Math.random() * Math.PI * 2 });
    }
    while (this.crew.length > n) this.crew.pop();
    this.crewCount = n;
    if (n <= 0 && !this.dead) this._die();
  }

  _updateCrew(dt) {
    for (const c of this.crew) {
      c.jitterT += dt * 6;
    }
  }

  // ---- Spawners -----------------------------------------------------------
  _spawnGate() {
    // Two gates side by side. Each gate's value is +n or -n. Bias toward one positive.
    const positive = (val) => ({ val, kind: 'add' });
    const negative = (val) => ({ val: -val, kind: 'sub' });
    const lPos = Math.random() < 0.5;
    const baseAdd = 4 + (Math.random() * 6 | 0);
    const baseSub = 3 + (Math.random() * 5 | 0);
    const left = lPos ? positive(baseAdd) : negative(baseSub);
    const right = lPos ? negative(baseSub) : positive(baseAdd);
    // Some gates instead are two positives or two negatives for variety
    const r = Math.random();
    let l = left, ri = right;
    if (r > 0.85) { l = positive(2 + (Math.random()*4|0)); ri = positive(2 + (Math.random()*4|0)); }
    else if (r > 0.78) { l = negative(2 + (Math.random()*3|0)); ri = negative(2 + (Math.random()*3|0)); }
    this.gates.push({ z: this.spawnZ, left: l, right: ri, applied: false });
  }

  _spawnEnemyGroup() {
    const n = 3 + Math.floor(this.distance / 60) + (Math.random() * 4 | 0);
    const scattered = [];
    for (let i = 0; i < n; i++) {
      scattered.push({ ox: rand(-0.65, 0.65), oz: rand(-0.4, 0.6) });
    }
    this.enemyGroups.push({ z: this.spawnZ + 5, count: n, scattered, resolved: false });
  }

  _spawnCoinCluster() {
    const lane = (Math.random() * 3 | 0) - 1; // -1, 0, 1
    const x = lane * 0.6 + rand(-0.05, 0.05);
    for (let i = 0; i < 5; i++) {
      this.pickups.push({ x, z: this.spawnZ + i * 1.4, kind: 'coin', taken: false });
    }
  }

  // ---- Events -------------------------------------------------------------
  _applyGate(side, gate) {
    const before = this.crewCount;
    const after = Math.max(0, before + side.val);
    this._setCrewCount(after);
    // Floating text near the gate
    const proj = this._project(this.player.x, 0.5);
    const color = side.val > 0 ? '#5ec8ff' : '#ff5e6c';
    this._floatTextAt(proj.x, proj.y - 80, `${side.val > 0 ? '+' : ''}${side.val}`, color, 1.4);
    this._addBurst(proj.x, proj.y - 30, color, 22);
    this._screenShake(0.18);
    // also fire some confetti on positive
    if (side.val > 0) this._addBurst(proj.x, proj.y - 60, '#f6c860', 18);
    if (after === 0) this._die();
  }

  _battle(eg) {
    // simultaneous wipe: subtract min(crew, enemies) from both
    const crewN = this.crewCount;
    const eN = eg.count;
    const lost = Math.min(crewN, eN);
    const newCrew = crewN - lost;
    const newEnemies = eN - lost;
    this.kills += Math.min(eN, crewN);
    this._setCrewCount(newCrew);
    eg.count = newEnemies;
    if (newEnemies === 0) eg.dead = true;
    const proj = this._project(this.player.x, 0.5);
    this._floatTextAt(proj.x, proj.y - 100, `-${lost}`, '#ff5e6c', 1.2);
    this._addBurst(proj.x, proj.y - 60, '#ff7a2a', 32);
    this._screenShake(0.35);
    if (newCrew <= 0) this._die();
  }

  _collectCoin(p) {
    this.coins += 1;
    const proj = this._project(p.x, p.z);
    this._addBurst(proj.x, proj.y, '#f6c860', 8);
  }

  _die() {
    if (this.dead) return;
    this.dead = true;
    this.running = false;
    this._screenShake(0.6);
    this._emit();
  }

  // ---- Helpers ------------------------------------------------------------
  _floatTextAt(x, y, txt, color, life = 1.0) {
    this.floatingTexts.push({ screenX: x, screenY: y, txt, color, life, vy: -110 });
  }
  _addBurst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = rand(80, 240);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80,
        life: rand(0.4, 0.9), color, size: rand(2, 5),
      });
    }
  }
  _screenShake(s) { this._screenShakeT = Math.max(this._screenShakeT, s); }

  _emit() {
    this.onState({
      crew: this.crewCount,
      score: this.score,
      distance: Math.floor(this.distance),
      coins: this.coins,
      kills: this.kills,
      speed: Math.round(this.speed * 10) / 10,
      dead: this.dead,
      paused: this.paused,
      running: this.running,
    });
  }

  // ---- Rendering ----------------------------------------------------------
  _render() {
    const ctx = this.ctx;
    const W = this.world.W, H = this.world.H;
    const horizon = this.world.horizonY;

    // Camera shake
    let sx = 0, sy = 0;
    if (this._screenShakeT > 0) {
      const m = Math.min(12, this._screenShakeT * 30);
      sx = rand(-m, m); sy = rand(-m, m);
    }
    ctx.save();
    ctx.translate(sx, sy);

    // Sky
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#0b2440');
    sky.addColorStop(0.6, '#3a3a5e');
    sky.addColorStop(1, '#d57a3a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizon);

    // Sun
    const sunY = horizon - 18;
    const sg = ctx.createRadialGradient(W*0.62, sunY, 4, W*0.62, sunY, 140);
    sg.addColorStop(0, 'rgba(255,225,150,1)');
    sg.addColorStop(0.5, 'rgba(255,140,80,0.45)');
    sg.addColorStop(1, 'rgba(255,80,40,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(W*0.62 - 140, sunY - 140, 280, 280);
    ctx.fillStyle = '#ffe39a';
    ctx.beginPath(); ctx.arc(W*0.62, sunY, 38, 0, Math.PI*2); ctx.fill();

    // Water (everything below horizon outside the road)
    const water = ctx.createLinearGradient(0, horizon, 0, H);
    water.addColorStop(0, '#1a3a5a');
    water.addColorStop(1, '#06121f');
    ctx.fillStyle = water;
    ctx.fillRect(0, horizon, W, H - horizon);
    // sparkle lines
    ctx.strokeStyle = 'rgba(246,200,96,0.25)';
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

    // Bridge (the road)
    this._drawBridge(ctx);

    // Build draw list with depth sorting (far -> near)
    const drawables = [];
    for (const p of this.pickups) drawables.push({ z: p.z, fn: () => this._drawCoin(ctx, p) });
    for (const g of this.gates) drawables.push({ z: g.z, fn: () => this._drawGate(ctx, g) });
    for (const eg of this.enemyGroups) drawables.push({ z: eg.z, fn: () => this._drawEnemyGroup(ctx, eg) });
    drawables.push({ z: PLAYER_Z, fn: () => this._drawCrew(ctx) });
    drawables.sort((a, b) => b.z - a.z);
    for (const d of drawables) d.fn();

    // Particles (foreground)
    for (const p of this.particles) {
      ctx.globalAlpha = clamp(p.life * 2, 0, 1);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Floating big numbers (in screen space)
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
    const W = this.world.W, H = this.world.H;
    const horizon = this.world.horizonY;
    const ground = this.world.groundY;

    // Bridge surface (trapezoid from horizon to ground)
    const farL = this._project(-ROAD_HALF, FAR_Z);
    const farR = this._project(ROAD_HALF, FAR_Z);
    const nearL = this._project(-ROAD_HALF, 0);
    const nearR = this._project(ROAD_HALF, 0);

    // road body
    const roadGrad = ctx.createLinearGradient(0, horizon, 0, ground);
    roadGrad.addColorStop(0, '#6b4423');
    roadGrad.addColorStop(1, '#8a5a1c');
    ctx.fillStyle = roadGrad;
    ctx.beginPath();
    ctx.moveTo(farL.x, farL.y);
    ctx.lineTo(farR.x, farR.y);
    ctx.lineTo(nearR.x, nearR.y);
    ctx.lineTo(nearL.x, nearL.y);
    ctx.closePath();
    ctx.fill();

    // plank stripes — animated lines crossing the road
    ctx.strokeStyle = 'rgba(40,20,10,0.55)';
    ctx.lineWidth = 1.5;
    const plankSpacing = 2.0;
    const phase = this.distance % plankSpacing;
    for (let z = FAR_Z; z >= 0; z -= plankSpacing) {
      const zz = z - phase;
      if (zz < 0) continue;
      const a = this._project(-ROAD_HALF, zz);
      const b = this._project(ROAD_HALF, zz);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Side rails (red support cables)
    this._drawRail(ctx, -ROAD_HALF, '#c43b2a');
    this._drawRail(ctx, ROAD_HALF, '#c43b2a');

    // Vertical support posts at intervals (animated forward)
    const postSpacing = 8;
    const postPhase = this.distance % postSpacing;
    for (let z = FAR_Z; z >= 0; z -= postSpacing) {
      const zz = z - postPhase;
      if (zz < 0.5) continue;
      this._drawPost(ctx, -ROAD_HALF, zz);
      this._drawPost(ctx, ROAD_HALF, zz);
    }

    // Center dashed line
    ctx.strokeStyle = 'rgba(246,200,96,0.6)';
    ctx.lineWidth = 2;
    const dashSp = 1.4;
    const dashPhase = this.distance % (dashSp * 2);
    for (let z = FAR_Z; z >= 0; z -= dashSp * 2) {
      const zz = z - dashPhase;
      if (zz < 0) continue;
      const a = this._project(0, zz);
      const b = this._project(0, zz + dashSp);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }

  _drawRail(ctx, side, color) {
    // a vertical "wall" along the side of the road
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    // top edge
    const segments = 24;
    ctx.beginPath();
    for (let i = 0; i <= segments; i++) {
      const z = (i / segments) * FAR_Z;
      const p = this._project(side, z);
      const yTop = p.y - 22 * p.scale;
      if (i === 0) ctx.moveTo(p.x, yTop); else ctx.lineTo(p.x, yTop);
    }
    ctx.stroke();
    // bottom edge
    ctx.beginPath();
    for (let i = 0; i <= segments; i++) {
      const z = (i / segments) * FAR_Z;
      const p = this._project(side, z);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }

  _drawPost(ctx, side, z) {
    const p = this._project(side, z);
    const h = 60 * p.scale + 8;
    ctx.fillStyle = '#c43b2a';
    ctx.fillRect(p.x - 2 * p.scale - 1, p.y - h, 4 * p.scale + 2, h);
    // suspension cable (decorative arc)
    if (z > 4) {
      ctx.strokeStyle = 'rgba(196,59,42,0.6)';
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
    // left half panel
    this._drawGatePanel(ctx, lProj, midProj, gateH, g.left);
    // right half panel
    this._drawGatePanel(ctx, midProj, rProj, gateH, g.right);

    // posts
    ctx.fillStyle = '#1a2a40';
    ctx.fillRect(lProj.x - postW/2, lProj.y - gateH, postW, gateH);
    ctx.fillRect(rProj.x - postW/2, rProj.y - gateH, postW, gateH);
    ctx.fillRect(midProj.x - postW/2, midProj.y - gateH, postW, gateH);
    // post caps
    ctx.fillStyle = '#5ec8ff';
    ctx.fillRect(lProj.x - postW/2, lProj.y - gateH, postW, 6);
    ctx.fillRect(rProj.x - postW/2, rProj.y - gateH, postW, 6);
    ctx.fillRect(midProj.x - postW/2, midProj.y - gateH, postW, 6);
  }

  _drawGatePanel(ctx, leftProj, rightProj, gateH, side) {
    const x1 = leftProj.x, x2 = rightProj.x;
    const y1 = leftProj.y - gateH;
    const y2 = leftProj.y;
    // panel — translucent colored
    const isAdd = side.kind === 'add';
    const grad = ctx.createLinearGradient(0, y1, 0, y2);
    if (isAdd) {
      grad.addColorStop(0, 'rgba(94,200,255,0.85)');
      grad.addColorStop(1, 'rgba(40,130,200,0.55)');
    } else {
      grad.addColorStop(0, 'rgba(255,94,108,0.85)');
      grad.addColorStop(1, 'rgba(200,40,60,0.55)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(x1, y1, x2 - x1, gateH);
    // top trim
    ctx.fillStyle = isAdd ? '#cfeeff' : '#ffd2d6';
    ctx.fillRect(x1, y1, x2 - x1, 5);
    // big text
    const txt = `${side.val > 0 ? '+' : ''}${side.val}`;
    const fontSize = Math.max(18, 70 * leftProj.scale);
    ctx.font = `900 ${fontSize}px "Cinzel", serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = Math.max(2, 5 * leftProj.scale);
    ctx.strokeStyle = '#0c1a2a';
    const tx = (x1 + x2) / 2;
    const ty = (y1 + y2) / 2 + fontSize * 0.35;
    ctx.strokeText(txt, tx, ty);
    ctx.fillStyle = '#fff';
    ctx.fillText(txt, tx, ty);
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
    // draw all crew members + the player (captain) centered
    const baseX = this.player.x;
    const baseZ = this.player.z;
    // sort crew by their z offset so closer ones overlap further
    const all = this.crew.map((c, i) => ({
      ox: c.ox + Math.sin(c.jitterT) * 0.02,
      oz: c.oz + Math.sin(c.jitterT * 0.7) * 0.04,
      isCaptain: i === 0,
      idx: i,
    }));
    all.sort((a, b) => b.oz - a.oz); // far first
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
    // shadow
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

    // coat
    const coatColor = captain ? '#7a221d' : (idx % 3 === 0 ? '#a8302b' : (idx % 3 === 1 ? '#5a3a10' : '#2a4a3a'));
    ctx.fillStyle = coatColor;
    ctx.fillRect(x - bodyW/2, top + headR * 1.6, bodyW, bodyH - headR * 1.6 - bodyH * 0.32);
    // gold trim for captain
    if (captain) {
      ctx.fillStyle = '#f6c860';
      ctx.fillRect(x - bodyW/2, top + headR * 1.6, bodyW, 2 * s);
      ctx.fillRect(x - bodyW/2, top + bodyH * 0.55, bodyW, 2 * s);
    }
    // belt
    ctx.fillStyle = '#2a1a08';
    ctx.fillRect(x - bodyW/2, top + bodyH * 0.62, bodyW, 4 * s);
    ctx.fillStyle = '#f6c860';
    ctx.fillRect(x - 3*s, top + bodyH * 0.62, 6 * s, 4 * s);

    // head
    ctx.fillStyle = '#e8c39a';
    ctx.beginPath();
    ctx.arc(x, top + headR, headR, 0, Math.PI * 2);
    ctx.fill();

    // beard / mouth
    ctx.fillStyle = '#1a1208';
    ctx.fillRect(x - headR * 0.6, top + headR * 1.1, headR * 1.2, headR * 0.5);

    // hat (tricorn)
    ctx.fillStyle = '#0d0a05';
    ctx.beginPath();
    ctx.moveTo(x - headR * 1.4, top + headR * 0.4);
    ctx.lineTo(x + headR * 1.4, top + headR * 0.4);
    ctx.lineTo(x + headR * 0.9, top - headR * 0.6);
    ctx.lineTo(x - headR * 0.9, top - headR * 0.6);
    ctx.closePath();
    ctx.fill();
    // hat trim (gold for captain)
    ctx.fillStyle = captain ? '#f6c860' : '#3a2a1a';
    ctx.fillRect(x - headR * 1.2, top + headR * 0.3, headR * 2.4, 1.8 * s);

    // skull badge for captain
    if (captain && s > 0.18) {
      ctx.fillStyle = '#f4e8c1';
      ctx.beginPath();
      ctx.arc(x, top - headR * 0.05, 3 * s, 0, Math.PI*2);
      ctx.fill();
    }

    // gun (pistol)
    if (s > 0.18) {
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(x + bodyW/2, top + bodyH * 0.4, 6 * s, 6 * s);
      ctx.fillStyle = '#c8923a';
      ctx.fillRect(x + bodyW/2 + 4 * s, top + bodyH * 0.4 - 1 * s, 10 * s, 3 * s);
      // muzzle flicker occasionally
      if ((this.tFrame + idx * 7) % 14 === 0) {
        ctx.fillStyle = '#ffd24a';
        ctx.beginPath(); ctx.arc(x + bodyW/2 + 16 * s, top + bodyH * 0.4 + 0.5 * s, 4 * s, 0, Math.PI*2); ctx.fill();
      }
    }
  }

  _drawEnemyGroup(ctx, eg) {
    if (eg.z > FAR_Z || eg.z < -2) return;
    // draw up to eg.count enemies using their scattered offsets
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
    // group count badge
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
    const s = proj.scale;
    const x = proj.x, y = proj.y;
    const bodyH = 64 * s, bodyW = 28 * s, headR = 10 * s;
    const top = y - bodyH;
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y - 1, 16 * s, 4 * s, 0, 0, Math.PI*2); ctx.fill();
    // legs
    ctx.fillStyle = '#e8e0c8';
    ctx.fillRect(x - bodyW/2 + 2, y - bodyH * 0.32, 5 * s, bodyH * 0.32);
    ctx.fillRect(x + bodyW/2 - 7 * s, y - bodyH * 0.32, 5 * s, bodyH * 0.32);
    // robe
    ctx.fillStyle = '#2a2a3a';
    ctx.fillRect(x - bodyW/2, top + headR * 1.8, bodyW, bodyH - headR * 1.8 - bodyH * 0.32);
    // rib bones
    ctx.fillStyle = '#e8e0c8';
    ctx.fillRect(x - bodyW/2 + 3*s, top + headR * 2, 2*s, bodyH * 0.4);
    ctx.fillRect(x + bodyW/2 - 5*s, top + headR * 2, 2*s, bodyH * 0.4);
    // skull
    ctx.fillStyle = '#f4e8c1';
    ctx.beginPath(); ctx.arc(x, top + headR, headR, 0, Math.PI*2); ctx.fill();
    // eyes
    ctx.fillStyle = '#000';
    ctx.fillRect(x - headR * 0.5, top + headR * 0.8, 2.5*s, 3*s);
    ctx.fillRect(x + headR * 0.1, top + headR * 0.8, 2.5*s, 3*s);
    // bandana (red helmet vibe)
    ctx.fillStyle = '#c43b2a';
    ctx.fillRect(x - headR, top + headR * 0.2, headR * 2, headR * 0.6);
  }
}
