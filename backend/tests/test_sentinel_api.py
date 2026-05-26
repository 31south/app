"""Backend test suite for SentinelGuard API.
Tests every /api/* endpoint listed in the review request.
Uses EXPO_PUBLIC_BACKEND_URL from frontend/.env (external ingress).
"""
import os
import base64
import time
from pathlib import Path
import pytest
import requests
from dotenv import load_dotenv

load_dotenv(Path(__file__).parent.parent.parent / "frontend" / ".env")

BASE_URL = (os.environ.get("EXPO_PUBLIC_BACKEND_URL")
            or os.environ.get("EXPO_BACKEND_URL")).rstrip("/")
API = f"{BASE_URL}/api"

# A real (downloaded) small JPEG photo, base64-encoded
_JPG = Path("/tmp/test.jpg").read_bytes()
JPEG_B64 = base64.b64encode(_JPG).decode()


@pytest.fixture(scope="session")
def s():
    sess = requests.Session()
    sess.headers.update({"Content-Type": "application/json"})
    return sess


# ---------- shared state across tests ----------
state: dict = {}


# ============================================================================
# Health
# ============================================================================
class TestHealth:
    def test_root(self, s):
        r = s.get(f"{API}/", timeout=10)
        assert r.status_code == 200
        assert r.json().get("status") == "online"

    def test_health(self, s):
        r = s.get(f"{API}/health", timeout=10)
        assert r.status_code == 200
        body = r.json()
        assert body.get("status") == "ok"
        assert body.get("db") == "ok"


# ============================================================================
# Settings
# ============================================================================
class TestSettings:
    def test_get_settings(self, s):
        r = s.get(f"{API}/settings", timeout=10)
        assert r.status_code == 200
        d = r.json()
        for k in ["mode", "auto_mode_switching", "inside_mode", "outside_mode",
                  "authority_phone", "emergency_contacts", "alarm_enabled",
                  "notifications_enabled"]:
            assert k in d, f"missing key {k}"
        assert "_id" not in d
        assert d["authority_phone"] == "+12514065129"

    def test_put_settings_toggle(self, s):
        cur = s.get(f"{API}/settings").json()
        new_val = not cur["notifications_enabled"]
        r = s.put(f"{API}/settings", json={"notifications_enabled": new_val})
        assert r.status_code == 200
        assert r.json()["notifications_enabled"] == new_val
        # restore
        s.put(f"{API}/settings", json={"notifications_enabled": cur["notifications_enabled"]})


# ============================================================================
# Mode + History
# ============================================================================
class TestMode:
    def test_change_mode_enhanced(self, s):
        r = s.put(f"{API}/mode", json={"mode": "enhanced", "source": "manual"})
        assert r.status_code == 200, r.text
        assert r.json()["mode"] == "enhanced"

    def test_change_mode_passive(self, s):
        r = s.put(f"{API}/mode", json={"mode": "passive", "source": "manual"})
        assert r.status_code == 200
        assert r.json()["mode"] == "passive"

    def test_mode_history(self, s):
        r = s.get(f"{API}/mode/history?limit=10")
        assert r.status_code == 200
        hist = r.json()
        assert isinstance(hist, list)
        assert len(hist) >= 2
        for h in hist:
            assert "_id" not in h
            assert "from_mode" in h and "to_mode" in h and "source" in h


# ============================================================================
# Cameras CRUD
# ============================================================================
class TestCameras:
    def test_create(self, s):
        payload = {"name": "TEST_FrontDoor", "rtsp_url": "rtsp://test:test@1.2.3.4/stream", "zone": "Entry"}
        r = s.post(f"{API}/cameras", json=payload)
        assert r.status_code == 200, r.text
        cam = r.json()
        assert cam["id"] and cam["active"] is True
        assert cam["name"] == payload["name"]
        assert "_id" not in cam
        state["cam_id"] = cam["id"]

    def test_list(self, s):
        r = s.get(f"{API}/cameras")
        assert r.status_code == 200
        ids = [c["id"] for c in r.json()]
        assert state["cam_id"] in ids

    def test_get_one(self, s):
        r = s.get(f"{API}/cameras/{state['cam_id']}")
        assert r.status_code == 200
        assert r.json()["id"] == state["cam_id"]

    def test_update(self, s):
        r = s.put(f"{API}/cameras/{state['cam_id']}", json={"active": False})
        assert r.status_code == 200
        assert r.json()["active"] is False
        # toggle back
        s.put(f"{API}/cameras/{state['cam_id']}", json={"active": True})

    def test_get_404(self, s):
        r = s.get(f"{API}/cameras/nonexistent-id")
        assert r.status_code == 404


