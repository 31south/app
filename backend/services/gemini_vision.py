"""Gemini Vision service for SentinelGuard.
Analyzes camera frames to detect persons, vehicles, license plates, and classify events.
"""
import os
import json
import re
import base64
import uuid
import logging
from typing import Optional

from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent

logger = logging.getLogger(__name__)

GEMINI_KEY = os.environ.get("GEMINI_API_KEY", "")
GEMINI_MODEL = "gemini-2.5-flash"

# Mode-specific analysis prompts
PROMPT_PASSIVE = """You are a calm home-security observer in PASSIVE mode.
Analyze this frame and return a STRICT JSON object only (no markdown, no prose).

Detect any people and vehicles. Keep it brief. Schema:
{
  "persons": [
    {"name": "<if recognizable / else 'Unknown person'>", "appearance": "<one short phrase>"}
  ],
  "vehicles": [
    {"description": "<color + body type, e.g. 'silver sedan'>"}
  ],
  "event_type": "<one of: normal, person_detected, vehicle_detected, motion, empty>",
  "summary": "<one short sentence>"
}
If nothing notable, return empty arrays and event_type 'empty'."""

PROMPT_ENHANCED = """You are an alert home-security analyst in ENHANCED (away) mode.
Analyze this frame and return a STRICT JSON object only (no markdown, no prose).

For each person: identify them by visible appearance details.
For each vehicle: read the license plate if visible.
Classify the overall event into one of: loiter, delivery, suspicious, normal, person_detected, vehicle_detected, motion, empty.

Schema:
{
  "persons": [
    {
      "name": "<best guess or 'Unknown person'>",
      "appearance": "<detailed: clothing, height, hair, accessories>",
      "behavior": "<what they appear to be doing>"
    }
  ],
  "vehicles": [
    {
      "plate": "<read from image, or null>",
      "make": "<best guess>",
      "model": "<best guess>",
      "color": "<color>",
      "body_type": "<sedan/suv/truck/van/etc>"
    }
  ],
  "event_type": "<see list above>",
  "severity": "<low|medium|high>",
  "summary": "<one detailed sentence>"
}"""

PROMPT_LOCKDOWN = """You are a high-alert home-security analyst in LOCKDOWN mode.
Treat all activity as potentially hostile. Analyze this frame and return STRICT JSON only.

Schema:
{
  "persons": [
    {
      "name": "<or 'Unknown intruder'>",
      "appearance": "<full detail: clothing, height, hair, build, accessories, distinguishing marks>",
      "behavior": "<detailed action description>",
      "threat_level": "<low|medium|high|critical>"
    }
  ],
  "vehicles": [
    {
      "plate": "<read from image, or null>",
      "make": "<>",
      "model": "<>",
      "color": "<>",
      "body_type": "<>",
      "threat_level": "<low|medium|high|critical>"
    }
  ],
  "event_type": "<loiter|delivery|suspicious|intrusion|trespass|normal|motion|empty>",
  "severity": "<low|medium|high|critical>",
  "alarm_recommended": <true|false>,
  "authorities_recommended": <true|false>,
  "summary": "<one detailed sentence>"
}"""


def _prompt_for_mode(mode: str) -> str:
    if mode == "lockdown":
        return PROMPT_LOCKDOWN
    if mode == "enhanced":
        return PROMPT_ENHANCED
    return PROMPT_PASSIVE


def _extract_json(text: str) -> dict:
    """Extract a JSON object from a model response that may contain extra prose."""
    if not text:
        return {}
    # Try direct parse first
    try:
        return json.loads(text)
    except Exception:
        pass
    # Strip markdown fences
    cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip(), flags=re.MULTILINE)
    try:
        return json.loads(cleaned)
    except Exception:
        pass
    # Find first {...} block
    match = re.search(r"\{[\s\S]*\}", text)
    if match:
        try:
            return json.loads(match.group(0))
        except Exception:
            pass
    return {"raw": text}


async def analyze_frame(image_base64: str, mode: str = "passive") -> dict:
    """Analyze a single base64-encoded image frame with Gemini Vision.

    Returns a dict with keys: persons, vehicles, event_type, severity, summary.
    """
    key = os.environ.get("GEMINI_API_KEY", "") or GEMINI_KEY
    if not key:
        raise RuntimeError("GEMINI_API_KEY is not configured")

    # Strip data URL prefix if present
    if image_base64.startswith("data:"):
        image_base64 = image_base64.split(",", 1)[-1]

    session_id = f"sentinel-{uuid.uuid4().hex[:12]}"
    chat = LlmChat(
        api_key=key,
        session_id=session_id,
        system_message="You are a precise security camera vision analyst. Always reply with valid JSON only.",
    ).with_model("gemini", GEMINI_MODEL)

    prompt = _prompt_for_mode(mode)
    image = ImageContent(image_base64=image_base64)
    user_msg = UserMessage(text=prompt, file_contents=[image])

    response = await chat.send_message(user_msg)
    parsed = _extract_json(response if isinstance(response, str) else str(response))

    # Normalize shape
    parsed.setdefault("persons", [])
    parsed.setdefault("vehicles", [])
    parsed.setdefault("event_type", "empty")
    parsed.setdefault("severity", "low")
    parsed.setdefault("summary", "")
    if mode == "lockdown":
        parsed.setdefault("alarm_recommended", False)
        parsed.setdefault("authorities_recommended", False)

    return parsed
