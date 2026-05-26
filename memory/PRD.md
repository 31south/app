# SentinelGuard - Product Requirements Document

## Overview
A home security automation app with real-time camera monitoring, AI vision analysis,
selectable security posture modes, and geofence-based auto-arming.

## Three Security Posture Modes
1. **Passive** (green): Day-to-day. Logs only names + rough vehicle descriptions, 3s
   snapshots flushed after 6 hours.
2. **Enhanced / Away** (amber): 10s clips, full ID profile matching, license plate
   tracking, event classification (loiter, delivery, suspicious, normal).
3. **Lockdown** (red): Everything in Enhanced plus continuous recording, alarm
   activation, and automatic SMS dispatch to authorities + emergency contacts.

## Core Features
- RTSP/ONVIF camera registration
- AI vision via Google Gemini 2.5 Flash (mode-specific prompts)
- Detected entity tracking: persons, vehicles, plates
- Event log with severity classification
- Geofence with Expo Location (precise, no persistence)
- Auto mode switching based on geofence inside/outside
- Twilio SMS dispatch on lockdown / critical events
- Emergency contacts management
- Known-person profile registry
- Vehicle sighting registry (auto-populated)
- Manual panic / lockdown trigger from anywhere in app

## Tech Stack
- Frontend: Expo SDK 54, React Native, TypeScript, expo-router (file-based)
- Backend: FastAPI, MongoDB (motor async driver)
- AI: Google Gemini via emergentintegrations
- SMS: Twilio (API Key + Secret authentication)
- Location: expo-location (foreground permissions)
- Camera capture: expo-camera

## File Structure
- /app/backend/server.py — main FastAPI app
- /app/backend/services/gemini_vision.py — Gemini vision integration
- /app/backend/services/twilio_sms.py — Twilio SMS dispatch
- /app/frontend/app/(tabs)/ — 5 tab screens (Command/Cameras/Activity/Geofence/Settings)
- /app/frontend/app/camera/[id].tsx — camera detail + capture/analyze
- /app/frontend/app/camera/add.tsx — add RTSP camera
- /app/frontend/app/event/[id].tsx — event detail view
- /app/frontend/app/lockdown.tsx — emergency lockdown panel
- /app/frontend/app/profile/add.tsx — add person profile
- /app/frontend/lib/api.ts — API client
- /app/frontend/lib/colors.ts — Tactical Glassmorphism palette
- /app/frontend/components/GlassCard.tsx, ModeChip.tsx — shared UI

## API Surface (all /api prefixed)
- GET /health, /
- GET/PUT /settings — singleton settings
- PUT /mode — change posture
- GET /mode/history — mode change log
- GET/POST /cameras, GET/PUT/DELETE /cameras/{id}
- POST /cameras/{id}/analyze — base64 frame → Gemini → event
- GET /events, GET /events/{id}, DELETE /events/{id}
- POST /events/cleanup — flush expired (passive 6h policy)
- GET/POST /profiles, DELETE /profiles/{id}
- GET /vehicles, DELETE /vehicles/{id}
- GET/PUT /geofence
- POST /geofence/check — lat/lng → inside/outside + auto-mode-switch
- POST /lockdown/trigger — set lockdown + SMS dispatch
- POST /sms/test — diagnostic SMS

## Status
- ✅ Backend fully functional, all endpoints tested (30/30 pass)
- ✅ Gemini vision tested with real images (correctly identifies persons/vehicles/empty)
- ✅ Twilio SMS — fully functional with Auth Token authentication, live SMS verified
- ✅ HF Vision adapter wired up (services/hf_vision.py + services/vision.py dispatcher)
  with graceful fallback to Gemini. Active model is Qwen2.5-VL-7B-Instruct (configurable
  via HF_VISION_MODEL env var). Requires user to enable an inference provider at
  https://huggingface.co/settings/inference-providers; until then `VISION_PROVIDER=gemini`
  is the default.
- ✅ Background geofence tracking via expo-task-manager (lib/backgroundGeofence.ts) with
  a toggle in Settings tab. Foreground service notification configured for Android.
  Custom dev client recommended for reliable iOS background behavior.
- ✅ Frontend bundles & all 5 tabs visible
- ✅ Geofence math (haversine), auto-flush policy, mode-history logging all working