# ============================================================================
# Frame analysis (CRITICAL)
# ============================================================================
class TestAnalyze:
    def test_analyze_enhanced(self, s):
        cam_id = state["cam_id"]
        r = s.post(
            f"{API}/cameras/{cam_id}/analyze",
            json={"image_base64": JPEG_B64, "mode": "enhanced"},
            timeout=60,
        )
        assert r.status_code == 200, f"analyze failed: {r.status_code} {r.text[:500]}"
        body = r.json()
        assert "event" in body and "analysis" in body
        ev = body["event"]
        an = body["analysis"]
        # event shape
        for k in ["id", "camera_id", "mode", "event_type", "severity", "summary",
                  "persons", "vehicles", "timestamp"]:
            assert k in ev, f"event missing {k}"
        assert ev["camera_id"] == cam_id
        assert ev["mode"] == "enhanced"
        # analysis shape
        for k in ["persons", "vehicles", "event_type", "severity", "summary"]:
            assert k in an, f"analysis missing {k}"
        state["event_id"] = ev["id"]
        print(f"\n[analyze] event_type={ev['event_type']} severity={ev['severity']} summary={ev['summary'][:120]}")

    def test_event_persisted(self, s):
        r = s.get(f"{API}/events?limit=10")
        assert r.status_code == 200
        ids = [e["id"] for e in r.json()]
        assert state["event_id"] in ids


# ============================================================================
# Events
# ============================================================================
class TestEvents:
    def test_list_events(self, s):
        r = s.get(f"{API}/events?limit=20")
        assert r.status_code == 200
        evs = r.json()
        assert isinstance(evs, list)
        assert len(evs) >= 1
        for e in evs:
            assert "_id" not in e
            # list excludes clip_base64 (heavy)
            assert "id" in e

    def test_get_event_with_clip(self, s):
        r = s.get(f"{API}/events/{state['event_id']}")
        assert r.status_code == 200
        e = r.json()
        assert "_id" not in e
        # full event must include clip_base64
        assert e.get("clip_base64"), "clip_base64 missing from single-event response"
        assert len(e["clip_base64"]) > 100

    def test_cleanup(self, s):
        r = s.post(f"{API}/events/cleanup")
        assert r.status_code == 200
        assert "deleted" in r.json()

    def test_delete_event(self, s):
        # use a throwaway: create a passive analyze first? Just delete the existing one and confirm 404
        eid = state["event_id"]
        r = s.delete(f"{API}/events/{eid}")
        assert r.status_code == 200
        r2 = s.get(f"{API}/events/{eid}")
        assert r2.status_code == 404


# ============================================================================
# Profiles
# ============================================================================
class TestProfiles:
    def test_create(self, s):
        r = s.post(f"{API}/profiles", json={"name": "TEST_Alice", "role": "family", "notes": "owner"})
        assert r.status_code == 200
        p = r.json()
        assert p["id"] and p["name"] == "TEST_Alice"
        assert "_id" not in p
        state["profile_id"] = p["id"]

    def test_list(self, s):
        r = s.get(f"{API}/profiles")
        assert r.status_code == 200
        ids = [p["id"] for p in r.json()]
        assert state["profile_id"] in ids

    def test_delete(self, s):
        r = s.delete(f"{API}/profiles/{state['profile_id']}")
        assert r.status_code == 200


# ============================================================================
# Vehicles
# ============================================================================
class TestVehicles:
    def test_list(self, s):
        r = s.get(f"{API}/vehicles")
        assert r.status_code == 200
        assert isinstance(r.json(), list)


