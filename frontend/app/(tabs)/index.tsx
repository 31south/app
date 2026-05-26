import { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import {
  Shield,
  ShieldAlert,
  ShieldCheck,
  Video,
  Activity,
  MapPin,
  AlertTriangle,
  ChevronRight,
} from "lucide-react-native";
import { colors, modeColor, modeBg, modeLabel } from "../../lib/colors";
import { api } from "../../lib/api";
import GlassCard from "../../components/GlassCard";
import ModeChip from "../../components/ModeChip";

type Mode = "passive" | "enhanced" | "lockdown";

const MODE_INFO: Record<Mode, { title: string; desc: string }> = {
  passive: {
    title: "PASSIVE",
    desc: "Day-to-day. Names only. 3s clips, auto-flushed after 6h.",
  },
  enhanced: {
    title: "ENHANCED",
    desc: "Away mode. 10s clips, full ID match, plate tracking, event classification.",
  },
  lockdown: {
    title: "LOCKDOWN",
    desc: "Continuous recording, alarms, automatic authority dispatch.",
  },
};

export default function Dashboard() {
  const router = useRouter();
  const [settings, setSettings] = useState<any>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [cameras, setCameras] = useState<any[]>([]);
  const [geofenceStatus, setGeofenceStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, ev, cams] = await Promise.all([
        api.getSettings(),
        api.listEvents({ limit: 5 }),
        api.listCameras(),
      ]);
      setSettings(s);
      setEvents(ev);
      setCameras(cams);
      // Geofence check
      try {
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status === "granted") {
          const loc = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.High,
          });
          const gf = await api.checkGeofence(loc.coords.latitude, loc.coords.longitude);
          setGeofenceStatus(gf);
        }
      } catch {
        /* ignore */
      }
    } catch (e: any) {
      console.log("load err", e?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  useEffect(() => {
    // Request location permission early
    Location.requestForegroundPermissionsAsync();
  }, []);

  const onChangeMode = async (mode: Mode) => {
    if (settings?.mode === mode) return;
    if (mode === "lockdown") {
      Alert.alert(
        "Activate LOCKDOWN?",
        "This will enable continuous recording and notify emergency contacts on threat detection.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Activate",
            style: "destructive",
            onPress: async () => {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
              await api.changeMode(mode);
              load();
            },
          },
        ]
      );
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await api.changeMode(mode);
    load();
  };

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  const currentMode = (settings?.mode || "passive") as Mode;
  const cur = modeColor(currentMode);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.accent}
        />
      }
      testID="dashboard-scroll"
    >
      {/* Hero status */}
      <GlassCard accentColor={cur} style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={[styles.heroIcon, { backgroundColor: cur + "22" }]}>
            {currentMode === "lockdown" ? (
              <ShieldAlert color={cur} size={30} />
            ) : currentMode === "enhanced" ? (
              <Shield color={cur} size={30} />
            ) : (
              <ShieldCheck color={cur} size={30} />
            )}
          </View>
          <View style={{ flex: 1, marginLeft: 14 }}>
            <Text style={styles.heroLabel}>CURRENT POSTURE</Text>
            <Text style={[styles.heroMode, { color: cur }]} testID="current-mode-text">
              {modeLabel(currentMode)}
            </Text>
          </View>
        </View>
        <Text style={styles.heroDesc}>{MODE_INFO[currentMode].desc}</Text>
      </GlassCard>

      {/* Mode selector */}
      <Text style={styles.sectionTitle}>SECURITY POSTURE</Text>
      <View style={styles.modeRow}>
        {(["passive", "enhanced", "lockdown"] as Mode[]).map((m) => {
          const active = m === currentMode;
          const c = modeColor(m);
          return (
            <TouchableOpacity
              key={m}
              onPress={() => onChangeMode(m)}
              activeOpacity={0.8}
              style={[
                styles.modeBtn,
                {
                  backgroundColor: active ? c + "22" : colors.surface,
                  borderColor: active ? c : colors.border,
                },
              ]}
              testID={`mode-btn-${m}`}
            >
              <View style={[styles.modeBtnDot, { backgroundColor: c }]} />
              <Text style={[styles.modeBtnLabel, { color: active ? c : colors.textSecondary }]}>
                {MODE_INFO[m].title}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Quick stats */}
      <View style={styles.statsRow}>
        <GlassCard style={styles.statCard}>
          <Video color={colors.accent} size={20} />
          <Text style={styles.statValue} testID="stat-cameras">{cameras.length}</Text>
          <Text style={styles.statLabel}>CAMERAS</Text>
        </GlassCard>
        <GlassCard style={styles.statCard}>
          <Activity color={colors.accent} size={20} />
          <Text style={styles.statValue} testID="stat-events">{events.length}</Text>
          <Text style={styles.statLabel}>RECENT EVENTS</Text>
        </GlassCard>
      </View>

      {/* Geofence status */}
      <GlassCard style={{ marginTop: 16 }}>
        <View style={styles.cardHeader}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <MapPin
              color={geofenceStatus?.inside ? colors.passive : colors.enhanced}
              size={18}
            />
            <Text style={styles.cardTitle}>GEOFENCE</Text>
          </View>
          <TouchableOpacity onPress={() => router.push("/geofence")} testID="geofence-link">
            <ChevronRight color={colors.textMuted} size={20} />
          </TouchableOpacity>
        </View>
        {geofenceStatus?.configured ? (
          <View style={{ marginTop: 10 }}>
            <Text style={styles.geoState}>
              {geofenceStatus.inside ? "INSIDE HOME ZONE" : "OUTSIDE HOME ZONE"}
            </Text>
            <Text style={styles.geoDist}>
              {geofenceStatus.distance_m}m from home center · {geofenceStatus.radius_m}m radius
            </Text>
            {geofenceStatus.auto_switched_to && (
              <Text style={[styles.geoDist, { color: colors.accent, marginTop: 6 }]}>
                Auto-switched to {modeLabel(geofenceStatus.auto_switched_to)}
              </Text>
            )}
          </View>
        ) : (
          <Text style={styles.muted}>No geofence configured. Tap to set up home zone.</Text>
        )}
      </GlassCard>

      {/* Emergency button */}
      <TouchableOpacity
        onPress={() => router.push("/lockdown")}
        activeOpacity={0.85}
        style={styles.panicBtn}
        testID="panic-button"
      >
        <AlertTriangle color="#fff" size={20} />
        <Text style={styles.panicText}>EMERGENCY LOCKDOWN</Text>
      </TouchableOpacity>

      {/* Recent events */}
      <View style={{ marginTop: 18 }}>
        <View style={styles.cardHeader}>
          <Text style={styles.sectionTitle}>RECENT ACTIVITY</Text>
          <TouchableOpacity onPress={() => router.push("/events")} testID="all-events-link">
            <Text style={styles.linkText}>View all</Text>
          </TouchableOpacity>
        </View>
        {events.length === 0 ? (
          <GlassCard>
            <Text style={styles.muted}>No events yet. Cameras will log activity here.</Text>
          </GlassCard>
        ) : (
          events.map((e) => (
            <TouchableOpacity
              key={e.id}
              onPress={() => router.push(`/event/${e.id}`)}
              activeOpacity={0.85}
              testID={`event-row-${e.id}`}
            >
              <GlassCard style={{ marginBottom: 8 }}>
                <View style={styles.evtHeader}>
                  <ModeChip mode={e.mode} size="sm" />
                  <Text style={styles.evtTime}>
                    {new Date(e.timestamp).toLocaleTimeString()}
                  </Text>
                </View>
                <Text style={styles.evtSummary} numberOfLines={2}>
                  {e.summary || e.event_type}
                </Text>
                <Text style={styles.evtMeta}>
                  {e.camera_name} · {e.event_type}
                </Text>
              </GlassCard>
            </TouchableOpacity>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  loading: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: "center",
    alignItems: "center",
  },
  hero: { marginBottom: 22 },
  heroTop: { flexDirection: "row", alignItems: "center" },
  heroIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  heroLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
  },
  heroMode: {
    fontSize: 28,
    fontWeight: "900",
    letterSpacing: 2,
    marginTop: 2,
  },
  heroDesc: { color: colors.textSecondary, marginTop: 14, lineHeight: 20, fontSize: 13 },
  sectionTitle: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    marginBottom: 10,
  },
  modeRow: { flexDirection: "row", gap: 8, marginBottom: 18 },
  modeBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
  },
  modeBtnDot: { width: 8, height: 8, borderRadius: 4 },
  modeBtnLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 1 },
  statsRow: { flexDirection: "row", gap: 12 },
  statCard: { flex: 1, alignItems: "flex-start" },
  statValue: {
    color: colors.text,
    fontSize: 32,
    fontWeight: "800",
    marginTop: 8,
  },
  statLabel: { color: colors.textMuted, fontSize: 10, fontWeight: "700", letterSpacing: 1.5 },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardTitle: { color: colors.text, fontSize: 13, fontWeight: "700", letterSpacing: 1 },
  geoState: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  geoDist: { color: colors.textSecondary, fontSize: 12, marginTop: 4 },
  muted: { color: colors.textMuted, fontSize: 13, marginTop: 8 },
  linkText: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  panicBtn: {
    marginTop: 18,
    backgroundColor: colors.lockdown,
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    shadowColor: colors.lockdown,
    shadowOpacity: 0.5,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
  },
  panicText: { color: "#fff", fontSize: 15, fontWeight: "900", letterSpacing: 2 },
  evtHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  evtTime: { color: colors.textMuted, fontSize: 11 },
  evtSummary: { color: colors.text, fontSize: 14, marginTop: 8, lineHeight: 19 },
  evtMeta: { color: colors.textMuted, fontSize: 11, marginTop: 4 },
});
