import { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useRef } from "react";
import { Trash2, Power, Camera as CameraIcon, Zap, RefreshCw, X } from "lucide-react-native";
import { colors, modeColor, modeLabel, severityColor } from "../../lib/colors";
import { api } from "../../lib/api";
import GlassCard from "../../components/GlassCard";
import ModeChip from "../../components/ModeChip";

export default function CameraDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [cam, setCam] = useState<any>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [showCapture, setShowCapture] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const camRef = useRef<CameraView>(null);

  const load = async () => {
    try {
      const [c, ev] = await Promise.all([
        api.getCamera(id as string),
        api.listEvents({ camera_id: id as string, limit: 20 }),
      ]);
      setCam(c);
      setEvents(ev);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const toggleActive = async () => {
    const next = await api.updateCamera(id as string, { active: !cam.active });
    setCam(next);
  };

  const onDelete = () => {
    Alert.alert("Delete camera?", "This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await api.deleteCamera(id as string);
          router.back();
        },
      },
    ]);
  };

  const captureAndAnalyze = async () => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        Alert.alert(
          "Camera permission required",
          "To capture a frame for analysis, grant camera access in your device settings."
        );
        return;
      }
    }
    setShowCapture(true);
  };

  const doCapture = async () => {
    if (!camRef.current) return;
    setAnalyzing(true);
    try {
      const photo = await camRef.current.takePictureAsync({
        base64: true,
        quality: 0.5,
        skipProcessing: true,
      });
      setShowCapture(false);
      if (!photo?.base64) {
        throw new Error("Capture failed");
      }
      const res = await api.analyzeCameraFrame(id as string, photo.base64);
      Alert.alert(
        "Frame analyzed",
        `${res.event.event_type.toUpperCase()} · ${res.event.severity}\n\n${res.event.summary || "No summary"}`
      );
      load();
    } catch (e: any) {
      Alert.alert("Analysis failed", e.message);
    } finally {
      setAnalyzing(false);
    }
  };

  if (loading || !cam) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  if (showCapture) {
    return (
      <View style={{ flex: 1, backgroundColor: "#000" }}>
        <CameraView ref={camRef} style={{ flex: 1 }} facing="back" />
        <View style={styles.captureBar}>
          <TouchableOpacity
            onPress={() => setShowCapture(false)}
            style={styles.captureCancel}
            testID="capture-cancel"
          >
            <X color="#fff" size={22} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={doCapture}
            style={styles.captureBtn}
            disabled={analyzing}
            testID="capture-shot"
          >
            {analyzing ? (
              <ActivityIndicator color="#000" />
            ) : (
              <View style={styles.captureBtnInner} />
            )}
          </TouchableOpacity>
          <View style={{ width: 44 }} />
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: 16, paddingBottom: 60 }}
    >
      {/* Header card */}
      <GlassCard accentColor={cam.active ? colors.passive : colors.textMuted}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{cam.name}</Text>
            <Text style={styles.zone}>{cam.zone}</Text>
          </View>
          <TouchableOpacity
            onPress={toggleActive}
            style={[
              styles.iconBtn,
              { backgroundColor: cam.active ? colors.passive + "22" : colors.surfaceHigh },
            ]}
            testID="toggle-camera-active"
          >
            <Power color={cam.active ? colors.passive : colors.textMuted} size={18} />
          </TouchableOpacity>
          <TouchableOpacity onPress={onDelete} style={styles.iconBtn} testID="delete-camera">
            <Trash2 color={colors.lockdown} size={18} />
          </TouchableOpacity>
        </View>
        <View style={styles.urlBox}>
          <Text style={styles.urlLabel}>RTSP / ONVIF URL</Text>
          <Text style={styles.urlText} numberOfLines={2}>
            {cam.rtsp_url}
          </Text>
        </View>
      </GlassCard>

      {/* Snapshot preview */}
      <GlassCard style={{ marginTop: 12, padding: 0, overflow: "hidden" }}>
        <View style={styles.previewWrap}>
          {cam.last_snapshot ? (
            <Image
              source={{ uri: `data:image/jpeg;base64,${cam.last_snapshot}` }}
              style={styles.preview}
            />
          ) : (
            <View style={styles.previewEmpty}>
              <CameraIcon color={colors.textMuted} size={36} />
              <Text style={styles.previewEmptyText}>
                NO SNAPSHOT YET
              </Text>
              <Text style={styles.previewEmptyHint}>
                Capture a frame to analyze with AI
              </Text>
            </View>
          )}
        </View>
        {cam.last_snapshot_at && (
          <Text style={styles.snapTime}>
            Last frame: {new Date(cam.last_snapshot_at).toLocaleString()}
          </Text>
        )}
      </GlassCard>

      {/* Capture & analyze */}
      <TouchableOpacity
        style={styles.analyzeBtn}
        onPress={captureAndAnalyze}
        disabled={analyzing}
        testID="capture-analyze-btn"
      >
        <Zap color="#000" size={18} />
        <Text style={styles.analyzeText}>
          {analyzing ? "ANALYZING..." : "CAPTURE & ANALYZE FRAME"}
        </Text>
      </TouchableOpacity>
      <Text style={styles.captureHint}>
        Uses device camera to capture a frame, sends it to Gemini vision for posture-aware analysis.
      </Text>

      {/* Recent events */}
      <Text style={styles.section}>EVENTS FROM THIS CAMERA ({events.length})</Text>
      {events.length === 0 ? (
        <GlassCard>
          <Text style={styles.muted}>No events recorded yet for this camera.</Text>
        </GlassCard>
      ) : (
        events.map((e) => {
          const sev = severityColor(e.severity);
          return (
            <TouchableOpacity
              key={e.id}
              onPress={() => router.push(`/event/${e.id}`)}
              activeOpacity={0.85}
              testID={`cam-event-${e.id}`}
            >
              <GlassCard accentColor={sev} style={{ marginBottom: 8 }}>
                <View style={styles.headerRow}>
                  <ModeChip mode={e.mode} size="sm" />
                  <Text style={styles.evtTime}>
                    {new Date(e.timestamp).toLocaleString()}
                  </Text>
                </View>
                <Text style={styles.evtSummary} numberOfLines={2}>
                  {e.summary || e.event_type}
                </Text>
              </GlassCard>
            </TouchableOpacity>
          );
        })
      )}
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
  headerRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: { color: colors.text, fontSize: 18, fontWeight: "800" },
  zone: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: colors.surfaceHigh,
    justifyContent: "center",
    alignItems: "center",
  },
  urlBox: {
    marginTop: 14,
    padding: 10,
    borderRadius: 10,
    backgroundColor: colors.surfaceHigh,
    borderWidth: 1,
    borderColor: colors.border,
  },
  urlLabel: { color: colors.textMuted, fontSize: 9, fontWeight: "700", letterSpacing: 1 },
  urlText: {
    color: colors.text,
    fontSize: 12,
    fontFamily: "monospace",
    marginTop: 4,
  },
  previewWrap: { aspectRatio: 16 / 9, backgroundColor: "#000" },
  preview: { width: "100%", height: "100%" },
  previewEmpty: { flex: 1, justifyContent: "center", alignItems: "center", gap: 8 },
  previewEmptyText: { color: colors.text, fontSize: 13, fontWeight: "700", letterSpacing: 1 },
  previewEmptyHint: { color: colors.textMuted, fontSize: 11 },
  snapTime: { color: colors.textMuted, fontSize: 11, padding: 10 },
  analyzeBtn: {
    marginTop: 16,
    backgroundColor: colors.accent,
    paddingVertical: 14,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  analyzeText: { color: "#000", fontSize: 13, fontWeight: "800", letterSpacing: 1.5 },
  captureHint: { color: colors.textMuted, fontSize: 11, marginTop: 6, lineHeight: 16 },
  section: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    marginTop: 22,
    marginBottom: 10,
  },
  muted: { color: colors.textMuted, fontSize: 13 },
  evtTime: { color: colors.textMuted, fontSize: 11, marginLeft: "auto" },
  evtSummary: { color: colors.text, fontSize: 13, marginTop: 8, lineHeight: 19 },
  captureBar: {
    paddingVertical: 28,
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    backgroundColor: "#000",
  },
  captureCancel: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.15)",
    justifyContent: "center",
    alignItems: "center",
  },
  captureBtn: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
  },
  captureBtnInner: { width: 64, height: 64, borderRadius: 32, backgroundColor: "#fff", borderWidth: 4, borderColor: "#000" },
});
