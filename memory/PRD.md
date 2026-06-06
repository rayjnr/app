# Pirate Crew Runner — PRD

## Original Problem Statement
> https://8090e7ce-c043-4d15-b740-c23deb6930e1-00-1w18yrh7sd3xt.janeway.replit.dev/
> "build this game make better add guns"
> Follow-up: "make game more like this action, and use touch controls" (with a Count-Masters style reference image — bridge, gates, crowd vs crowd)

## Vision
A polished pirate-themed "Crowd Runner" game: lead a single captain across an endless red-rope bridge, recruit pirates through blue gates, dodge red gates, head-on clash with skeleton war bands, all in a faux-3D perspective with sunset atmosphere.

## Current Build (2026-02)
### Engine
- `/app/frontend/src/game/CrowdRunner.js` — single-file canvas engine
- Faux-3D perspective projection (`project(x, z) -> {x, y, scale}`)
- Animated bridge planks, red rails + suspension posts, parallax sun/sea
- Depth-sorted entity rendering

### Gameplay
- Player starts as 1 captain, grows crew via gates
- Blue gates `+N`, red gates `-N`, paired left/right
- Skeleton bands at varying counts — 1-for-1 attrition battle
- Coin trails for score
- Score = distance·2 + kills·10 + coins·5 + crew·15
- Game over when crew hits 0
- Increasing speed with distance

### Controls
- Mouse / touch drag horizontally
- Keyboard A/D or arrow keys
- P/Esc to pause

### UI
- Main menu (Pirate Crew Runner title, Rules of the Run, Articles of Engagement, Captain's Ledger)
- HUD overlay (crew count cyan, score, distance, coins, kills, speed, pause)
- Pause overlay ("Becalmed")
- Game over with stats grid + ledger submission

### Backend
- FastAPI + MongoDB
- `POST /api/scores`, `GET /api/scores?limit=N`, `GET /api/scores/rank/{score}`

## Architecture
- Frontend: React 19 + Tailwind + shadcn (overlays), single Canvas2D engine
- Backend: FastAPI + Motor
- Fonts: Pirata One (display), Cinzel (subhead), DM Sans (body)
- Palette: deep navy `#0b1623`, sunset orange `#d57a3a`, brass `#f6c860`, parchment `#efd9a3`, blood `#a8302b`, gate blue `#5ec8ff`, gate red `#ff5e6c`

## Backlog
- **P1**: Boss skeleton kraken every 500m
- **P1**: Power-ups (shield gate, magnet, double crew)
- **P1**: SFX (gate whoosh, coin chime, battle clash)
- **P2**: Multiplier gates (×2)
- **P2**: Bridge biomes (storm, night, dawn)
- **P2**: Unlockable captains with passive perks
- **P2**: Daily seeded run

## Test Credentials
No auth. Leaderboard accepts any captain name (1–16 chars).
