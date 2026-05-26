import { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import * as Location from "expo-location";
import * as Haptics from "expo-haptics";
import { AlertOctagon, Phone, Siren, Send } from "lucide-react-native";
import { colors } from "../lib/colors";
import { api } from "../lib/api";
import GlassCard from "../components/GlassCard";

export default function Lockdown() {
  const router = useRouter();
  const [settings, setSettings] = useState<any>(null);
  const [reason, setReason] = useState("Manual panic trigger");
  const [triggering, setTriggering] = useState(false);
  const [loc, setLoc] = useState<any>(null);

  useEffect(() => {
    api.getSettings().then(setSettings);
    (async () => {
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status === "granted") {
        const l = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        setLoc(l.coords);
      }
    })();
  }, []);

  const onTrigger = () => {
    Alert.alert(
      "⚠ TRIGGER LOCKDOWN",
      "This will:\n• Set posture to LOCKDOWN\n• Notify the configured authority phone\n• Notify all emergency contacts\n• Log a critical event\n\nProceed?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "TRIGGER",
          style: "destructive",
          onPress: async () => {
            setTriggering(true);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            try {
              const r = await api.triggerLockdown({
                reason,
                location: loc
                  ? { latitude: loc.latitude, longitude: loc.longitude }
                  : null,
              });
              const dispatched = r.sms?.dispatched || 0;
              const success = (r.sms?.results || []).filter((x: any) => x.success).length;
              Alert.alert(
                "Lockdown active",
                `${success}/${dispatched} SMS dispatched.\n\nEvent logged. Posture switched to LOCKDOWN.`,
                [{ text: "OK", onPress: () => router.back() }]
              );
            } catch (e: any) {
              Alert.alert("Failed", e.message);
            } finally {
              setTriggering(false);
            }
          },
        },
      ]
    );
  };

  if (!settings) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.lockdown} size="large" />
      </View>
    );
  }

  const contacts = settings.emergency_contacts || [];
  const authority = settings.authority_phone;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
    >
      <GlassCard accentColor={colors.lockdown}>
        <View style={styles.headerRow}>
          <View style={[styles.iconCircle, { backgroundColor: colors.lockdown + "22" }]}>
            <Siren color={colors.lockdown} size={28} />
          </View>
          <View style={{ marginLeft: 12, flex: 1 }}>
            <Text style={styles.title}>EMERGENCY LOCKDOWN</Text>
            <Text style={styles.subtitle}>
              Real-time alerts to authorities & contacts
            </Text>
          </View>
        </View>
        <Text style={styles.warning}>
          Triggering lockdown immediately switches the system into the highest posture and
          dispatches SMS notifications via Twilio. Use only in genuine emergencies.
        </Text>
      </GlassCard>

      <Text style={styles.section}>WILL NOTIFY</Text>
      <GlassCard>
        {authority ? (
          <View style={styles.contactRow}>
            <Phone color={colors.lockdown} size={16} />
            <View style={{ flex: 1 }}>
              <Text style={styles.cname}>Authority</Text>
              <Text style={styles.cphone}>{authority}</Text>
            </View>
          </View>
        ) : (
          <Text style={styles.muted}>No authority phone set (configure in Settings).</Text>
        )}
        {contacts.map((c: any, i: number) => (
          <View key={i} style={styles.contactRow}>
            <Phone color={colors.enhanced} size={16} />
            <View style={{ flex: 1 }}>
              <Text style={styles.cname}>{c.name || "Contact"}</Text>
              <Text style={styles.cphone}>{c.phone}</Text>
            </View>
          </View>
        ))}
        {!authority && contacts.length === 0 && (
          <Text style={styles.muted}>
            No recipients configured. Add emergency contacts in Settings.
          </Text>
        )}
      </GlassCard>

      <Text style={styles.section}>REASON / DETAILS</Text>
      <GlassCard>
        <TextInput
          style={styles.input}
          value={reason}
          onChangeText={setReason}
          multiline
          placeholder="Describe the situation..."
          placeholderTextColor={colors.textMuted}
          testID="lockdown-reason"
        />
        <Text style={styles.locText}>
          {loc
            ? `Location: ${loc.latitude.toFixed(5)}, ${loc.longitude.toFixed(5)}`
            : "Location: not available"}
        </Text>
      </GlassCard>

      <TouchableOpacity
        style={[styles.panicBtn, triggering && { opacity: 0.5 }]}
        onPress={onTrigger}
        disabled={triggering}
        testID="trigger-lockdown-btn"
      >
        {triggering ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <>
            <Send color="#fff" size={20} />
            <Text style={styles.panicText}>TRIGGER LOCKDOWN NOW</Text>
          </>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.cancelBtn}
        onPress={() => router.back()}
        testID="lockdown-cancel"
      >
        <Text style={styles.cancelText}>CANCEL</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0a0303" },
  loading: {
    flex: 1,
    backgroundColor: "#0a0303",
    justifyContent: "center",
    alignItems: "center",
  },
  headerRow: { flexDirection: "row", alignItems: "center" },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
  },
  title: { color: colors.lockdown, fontSize: 16, fontWeight: "900", letterSpacing: 1.5 },
  subtitle: { color: colors.textSecondary, fontSize: 12, marginTop: 4 },
  warning: { color: colors.textSecondary, fontSize: 13, marginTop: 14, lineHeight: 19 },
  section: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    marginTop: 22,
    marginBottom: 10,
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  cname: { color: colors.text, fontSize: 14, fontWeight: "700" },
  cphone: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  muted: { color: colors.textMuted, fontSize: 13, paddingVertical: 8 },
  input: {
    color: colors.text,
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: "top",
  },
  locText: { color: colors.textMuted, fontSize: 11, marginTop: 10 },
  panicBtn: {
    marginTop: 24,
    backgroundColor: colors.lockdown,
    paddingVertical: 18,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    shadowColor: colors.lockdown,
    shadowOpacity: 0.6,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
  },
  panicText: { color: "#fff", fontSize: 14, fontWeight: "900", letterSpacing: 2 },
  cancelBtn: { paddingVertical: 14, alignItems: "center", marginTop: 8 },
  cancelText: { color: colors.textMuted, fontSize: 12, fontWeight: "700", letterSpacing: 1 },
});
