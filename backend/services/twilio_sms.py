"""Twilio SMS service for SentinelGuard.
Uses API Key + Secret authentication (recommended over Auth Token).
"""
import os
import logging
from typing import Optional

from twilio.rest import Client

logger = logging.getLogger(__name__)


def _creds():
    return {
        "account_sid": os.environ.get("TWILIO_ACCOUNT_SID", ""),
        "auth_token": os.environ.get("TWILIO_AUTH_TOKEN", ""),
        "api_key_sid": os.environ.get("TWILIO_API_KEY_SID", ""),
        "api_key_secret": os.environ.get("TWILIO_API_KEY_SECRET", ""),
        "from_number": os.environ.get("TWILIO_FROM_NUMBER", ""),
    }


def _client() -> Optional[Client]:
    c = _creds()
    if not c["account_sid"]:
        return None
    # Prefer Auth Token (simpler, standard) if available
    if c["auth_token"]:
        return Client(c["account_sid"], c["auth_token"])
    # Fallback to API Key + Secret authentication
    if c["api_key_sid"] and c["api_key_secret"]:
        return Client(c["api_key_sid"], c["api_key_secret"], c["account_sid"])
    return None


def send_sms(to_number: str, body: str) -> dict:
    """Send an SMS via Twilio. Returns dict with status and message sid."""
    if not to_number:
        return {"success": False, "error": "missing to_number"}
    client = _client()
    if client is None:
        return {"success": False, "error": "twilio not configured"}
    from_number = _creds()["from_number"]
    if not from_number:
        return {"success": False, "error": "TWILIO_FROM_NUMBER not configured"}
    try:
        msg = client.messages.create(
            body=body,
            from_=from_number,
            to=to_number,
        )
        return {"success": True, "sid": msg.sid, "status": msg.status, "to": to_number}
    except Exception as e:
        logger.exception("Twilio send_sms failed")
        return {"success": False, "error": str(e), "to": to_number}


def send_lockdown_alert(authority_phone: str, emergency_contacts: list, camera_name: str,
                        event_summary: str, location: Optional[dict] = None) -> dict:
    """Dispatch lockdown SMS to authorities and all emergency contacts."""
    loc_part = ""
    if location and location.get("latitude") and location.get("longitude"):
        loc_part = f"\nLocation: https://maps.google.com/?q={location['latitude']},{location['longitude']}"

    body = (
        f"[SENTINELGUARD LOCKDOWN ALERT]\n"
        f"Camera: {camera_name}\n"
        f"Event: {event_summary}{loc_part}\n"
        f"This is an automated emergency alert."
    )

    results = []
    targets = []
    if authority_phone:
        targets.append(("authority", authority_phone))
    for c in emergency_contacts or []:
        if isinstance(c, dict) and c.get("phone"):
            targets.append((c.get("name") or "contact", c["phone"]))
        elif isinstance(c, str):
            targets.append(("contact", c))

    for label, phone in targets:
        r = send_sms(phone, body)
        r["label"] = label
        results.append(r)
    return {"dispatched": len(results), "results": results}
