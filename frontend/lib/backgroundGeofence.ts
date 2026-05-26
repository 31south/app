/**
 * Background geofence task — must be defined at module top-level (not in a component).
 * Polls device location, calls /api/geofence/check which may auto-switch posture mode
 * when crossing the home zone boundary.
 *
 * Notes on Expo Go limitations:
 *   - iOS Expo Go has limited background location support (works in foreground always,
 *     limited in background). Custom dev client recommended for production.
 *   - Android works in Expo Go for foreground and some background scenarios.
 */
import * as TaskManager from "expo-task-manager";
import * as Location from "expo-location";

export const BACKGROUND_LOCATION_TASK = "sentinelguard-background-location";

TaskManager.defineTask(BACKGROUND_LOCATION_TASK, async ({ data, error }) => {
  if (error) {
    console.log("[bg-loc] error", error);
    return;
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const locs = (data as any)?.locations as Location.LocationObject[] | undefined;
  if (!locs?.length) return;
  const last = locs[locs.length - 1];

  const BASE = process.env.EXPO_PUBLIC_BACKEND_URL || "";
  if (!BASE) return;
  try {
    await fetch(`${BASE}/api/geofence/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        latitude: last.coords.latitude,
        longitude: last.coords.longitude,
      }),
    });
  } catch (e) {
    console.log("[bg-loc] post err", e);
  }
});

export async function startBackgroundGeofence(): Promise<{
  ok: boolean;
  reason?: string;
}> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== "granted") return { ok: false, reason: "Foreground denied" };
  const bg = await Location.requestBackgroundPermissionsAsync();
  if (bg.status !== "granted") return { ok: false, reason: "Background denied" };

  const already = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  if (already) return { ok: true };

  await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
    accuracy: Location.Accuracy.Balanced,
    timeInterval: 60_000, // every 60s minimum (Android)
    distanceInterval: 50, // every 50 meters
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: "SentinelGuard active",
      notificationBody: "Monitoring home zone for auto mode-switching",
      notificationColor: "#22D3EE",
    },
    pausesUpdatesAutomatically: false,
  });
  return { ok: true };
}

export async function stopBackgroundGeofence(): Promise<void> {
  const running = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  if (running) {
    await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  }
}

export async function isBackgroundGeofenceRunning(): Promise<boolean> {
  try {
    return await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  } catch {
    return false;
  }
}
