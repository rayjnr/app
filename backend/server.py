from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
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


@api_router.get("/")
async def root():
    return {"message": "Pirate Crew Runner API"}


@api_router.post("/scores", response_model=HighScore)
async def submit_score(payload: HighScoreCreate):
    obj = HighScore(**payload.model_dump())
    doc = obj.model_dump()
    doc['timestamp'] = doc['timestamp'].isoformat()
    await db.high_scores.insert_one(doc)
    return obj


@api_router.get("/scores", response_model=List[HighScore])
async def get_scores(limit: int = 10):
    cursor = db.high_scores.find({}, {"_id": 0}).sort("score", -1).limit(min(limit, 50))
    rows = await cursor.to_list(50)
    for r in rows:
        if isinstance(r.get('timestamp'), str):
            r['timestamp'] = datetime.fromisoformat(r['timestamp'])
    return rows


@api_router.get("/scores/rank/{score}")
async def get_rank(score: int):
    higher = await db.high_scores.count_documents({"score": {"$gt": score}})
    total = await db.high_scores.count_documents({})
    return {"rank": higher + 1, "total": total + 1}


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
async def shutdown_db_client():
    client.close()
