# Pirate Crew Runner — PRD

## Original Problem Statement
> https://8090e7ce-c043-4d15-b740-c23deb6930e1-00-1w18yrh7sd3xt.janeway.replit.dev/
> "build this game make better add guns"
> Follow-up: "make game more like this action, and use touch controls" (with a Count-Masters style reference image — bridge, gates, crowd vs crowd)

## Vision
A polished pirate-themed crowd runner ("Captnhack Attack"): lead a single captain across an endless red-rope bridge, recruit pirates through blue gates, dodge red gates, head-on clash with skeleton war bands, dodge boss cannons, and survive the Sea-Witch's summoning waves.

## Current Build (2026-02 — branded Captnhack Attack)
### Branding
- Title: **CAPTNHACK ATTACK** (pink + brass gradient)
- Splash artwork: `/public/images/splash.png` (Captain Hack with crowd)
- Used on menu header & game-over card
- Tagline: "Plunder · Pillage · Persist"

## What's Implemented (2026-02)
### Engine
- `/app/frontend/src/game/CrowdRunner.js` — single-file canvas engine
- Faux-3D perspective projection
- Animated bridge planks + suspension posts, parallax sun/sea, depth-sorted entities

### Gameplay
- Player starts as 1 captain, grows crew via gates
- **Gate types**: Blue (+N), Red (-N), Green ×2 / ×3 (multiply), Orange ×½ (halve), Shield, Magnet
- **Double-negative gates have a safe gap** in the middle — center up to thread through cleanly
- More enemies, less + bias (rebalanced spawn probabilities) — harder, sweatier runs
- Skeleton bands charge at the player; crew shoots back when FIRE held
- **Bosses**:
  - **Mk I @ 500 m**: cannon-equipped. Each hit costs **−10 crew**. No +crew reward on kill — just 500 score + coin shower.
  - **Mk II @ 1000 m+**: cannon + sweeping tentacle (red telegraph then 0.9 s sweep, −4 to −6 crew on hit)
  - **Mk III Sea-Witch @ 1500 m+**: green-skull witch with pulsing summon aura — periodically summons **skeleton waves** in front of her on top of the cannon and tentacle attacks
- Coin trails
- Score = distance·2 + kills·10 + coins·5 + crew·15 + bosses·500
- Game over when crew hits 0

### Share-your-Run Card
- Game over screen has a **"Generate Share Card"** button that draws a 1200×630 PNG into an offscreen canvas (`/utils/shareCard.js`)
- Card includes: captain name (red), score (brass), distance/slain/coins/crew/bosses stat strip, biome chip, logo medallion, "CAN YOU OUT-PLUNDER THIS?" footer, sunset/bridge background, grain texture
- **Download PNG** button saves the file locally; **Copy Brag + Link** copies a tweet-ready message with `window.location.origin`

### Biomes (rotate every 350m)
- Sunset (default)
- Black Night (stars, moon, cyan accents)
- Stormwall (rain + thunder shake)
- Dawn Tide (pink/orange sky, lighter wood)

### SFX (Web Audio API, procedural)
- Gate positive (rising chime), gate negative (descending growl)
- Coin pickup (tinkle), crew musket shots (pop), boss hit (thump), boss death (boom)
- Power-up acquisition (triadic chime), death (low boom), thunder
- Mute toggle (M key or HUD button)

### Controls
- Mouse / touch drag horizontally to steer
- **Hold Space, click-and-hold, or tap the on-screen FIRE button to fire** (no auto-fire)
- Keyboard A/D or arrows
- P/Esc pause, M mute

### UI
- **App logo**: brass medallion with skull, red bandana, crossed muskets — used in menu & game-over card
- Main menu with 8-row "Rules of the Run" panel + tagline "Plunder · Pillage · Persist"
- HUD: crew (cyan), score, distance, coins, kills, speed, bosses defeated, shield/magnet timer chips, biome chip, mute/pause buttons
- **Glowing red FIRE button** (bottom-right) for hold-to-fire
- **Boss HP bar** appears top-center when boss is active
- Pause / game-over / leaderboard intact

### Audio
- **Theme music** (`/audio/theme.mp3`, sourced from user's Google Drive) — auto-plays during gameplay, fades on pause/menu
- Procedural SFX (Web Audio API): gate chimes, coin tinkle, musket pop, boss hits, thunder during storm
- Single M-key mutes everything

### Skeleton AI
- Skeletons no longer wait — each band charges toward the player with its own speed (scales with distance)
- Slight lateral drift toward player's lane for a swarming feel

### Backend
- FastAPI + MongoDB
- `POST /api/scores`, `GET /api/scores?limit=N`, `GET /api/scores/rank/{score}`

## Architecture
- Frontend: React 19 + Tailwind + shadcn (overlays), single Canvas2D engine
- Backend: FastAPI + Motor
- Fonts: Pirata One (display), Cinzel (subhead), DM Sans (body)
- Palette: deep navy `#0b1623`, sunset orange `#d57a3a`, brass `#f6c860`, parchment `#efd9a3`, blood `#a8302b`, gate blue `#5ec8ff`, gate red `#ff5e6c`

## Backlog
- **P2**: Unlockable captains with passive perks
- **P2**: Daily seeded run + global leaderboard tab

## Recent Changes (Feb 2026)
- **Crew hard cap: 50**. Added single-line clamp in `_setCrewCount`; covers all sources (gates, multipliers, restore peak, etc.). Verified set(9999) → 50.
- **Speed ramp slowed**: `distance/45` → `distance/140`.
- **No more enemy walls**: swarm size hard-capped at 70, multipliers cut massively (tier 0→1.2, tier 1→2.2, tier 2→3.5, tier 3+ ramps gently). Lateral spread tightened to ±0.55 so groups read as charging bands, not solid horizon lines.
- Verified via QA playtest (2026-02): tier 2 caps at ~63, tier 3+ at 70, no walls. Speeds at 500/1000/1500/2000m = 25.7/29.2/32.8/36.3.

## Test Credentials
No auth. Leaderboard accepts any captain name (1–16 chars).
