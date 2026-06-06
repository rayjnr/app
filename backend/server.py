from fastapi import FastAPI, APIRouter, HTTPException, Request
from fastapi.responses import Response, HTMLResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import base64
import logging
import html
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")


class HighScore(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    score: int
    distance: int
    kills: int
    coins: int
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class HighScoreCreate(BaseModel):
    name: str = Field(min_length=1, max_length=16)
    score: int = Field(ge=0)
    distance: int = Field(ge=0)
    kills: int = Field(ge=0)
    coins: int = Field(ge=0)
    card_image_b64: Optional[str] = None  # optional base64 PNG (with or without data URL prefix)


@api_router.get("/")
async def root() -> dict[str, str]:
    return {"message": "Captnhack Attack API"}


@api_router.post("/scores", response_model=HighScore)
async def submit_score(payload: HighScoreCreate) -> HighScore:
    obj = HighScore(**payload.model_dump(exclude={"card_image_b64"}))
    doc = obj.model_dump()
    doc['timestamp'] = doc['timestamp'].isoformat()
    if payload.card_image_b64:
        raw = payload.card_image_b64
        # strip data url prefix if present, cap size to keep mongo lean
        if raw.startswith('data:image/png;base64,'):
            raw = raw[len('data:image/png;base64,'):]
        if len(raw) < 900_000:
            doc['card_image_b64'] = raw
    await db.high_scores.insert_one(doc)
    return obj


@api_router.get("/scores", response_model=List[HighScore])
async def get_scores(limit: int = 10) -> List[HighScore]:
    cursor = db.high_scores.find({}, {"_id": 0, "card_image_b64": 0}).sort("score", -1).limit(min(limit, 50))
    rows = await cursor.to_list(50)
    for r in rows:
        if isinstance(r.get('timestamp'), str):
            r['timestamp'] = datetime.fromisoformat(r['timestamp'])
    return rows


@api_router.get("/scores/rank/{score}")
async def get_rank(score: int) -> dict[str, int]:
    higher = await db.high_scores.count_documents({"score": {"$gt": score}})
    total = await db.high_scores.count_documents({})
    return {"rank": higher + 1, "total": total + 1}


@api_router.get("/scores/{score_id}/card.png")
async def get_card_png(score_id: str) -> Response:
    doc = await db.high_scores.find_one({"id": score_id}, {"_id": 0, "card_image_b64": 1})
    if not doc or not doc.get('card_image_b64'):
        raise HTTPException(404, "Card not found")
    png_bytes: bytes = b''
    try:
        png_bytes = base64.b64decode(doc['card_image_b64'])
    except Exception as exc:
        raise HTTPException(500, "Corrupt card data") from exc
    return Response(content=png_bytes, media_type='image/png', headers={'Cache-Control': 'public, max-age=86400'})


@api_router.get("/r/{score_id}")
async def share_landing(score_id: str, request: Request) -> HTMLResponse:
    """HTML landing page with OG meta — when pasted in Discord/Twitter/iMessage the unfurled preview
    shows the player's run card. Real users get redirected to the game.
    """
    doc = await db.high_scores.find_one({"id": score_id}, {"_id": 0, "card_image_b64": 0})
    base = str(request.base_url).rstrip('/')
    game_url = base.rsplit('/api', 1)[0] if '/api' in base else base
    if not doc:
        # unknown id — bounce to game
        return HTMLResponse(
            f'<!doctype html><meta http-equiv="refresh" content="0; url={game_url}/">',
            status_code=302,
            headers={'Location': f'{game_url}/'},
        )
    has_card = await db.high_scores.find_one({"id": score_id, "card_image_b64": {"$exists": True}}, {"_id": 0, "id": 1})
    img_url = f'{base}/api/scores/{score_id}/card.png' if has_card else f'{game_url}/images/splash.png'
    name = html.escape(doc.get('name', 'Captain'))
    score = doc.get('score', 0)
    distance = doc.get('distance', 0)
    kills = doc.get('kills', 0)
    title = f"{name} — {score:,} doubloons in Captnhack Attack"
    desc = f"{name} pillaged {score:,} doubloons across {distance}m and slew {kills} skeletons. Out-plunder this captain."
    html_doc = f"""<!doctype html>
<html lang=\"en\">
<head>
<meta charset=\"utf-8\">
<title>{title}</title>
<meta name=\"description\" content=\"{desc}\">
<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">
<meta property=\"og:title\" content=\"{title}\">
<meta property=\"og:description\" content=\"{desc}\">
<meta property=\"og:image\" content=\"{img_url}\">
<meta property=\"og:image:width\" content=\"1200\">
<meta property=\"og:image:height\" content=\"630\">
<meta property=\"og:url\" content=\"{base}/api/r/{score_id}\">
<meta property=\"og:type\" content=\"website\">
<meta name=\"twitter:card\" content=\"summary_large_image\">
<meta name=\"twitter:title\" content=\"{title}\">
<meta name=\"twitter:description\" content=\"{desc}\">
<meta name=\"twitter:image\" content=\"{img_url}\">
<meta http-equiv=\"refresh\" content=\"0; url={game_url}/\">
<style>body{{background:#0b1623;color:#f4e8c1;font-family:system-ui;text-align:center;padding:60px}}img{{max-width:560px;border-radius:8px;box-shadow:0 12px 40px rgba(0,0,0,.5)}}a{{color:#f6c860}}</style>
</head>
<body>
<h1>⚓ Captnhack Attack</h1>
<p>Opening the game…</p>
<a href=\"{game_url}/\"><img src=\"{img_url}\" alt=\"{name}'s run\"></a>
<p><a href=\"{game_url}/\">Continue to the game →</a></p>
</body>
</html>"""
    return HTMLResponse(html_doc)


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO,
                    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


@app.on_event("shutdown")
async def shutdown_db_client() -> None:
    client.close()
