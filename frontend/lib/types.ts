export type Mode = "passive" | "enhanced" | "lockdown";

export interface Settings {
  mode: Mode;
  auto_mode_switching: boolean;
  inside_mode: Mode;
  outside_mode: Mode;
  authority_phone: string;
  emergency_contacts: { name?: string; phone: string }[];
  alarm_enabled: boolean;
  notifications_enabled: boolean;
}

export interface Camera {
  id: string;
  name: string;
  rtsp_url: string;
  zone: string;
  active: boolean;
  last_snapshot?: string;
  last_snapshot_at?: string;
  created_at: string;
}

export interface PersonDetected {
  name: string;
  appearance?: string;
  behavior?: string;
  threat_level?: string;
}

export interface VehicleDetected {
  plate?: string | null;
  make?: string;
  model?: string;
  color?: string;
  body_type?: string;
  description?: string;
  threat_level?: string;
}

export interface SecurityEvent {
  id: string;
  camera_id: string;
  camera_name: string;
  mode: Mode;
  event_type: string;
  severity: string;
  summary: string;
  persons: PersonDetected[];
  vehicles: VehicleDetected[];
  clip_base64?: string;
  timestamp: string;
  expires_at?: string;
  alarm_triggered: boolean;
  sms_dispatched: boolean;
}

export interface Profile {
  id: string;
  name: string;
  role: string;
  image_base64?: string;
  notes: string;
  created_at: string;
}

export interface Vehicle {
  id: string;
  plate?: string;
  make?: string;
  model?: string;
  color?: string;
  body_type?: string;
  owner?: string;
  last_seen: string;
  sighting_count: number;
}

export interface Geofence {
  name: string;
  latitude: number;
  longitude: number;
  radius: number;
  active: boolean;
}

export interface GeofenceCheck {
  configured: boolean;
  inside: boolean;
  distance_m: number | null;
  radius_m?: number;
  auto_switched_to?: string | null;
  current_mode?: Mode;
}
