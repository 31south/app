const BASE = process.env.EXPO_PUBLIC_BACKEND_URL || "";

async function req<T = any>(path: string, init?: RequestInit): Promise<T> {
  const url = `${BASE}/api${path}`;
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`${res.status}: ${text || res.statusText}`);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  // Settings + Mode
  getSettings: () => req("/settings"),
  updateSettings: (data: any) =>
    req("/settings", { method: "PUT", body: JSON.stringify(data) }),
  changeMode: (mode: string, source = "manual") =>
    req("/mode", { method: "PUT", body: JSON.stringify({ mode, source }) }),
  modeHistory: (limit = 50) => req(`/mode/history?limit=${limit}`),

  // Cameras
  listCameras: () => req("/cameras"),
  getCamera: (id: string) => req(`/cameras/${id}`),
  createCamera: (data: any) =>
    req("/cameras", { method: "POST", body: JSON.stringify(data) }),
  updateCamera: (id: string, data: any) =>
    req(`/cameras/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteCamera: (id: string) =>
    req(`/cameras/${id}`, { method: "DELETE" }),

  // Analyze
  analyzeCameraFrame: (id: string, image_base64: string, mode?: string) =>
    req(`/cameras/${id}/analyze`, {
      method: "POST",
      body: JSON.stringify({ image_base64, mode }),
    }),

  // Events
  listEvents: (params: { camera_id?: string; mode?: string; limit?: number } = {}) => {
    const q = new URLSearchParams();
    if (params.camera_id) q.set("camera_id", params.camera_id);
    if (params.mode) q.set("mode", params.mode);
    q.set("limit", String(params.limit ?? 100));
    return req(`/events?${q.toString()}`);
  },
  getEvent: (id: string) => req(`/events/${id}`),
  deleteEvent: (id: string) => req(`/events/${id}`, { method: "DELETE" }),
  cleanup: () => req(`/events/cleanup`, { method: "POST" }),

  // Profiles
  listProfiles: () => req("/profiles"),
  createProfile: (data: any) =>
    req("/profiles", { method: "POST", body: JSON.stringify(data) }),
  deleteProfile: (id: string) =>
    req(`/profiles/${id}`, { method: "DELETE" }),

  // Vehicles
  listVehicles: () => req("/vehicles"),
  deleteVehicle: (id: string) =>
    req(`/vehicles/${id}`, { method: "DELETE" }),

  // Geofence
  getGeofence: () => req("/geofence"),
  setGeofence: (data: any) =>
    req("/geofence", { method: "PUT", body: JSON.stringify(data) }),
  checkGeofence: (lat: number, lng: number) =>
    req("/geofence/check", {
      method: "POST",
      body: JSON.stringify({ latitude: lat, longitude: lng }),
    }),

  // Lockdown / SMS
  triggerLockdown: (data: any = {}) =>
    req("/lockdown/trigger", { method: "POST", body: JSON.stringify(data) }),
  testSMS: (to: string, body: string) =>
    req("/sms/test", { method: "POST", body: JSON.stringify({ to, body }) }),
};

export default api;