# ============================================================================
# Geofence + auto-mode-switch
# ============================================================================
class TestGeofence:
    HOME_LAT = 30.2672
    HOME_LON = -97.7431

    def test_set(self, s):
        r = s.put(f"{API}/geofence", json={
            "name": "Home",
            "latitude": self.HOME_LAT,
            "longitude": self.HOME_LON,
            "radius": 150.0,
            "active": True,
        })
        assert r.status_code == 200
        assert r.json()["latitude"] == self.HOME_LAT
        assert "_id" not in r.json()

    def test_get(self, s):
        r = s.get(f"{API}/geofence")
        assert r.status_code == 200
        g = r.json()
        assert g and g["latitude"] == self.HOME_LAT
        assert "_id" not in g

    def test_check_inside(self, s):
        # ensure current mode is not lockdown for auto-switch path
        s.put(f"{API}/mode", json={"mode": "enhanced", "source": "manual"})
        # ensure inside_mode = passive, outside_mode = enhanced
        s.put(f"{API}/settings", json={
            "auto_mode_switching": True,
            "inside_mode": "passive",
            "outside_mode": "enhanced",
        })
        r = s.post(f"{API}/geofence/check", json={
            "latitude": self.HOME_LAT, "longitude": self.HOME_LON,
        })
        assert r.status_code == 200
        d = r.json()
        assert d["configured"] is True
        assert d["inside"] is True
        assert d["distance_m"] < 5
        # should have auto-switched to passive (since prior mode was enhanced)
        assert d["current_mode"] == "passive"

    def test_check_outside(self, s):
        r = s.post(f"{API}/geofence/check", json={
            "latitude": 40.7128, "longitude": -74.0060,  # NYC
        })
        assert r.status_code == 200
        d = r.json()
        assert d["inside"] is False
        assert d["distance_m"] > 1000
        assert d["current_mode"] == "enhanced"

    def test_lockdown_not_overridden(self, s):
        # Set lockdown, then move to inside -> should NOT switch to inside_mode
        s.put(f"{API}/mode", json={"mode": "lockdown", "source": "manual"})
        r = s.post(f"{API}/geofence/check", json={
            "latitude": self.HOME_LAT, "longitude": self.HOME_LON,
        })
        assert r.status_code == 200
        d = r.json()
        assert d["current_mode"] == "lockdown", f"mode auto-changed from lockdown! got {d}"
        assert d["auto_switched_to"] is None
        # restore mode to passive
        s.put(f"{API}/mode", json={"mode": "passive", "source": "manual"})


# ============================================================================
# Lockdown trigger + SMS test
# ============================================================================
class TestLockdownAndSMS:
    def test_lockdown_trigger(self, s):
        cam_id = state.get("cam_id")
        r = s.post(f"{API}/lockdown/trigger", json={
            "camera_id": cam_id, "reason": "TEST_panic",
            "location": {"latitude": 30.0, "longitude": -97.0},
        })
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["triggered"] is True
        assert "sms" in body and "event_id" in body
        # Twilio 401 is expected → sms.results[*].success == False
        sms = body["sms"]
        assert "dispatched" in sms and sms["dispatched"] >= 1
        first = sms["results"][0]
        assert first["success"] is False
        assert "401" in first.get("error", "") or "Authenticate" in first.get("error", "")
        # Verify mode is lockdown
        cur = s.get(f"{API}/settings").json()
        assert cur["mode"] == "lockdown"
        # Verify history has a lockdown entry
        h = s.get(f"{API}/mode/history?limit=20").json()
        assert any(x.get("to_mode") == "lockdown" for x in h)
        # Verify event was persisted
        ev = s.get(f"{API}/events/{body['event_id']}")
        assert ev.status_code == 200
        e = ev.json()
        assert e["severity"] == "critical"
        assert e["event_type"] == "panic"
        # reset to passive
        s.put(f"{API}/mode", json={"mode": "passive", "source": "manual"})

    def test_sms_test_endpoint(self, s):
        r = s.post(f"{API}/sms/test", json={"to": "+12514065129", "body": "TEST_ping"})
        assert r.status_code == 200, r.text
        d = r.json()
        # Expected: success=False with 401 auth error (per review request)
        assert d["success"] is False
        assert "401" in d.get("error", "") or "Authenticate" in d.get("error", "")
        print(f"\n[sms] expected-401 error: {d.get('error','')[:120]}")


# ============================================================================
# Cleanup
# ============================================================================
class TestCleanup:
    def test_delete_camera(self, s):
        cid = state.get("cam_id")
        if not cid:
            pytest.skip("no camera created")
        r = s.delete(f"{API}/cameras/{cid}")
        assert r.status_code == 200
        # confirm gone
        r2 = s.get(f"{API}/cameras/{cid}")
        assert r2.status_code == 404
