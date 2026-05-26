from fastapi import FastAPI, APIRouter, HTTPException, BackgroundTasks
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import math
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Literal
import uuid
from datetime import datetime, timezone, timedelta

# Project services
import sys
sys.path.append(str(Path(__file__).parent))
from services.gemini_vision import analyze_frame
from services.twilio_sms import send_sms, send_lockdown_alert

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

AUTHORITY_PHONE = os.environ.get('AUTHORITY_PHONE', '')

app = FastAPI(title="SentinelGuard API")
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


# ============================================================================
# Models
# ============================================================================

Mode = Literal["passive", "enhanced", "lockdown"]


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def iso(dt: datetime) -> str:
    return dt.replace(tzinfo=timezone.utc).isoformat() if dt.tzinfo is None else dt.isoformat()


class Settings(BaseModel):
    mode: Mode = "passive"
    auto_mode_switching: bool = True
    inside_mode: Mode = "passive"
    outside_mode: Mode = "enhanced"
    authority_phone: str = ""
    emergency_contacts: List[dict] = Field(default_factory=list)
    alarm_enabled: bool = True
    notifications_enabled: bool = True


class Camera(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    rtsp_url: str
    zone: str = "Default"
    active: bool = True
    last_snapshot: Optional[str] = None  # base64
    last_snapshot_at: Optional[str] = None
    created_at: str = Field(default_factory=lambda: iso(utc_now()))


class CameraCreate(BaseModel):
    name: str
    rtsp_url: str
    zone: str = "Default"


class CameraUpdate(BaseModel):
    name: Optional[str] = None
    rtsp_url: Optional[str] = None
    zone: Optional[str] = None
    active: Optional[bool] = None


class Profile(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    role: str = "known"  # family / friend / known / unknown / banned
    image_base64: Optional[str] = None
    notes: str = ""
    created_at: str = Field(default_factory=lambda: iso(utc_now()))


class ProfileCreate(BaseModel):
    name: str
    role: str = "known"
    image_base64: Optional[str] = None
    notes: str = ""


class Vehicle(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    plate: Optional[str] = None
    make: Optional[str] = None
    model: Optional[str] = None
    color: Optional[str] = None
    body_type: Optional[str] = None
    owner: Optional[str] = None
    last_seen: str = Field(default_factory=lambda: iso(utc_now()))
    sighting_count: int = 1


class GeofenceConfig(BaseModel):
    name: str = "Home"
    latitude: float
    longitude: float
    radius: float = 150.0  # meters
    active: bool = True


class GeofenceCheck(BaseModel):
    latitude: float
    longitude: float


class Event(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    camera_id: str
    camera_name: str = ""
    mode: Mode
    event_type: str = "normal"
    severity: str = "low"  # low/medium/high/critical
    summary: str = ""
    persons: List[dict] = Field(default_factory=list)
    vehicles: List[dict] = Field(default_factory=list)
    clip_base64: Optional[str] = None  # snapshot
    timestamp: str = Field(default_factory=lambda: iso(utc_now()))
    expires_at: Optional[str] = None
    alarm_triggered: bool = False
    sms_dispatched: bool = False


class AnalyzeRequest(BaseModel):
    image_base64: str
    mode: Optional[Mode] = None  # if None, uses current setting


class ModeChange(BaseModel):
    mode: Mode
    source: str = "manual"  # manual | geofence


class LockdownTrigger(BaseModel):
    camera_id: Optional[str] = None
    reason: str = "Manual panic button"
    location: Optional[dict] = None


class SMSTest(BaseModel):
    to: str
    body: str = "SentinelGuard test message."


# ============================================================================
# Helpers
# ============================================================================

SETTINGS_DOC_ID = "_singleton"
GEOFENCE_DOC_ID = "_home"


async def get_settings_doc() -> dict:
    doc = await db.settings.find_one({"_id": SETTINGS_DOC_ID})
    if not doc:
        s = Settings().model_dump()
        s["_id"] = SETTINGS_DOC_ID
        s["authority_phone"] = AUTHORITY_PHONE
        await db.settings.insert_one(s)
        doc = s
    doc.pop("_id", None)
    return doc


async def save_settings_doc(data: dict) -> dict:
    data = {k: v for k, v in data.items() if k != "_id"}
    await db.settings.update_one(
        {"_id": SETTINGS_DOC_ID}, {"$set": data}, upsert=True
    )
    return await get_settings_doc()


def clip_expiry_for_mode(mode: str) -> Optional[datetime]:
    if mode == "passive":
        return utc_now() + timedelta(hours=6)
    return None  # enhanced/lockdown: kept indefinitely


def haversine_meters(lat1, lon1, lat2, lon2) -> float:
    R = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlmb = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlmb / 2) ** 2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return R * c


# ============================================================================
# Routes
# ============================================================================

@api_router.get("/")
async def root():
    return {"name": "SentinelGuard API", "status": "online", "time": iso(utc_now())}


@api_router.get("/health")
async def health():
    try:
        await db.command("ping")
        return {"status": "ok", "db": "ok"}
    except Exception as e:
        return {"status": "degraded", "db": "error", "error": str(e)}


# ---------- Settings ----------

@api_router.get("/settings")
async def get_settings():
    return await get_settings_doc()


@api_router.put("/settings")
async def update_settings(updates: dict):
    cur = await get_settings_doc()
    cur.update(updates)
    return await save_settings_doc(cur)


# ---------- Mode ----------

@api_router.put("/mode")
async def change_mode(payload: ModeChange):
    cur = await get_settings_doc()
    prev = cur.get("mode")
    cur["mode"] = payload.mode
    await save_settings_doc(cur)
    await db.mode_history.insert_one({
        "id": str(uuid.uuid4()),
        "from_mode": prev,
        "to_mode": payload.mode,
        "source": payload.source,
        "timestamp": iso(utc_now()),
    })
    return {"mode": payload.mode, "previous": prev, "source": payload.source}


@api_router.get("/mode/history")
async def mode_history(limit: int = 50):
    docs = await db.mode_history.find({}, {"_id": 0}).sort("timestamp", -1).to_list(limit)
    return docs


# ---------- Cameras ----------

@api_router.get("/cameras")
async def list_cameras():
    docs = await db.cameras.find({}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return docs


@api_router.post("/cameras")
async def create_camera(payload: CameraCreate):
    cam = Camera(**payload.model_dump())
    await db.cameras.insert_one(cam.model_dump())
    return cam.model_dump()


@api_router.get("/cameras/{cam_id}")
async def get_camera(cam_id: str):
    doc = await db.cameras.find_one({"id": cam_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Camera not found")
    return doc


@api_router.put("/cameras/{cam_id}")
async def update_camera(cam_id: str, payload: CameraUpdate):
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not updates:
        return await get_camera(cam_id)
    res = await db.cameras.update_one({"id": cam_id}, {"$set": updates})
    if res.matched_count == 0:
        raise HTTPException(404, "Camera not found")
    return await get_camera(cam_id)


@api_router.delete("/cameras/{cam_id}")
async def delete_camera(cam_id: str):
    await db.cameras.delete_one({"id": cam_id})
    return {"deleted": cam_id}


# ---------- Frame analysis + Event creation ----------

@api_router.post("/cameras/{cam_id}/analyze")
async def analyze_camera_frame(cam_id: str, payload: AnalyzeRequest, background: BackgroundTasks):
    cam = await db.cameras.find_one({"id": cam_id}, {"_id": 0})
    if not cam:
        raise HTTPException(404, "Camera not found")

    settings = await get_settings_doc()
    mode = payload.mode or settings.get("mode", "passive")

    # Run AI analysis
    try:
        analysis = await analyze_frame(payload.image_base64, mode=mode)
    except Exception as e:
        logger.exception("analyze_frame failed")
        raise HTTPException(500, f"Vision analysis failed: {e}")

    # Update camera last snapshot
    snapshot = payload.image_base64
    if snapshot.startswith("data:"):
        snapshot = snapshot.split(",", 1)[-1]
    await db.cameras.update_one(
        {"id": cam_id},
        {"$set": {"last_snapshot": snapshot, "last_snapshot_at": iso(utc_now())}},
    )

    # Build event
    persons = analysis.get("persons", []) or []
    vehicles = analysis.get("vehicles", []) or []
    event_type = analysis.get("event_type", "empty")
    severity = analysis.get("severity", "low")
    summary = analysis.get("summary", "")

    # Strip detailed identity fields for passive mode (only names + rough vehicle desc)
    if mode == "passive":
        persons = [{"name": p.get("name") or "Unknown person",
                    "appearance": p.get("appearance", "")} for p in persons]
        vehicles = [{"description": v.get("description")
                     or " ".join(filter(None, [v.get("color"), v.get("body_type")])).strip()
                     or "vehicle"} for v in vehicles]

    expires_dt = clip_expiry_for_mode(mode)
    event = Event(
        camera_id=cam_id,
        camera_name=cam.get("name", ""),
        mode=mode,
        event_type=event_type,
        severity=severity,
        summary=summary,
        persons=persons,
        vehicles=vehicles,
        clip_base64=snapshot,
        expires_at=iso(expires_dt) if expires_dt else None,
    )

    # Update vehicle registry (only when plate is known)
    for v in vehicles:
        plate = v.get("plate") if isinstance(v, dict) else None
        if plate:
            existing = await db.vehicles.find_one({"plate": plate}, {"_id": 0})
            if existing:
                await db.vehicles.update_one(
                    {"plate": plate},
                    {"$set": {"last_seen": iso(utc_now()),
                              "color": v.get("color") or existing.get("color"),
                              "make": v.get("make") or existing.get("make"),
                              "model": v.get("model") or existing.get("model"),
                              "body_type": v.get("body_type") or existing.get("body_type")},
                     "$inc": {"sighting_count": 1}},
                )
            else:
                veh = Vehicle(
                    plate=plate,
                    make=v.get("make"),
                    model=v.get("model"),
                    color=v.get("color"),
                    body_type=v.get("body_type"),
                )
                await db.vehicles.insert_one(veh.model_dump())

    # Lockdown alert dispatch
    if mode == "lockdown" and analysis.get("authorities_recommended"):
        contacts = settings.get("emergency_contacts", [])
        authority = settings.get("authority_phone") or AUTHORITY_PHONE
        background.add_task(
            send_lockdown_alert,
            authority,
            contacts,
            cam.get("name", "Camera"),
            summary or event.event_type,
            None,
        )
        event.sms_dispatched = True
        event.alarm_triggered = bool(analysis.get("alarm_recommended"))

    await db.events.insert_one(event.model_dump())

    return {"event": event.model_dump(), "analysis": analysis}


# ---------- Events ----------

@api_router.get("/events")
async def list_events(limit: int = 100, camera_id: Optional[str] = None,
                      mode: Optional[str] = None, severity: Optional[str] = None):
    q: dict = {}
    if camera_id:
        q["camera_id"] = camera_id
    if mode:
        q["mode"] = mode
    if severity:
        q["severity"] = severity
    docs = await db.events.find(q, {"_id": 0, "clip_base64": 0}).sort("timestamp", -1).to_list(limit)
    return docs


@api_router.get("/events/{event_id}")
async def get_event(event_id: str):
    doc = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Event not found")
    return doc


@api_router.delete("/events/{event_id}")
async def delete_event(event_id: str):
    await db.events.delete_one({"id": event_id})
    return {"deleted": event_id}


@api_router.post("/events/cleanup")
async def cleanup_expired():
    """Flush expired clips (passive-mode events older than 6h)."""
    now_iso = iso(utc_now())
    res = await db.events.delete_many({"expires_at": {"$ne": None, "$lt": now_iso}})
    return {"deleted": res.deleted_count}


# ---------- Profiles ----------

@api_router.get("/profiles")
async def list_profiles():
    return await db.profiles.find({}, {"_id": 0}).sort("created_at", -1).to_list(200)


@api_router.post("/profiles")
async def create_profile(payload: ProfileCreate):
    p = Profile(**payload.model_dump())
    await db.profiles.insert_one(p.model_dump())
    return p.model_dump()


@api_router.delete("/profiles/{pid}")
async def delete_profile(pid: str):
    await db.profiles.delete_one({"id": pid})
    return {"deleted": pid}


# ---------- Vehicles ----------

@api_router.get("/vehicles")
async def list_vehicles():
    return await db.vehicles.find({}, {"_id": 0}).sort("last_seen", -1).to_list(200)


@api_router.delete("/vehicles/{vid}")
async def delete_vehicle(vid: str):
    await db.vehicles.delete_one({"id": vid})
    return {"deleted": vid}


# ---------- Geofence ----------

@api_router.get("/geofence")
async def get_geofence():
    doc = await db.geofence.find_one({"_id": GEOFENCE_DOC_ID})
    if not doc:
        return None
    doc.pop("_id", None)
    return doc


@api_router.put("/geofence")
async def set_geofence(payload: GeofenceConfig):
    data = payload.model_dump()
    data["_id"] = GEOFENCE_DOC_ID
    await db.geofence.update_one({"_id": GEOFENCE_DOC_ID}, {"$set": data}, upsert=True)
    out = data.copy()
    out.pop("_id", None)
    return out


@api_router.post("/geofence/check")
async def geofence_check(payload: GeofenceCheck):
    gf = await db.geofence.find_one({"_id": GEOFENCE_DOC_ID})
    if not gf:
        return {"configured": False, "inside": False, "distance_m": None}
    dist = haversine_meters(payload.latitude, payload.longitude,
                            gf["latitude"], gf["longitude"])
    inside = dist <= gf["radius"]

    # Auto mode switching
    settings = await get_settings_doc()
    auto_switched = None
    if settings.get("auto_mode_switching") and gf.get("active", True):
        target = settings.get("inside_mode" if inside else "outside_mode")
        if target and settings.get("mode") != target and settings.get("mode") != "lockdown":
            # Don't override lockdown automatically
            prev_mode = settings.get("mode")
            settings["mode"] = target
            await save_settings_doc(settings)
            await db.mode_history.insert_one({
                "id": str(uuid.uuid4()),
                "from_mode": prev_mode,
                "to_mode": target,
                "source": "geofence",
                "timestamp": iso(utc_now()),
            })
            auto_switched = target

    return {
        "configured": True,
        "inside": inside,
        "distance_m": round(dist, 1),
        "radius_m": gf["radius"],
        "auto_switched_to": auto_switched,
        "current_mode": (await get_settings_doc()).get("mode"),
    }


# ---------- Lockdown / SMS ----------

@api_router.post("/lockdown/trigger")
async def trigger_lockdown(payload: LockdownTrigger):
    settings = await get_settings_doc()
    prev_mode = settings.get("mode")
    # Force mode to lockdown
    settings["mode"] = "lockdown"
    await save_settings_doc(settings)
    await db.mode_history.insert_one({
        "id": str(uuid.uuid4()),
        "from_mode": prev_mode,
        "to_mode": "lockdown",
        "source": "panic",
        "timestamp": iso(utc_now()),
    })

    camera_name = "Manual trigger"
    if payload.camera_id:
        cam = await db.cameras.find_one({"id": payload.camera_id}, {"_id": 0})
        if cam:
            camera_name = cam.get("name", camera_name)

    contacts = settings.get("emergency_contacts", [])
    authority = settings.get("authority_phone") or AUTHORITY_PHONE
    result = send_lockdown_alert(authority, contacts, camera_name, payload.reason, payload.location)

    # Log event
    event = Event(
        camera_id=payload.camera_id or "manual",
        camera_name=camera_name,
        mode="lockdown",
        event_type="panic",
        severity="critical",
        summary=f"Lockdown triggered: {payload.reason}",
        alarm_triggered=True,
        sms_dispatched=True,
    )
    await db.events.insert_one(event.model_dump())

    return {"triggered": True, "sms": result, "event_id": event.id}


@api_router.post("/sms/test")
async def sms_test(payload: SMSTest):
    return send_sms(payload.to, payload.body)


# ============================================================================
# App wiring
# ============================================================================

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup():
    # Ensure settings + indexes exist
    await get_settings_doc()
    try:
        await db.events.create_index("timestamp")
        await db.events.create_index("camera_id")
        await db.cameras.create_index("id", unique=True)
        await db.profiles.create_index("id", unique=True)
        await db.vehicles.create_index("plate")
    except Exception:
        pass
    logger.info("SentinelGuard API ready.")


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
