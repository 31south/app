import { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Trash2, Camera as CameraIcon, AlertOctagon, MessageSquare } from "lucide-react-native";
import { colors, severityColor, modeLabel } from "../../lib/colors";
import { api } from "../../lib/api";
import GlassCard from "../../components/GlassCard";
import ModeChip from "../../components/ModeChip";

export default function EventDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [event, setEvent] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getEvent(id as string).then(setEvent).finally(() => setLoading(false));
  }, [id]);

  if (loading || !event) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  const sev = severityColor(event.severity);

  const onDelete = () => {
    Alert.alert("Delete event?", "", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await api.deleteEvent(id as string);
          router.back();
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: 16, paddingBottom: 60 }}
    >
      {event.clip_base64 ? (
        <View style={styles.imgWrap}>
          <Image
            source={{ uri: `data:image/jpeg;base64,${event.clip_base64}` }}
            style={styles.img}
          />
        </View>
      ) : null}

      <GlassCard accentColor={sev}>
        <View style={styles.row}>
          <ModeChip mode={event.mode} size="sm" />
          <View
            style={[
              styles.sevPill,
              { backgroundColor: sev + "22", borderColor: sev + "55" },
            ]}
          >
            <Text style={[styles.sev, { color: sev }]}>
              {event.severity.toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1 }} />
          <TouchableOpacity onPress={onDelete} testID="delete-event-btn">
            <Trash2 color={colors.lockdown} size={18} />
          </TouchableOpacity>
        </View>
        <Text style={styles.evType}>{event.event_type.toUpperCase()}</Text>
        <Text style={styles.summary}>{event.summary || "No summary."}</Text>

        <View style={styles.metaBlock}>
          <View style={styles.metaRow}>
            <CameraIcon color={colors.textMuted} size={14} />
            <Text style={styles.metaText}>{event.camera_name || "Unknown camera"}</Text>
          </View>
          <Text style={styles.timestamp}>{new Date(event.timestamp).toLocaleString()}</Text>
        </View>

        <View style={styles.badges}>
          {event.alarm_triggered && (
            <View style={[styles.badge, { borderColor: colors.lockdown + "55" }]}>
              <AlertOctagon color={colors.lockdown} size={12} />
              <Text style={[styles.badgeText, { color: colors.lockdown }]}>ALARM</Text>
            </View>
          )}
          {event.sms_dispatched && (
            <View style={[styles.badge, { borderColor: colors.enhanced + "55" }]}>
              <MessageSquare color={colors.enhanced} size={12} />
              <Text style={[styles.badgeText, { color: colors.enhanced }]}>SMS SENT</Text>
            </View>
          )}
        </View>
      </GlassCard>

      {event.persons?.length > 0 && (
        <>
          <Text style={styles.section}>PEOPLE DETECTED ({event.persons.length})</Text>
          {event.persons.map((p: any, i: number) => (
            <GlassCard key={i} style={{ marginBottom: 8 }}>
              <Text style={styles.pName}>{p.name || "Unknown"}</Text>
              {p.appearance && <Text style={styles.pDetail}>{p.appearance}</Text>}
              {p.behavior && (
                <Text style={[styles.pDetail, { color: colors.textSecondary }]}>
                  · {p.behavior}
                </Text>
              )}
              {p.threat_level && (
                <Text
                  style={[
                    styles.pDetail,
                    {
                      color: severityColor(p.threat_level),
                      fontWeight: "700",
                      marginTop: 4,
                    },
                  ]}
                >
                  THREAT: {String(p.threat_level).toUpperCase()}
                </Text>
              )}
            </GlassCard>
          ))}
        </>
      )}

      {event.vehicles?.length > 0 && (
        <>
          <Text style={styles.section}>VEHICLES DETECTED ({event.vehicles.length})</Text>
          {event.vehicles.map((v: any, i: number) => (
            <GlassCard key={i} style={{ marginBottom: 8 }}>
              <Text style={styles.pName}>
                {v.plate || v.description || "Vehicle"}
              </Text>
              <Text style={styles.pDetail}>
                {[v.color, v.make, v.model, v.body_type].filter(Boolean).join(" · ") ||
                  v.description ||
                  "—"}
              </Text>
              {v.threat_level && (
                <Text
                  style={[
                    styles.pDetail,
                    {
                      color: severityColor(v.threat_level),
                      fontWeight: "700",
                      marginTop: 4,
                    },
                  ]}
                >
                  THREAT: {String(v.threat_level).toUpperCase()}
                </Text>
              )}
            </GlassCard>
          ))}
        </>
      )}

      {event.expires_at && (
        <Text style={styles.expires}>
          Auto-flush at {new Date(event.expires_at).toLocaleString()} ({modeLabel(event.mode)} mode policy)
        </Text>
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
  imgWrap: { aspectRatio: 16 / 9, backgroundColor: "#000", borderRadius: 14, overflow: "hidden", marginBottom: 14 },
  img: { width: "100%", height: "100%" },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  sevPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
  sev: { fontSize: 9, fontWeight: "800", letterSpacing: 0.8 },
  evType: {
    color: colors.text,
    fontSize: 22,
    fontWeight: "900",
    marginTop: 10,
    letterSpacing: 1.5,
  },
  summary: { color: colors.textSecondary, fontSize: 14, marginTop: 8, lineHeight: 21 },
  metaBlock: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  metaText: { color: colors.text, fontSize: 13, fontWeight: "600" },
  timestamp: { color: colors.textMuted, fontSize: 12, marginTop: 4 },
  badges: { flexDirection: "row", gap: 6, marginTop: 10 },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeText: { fontSize: 9, fontWeight: "800", letterSpacing: 0.8 },
  section: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    marginTop: 22,
    marginBottom: 10,
  },
  pName: { color: colors.text, fontSize: 15, fontWeight: "700" },
  pDetail: { color: colors.textSecondary, fontSize: 12, marginTop: 4, lineHeight: 17 },
  expires: { color: colors.textMuted, fontSize: 11, marginTop: 22, textAlign: "center", fontStyle: "italic" },
});
