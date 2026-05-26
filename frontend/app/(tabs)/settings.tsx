import { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  TextInput,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import {
  Users,
  Car,
  Phone,
  Bell,
  AlertOctagon,
  Plus,
  Trash2,
  TestTube,
  Shield,
  Navigation,
} from "lucide-react-native";
import { colors, modeColor, modeLabel } from "../../lib/colors";
import { api } from "../../lib/api";
import GlassCard from "../../components/GlassCard";
import {
  startBackgroundGeofence,
  stopBackgroundGeofence,
  isBackgroundGeofenceRunning,
} from "../../lib/backgroundGeofence";

type Mode = "passive" | "enhanced" | "lockdown";

export default function SettingsTab() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<any>(null);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [newContactName, setNewContactName] = useState("");
  const [newContactPhone, setNewContactPhone] = useState("");
  const [testPhone, setTestPhone] = useState("");
  const [bgGeofenceOn, setBgGeofenceOn] = useState(false);

  useEffect(() => {
    isBackgroundGeofenceRunning().then(setBgGeofenceOn);
  }, []);

  const toggleBackgroundGeofence = async (next: boolean) => {
    if (next) {
      const res = await startBackgroundGeofence();
      if (!res.ok) {
        Alert.alert(
          "Background tracking unavailable",
          res.reason || "Permission denied. Grant 'Always allow' location in device settings."
        );
        setBgGeofenceOn(false);
        return;
      }
      setBgGeofenceOn(true);
    } else {
      await stopBackgroundGeofence();
      setBgGeofenceOn(false);
    }
  };

  const load = useCallback(async () => {
    try {
      const [s, p, v] = await Promise.all([
        api.getSettings(),
        api.listProfiles(),
        api.listVehicles(),
      ]);
      setSettings(s);
      setProfiles(p);
      setVehicles(v);
      setTestPhone(s.authority_phone || "");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const update = async (patch: any) => {
    const next = await api.updateSettings({ ...settings, ...patch });
    setSettings(next);
  };

  const addContact = async () => {
    if (!newContactPhone) return;
    const updated = [
      ...(settings.emergency_contacts || []),
      { name: newContactName || "Contact", phone: newContactPhone },
    ];
    await update({ emergency_contacts: updated });
    setNewContactName("");
    setNewContactPhone("");
  };

  const removeContact = async (idx: number) => {
    const updated = [...settings.emergency_contacts];
    updated.splice(idx, 1);
    await update({ emergency_contacts: updated });
  };

  const deleteProfile = async (id: string) => {
    Alert.alert("Delete profile?", "This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await api.deleteProfile(id);
          load();
        },
      },
    ]);
  };

  const deleteVehicle = async (id: string) => {
    await api.deleteVehicle(id);
    load();
  };

  const sendTest = async () => {
    if (!testPhone) {
      Alert.alert("Phone required", "Enter a phone number to test.");
      return;
    }
    try {
      const r = await api.testSMS(testPhone, "SentinelGuard test alert.");
      if (r.success) {
        Alert.alert("SMS sent", `Status: ${r.status}\nSID: ${r.sid}`);
      } else {
        Alert.alert("SMS failed", String(r.error || "Unknown error"));
      }
    } catch (e: any) {
      Alert.alert("Error", e.message);
    }
  };

  if (loading || !settings) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: 16, paddingBottom: 60 }}
    >
      {/* Auto mode switching */}
      <GlassCard>
        <View style={styles.headerRow}>
          <View style={styles.row}>
            <Shield color={colors.accent} size={18} />
            <Text style={styles.title}>AUTO MODE SWITCHING</Text>
          </View>
          <Switch
            value={settings.auto_mode_switching}
            onValueChange={(v) => update({ auto_mode_switching: v })}
            trackColor={{ false: colors.surfaceHigh, true: colors.accent + "55" }}
            thumbColor={settings.auto_mode_switching ? colors.accent : colors.textMuted}
            testID="auto-switch-toggle"
          />
        </View>
        <Text style={styles.desc}>
          Automatically change posture based on geofence position.
        </Text>
        {settings.auto_mode_switching && (
          <View style={styles.modePickers}>
            <ModePicker
              label="WHEN INSIDE"
              value={settings.inside_mode}
              onChange={(m) => update({ inside_mode: m })}
            />
            <ModePicker
              label="WHEN OUTSIDE"
              value={settings.outside_mode}
              onChange={(m) => update({ outside_mode: m })}
            />
          </View>
        )}
      </GlassCard>

      {/* Background geofence tracking */}
      <GlassCard style={{ marginTop: 12 }}>
        <View style={styles.headerRow}>
          <View style={styles.row}>
            <Navigation color={colors.accent} size={18} />
            <Text style={styles.title}>BACKGROUND TRACKING</Text>
          </View>
          <Switch
            value={bgGeofenceOn}
            onValueChange={toggleBackgroundGeofence}
            trackColor={{ false: colors.surfaceHigh, true: colors.accent + "55" }}
            thumbColor={bgGeofenceOn ? colors.accent : colors.textMuted}
            testID="bg-geofence-toggle"
          />
        </View>
        <Text style={styles.desc}>
          Keep monitoring your home zone while the app is closed. Requires &quot;Always allow&quot;
          location permission. Custom dev client recommended for reliable background behavior.
        </Text>
      </GlassCard>


      {/* Notifications */}
      <GlassCard style={{ marginTop: 12 }}>
        <View style={styles.headerRow}>
          <View style={styles.row}>
            <Bell color={colors.accent} size={18} />
            <Text style={styles.title}>NOTIFICATIONS</Text>
          </View>
          <Switch
            value={settings.notifications_enabled}
            onValueChange={(v) => update({ notifications_enabled: v })}
            trackColor={{ false: colors.surfaceHigh, true: colors.accent + "55" }}
            thumbColor={settings.notifications_enabled ? colors.accent : colors.textMuted}
            testID="notifications-toggle"
          />
        </View>
      </GlassCard>

      {/* Alarm */}
      <GlassCard style={{ marginTop: 12 }}>
        <View style={styles.headerRow}>
          <View style={styles.row}>
            <AlertOctagon color={colors.lockdown} size={18} />
            <Text style={styles.title}>ALARM (LOCKDOWN)</Text>
          </View>
          <Switch
            value={settings.alarm_enabled}
            onValueChange={(v) => update({ alarm_enabled: v })}
            trackColor={{ false: colors.surfaceHigh, true: colors.lockdown + "55" }}
            thumbColor={settings.alarm_enabled ? colors.lockdown : colors.textMuted}
            testID="alarm-toggle"
          />
        </View>
      </GlassCard>

      {/* Emergency contacts */}
      <Text style={styles.section}>EMERGENCY CONTACTS</Text>
      <GlassCard>
        <Text style={styles.label}>Authority Phone (Lockdown)</Text>
        <TextInput
          style={styles.input}
          value={settings.authority_phone}
          onChangeText={(v) => setSettings({ ...settings, authority_phone: v })}
          onBlur={() => update({ authority_phone: settings.authority_phone })}
          placeholder="+1..."
          placeholderTextColor={colors.textMuted}
          keyboardType="phone-pad"
          testID="authority-phone"
        />

        <Text style={[styles.label, { marginTop: 14 }]}>Add Contact</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Name"
            placeholderTextColor={colors.textMuted}
            value={newContactName}
            onChangeText={setNewContactName}
            testID="contact-name"
          />
          <TextInput
            style={[styles.input, { flex: 1.4 }]}
            placeholder="+1..."
            placeholderTextColor={colors.textMuted}
            value={newContactPhone}
            onChangeText={setNewContactPhone}
            keyboardType="phone-pad"
            testID="contact-phone"
          />
        </View>
        <TouchableOpacity
          style={styles.ghostBtn}
          onPress={addContact}
          testID="add-contact-btn"
        >
          <Plus color={colors.accent} size={16} />
          <Text style={styles.ghostBtnText}>ADD CONTACT</Text>
        </TouchableOpacity>

        {settings.emergency_contacts?.length > 0 && (
          <View style={{ marginTop: 12 }}>
            {settings.emergency_contacts.map((c: any, i: number) => (
              <View key={`${c.phone}-${i}`} style={styles.contactRow}>
                <Phone color={colors.textSecondary} size={14} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.contactName}>{c.name || "Contact"}</Text>
                  <Text style={styles.contactPhone}>{c.phone}</Text>
                </View>
                <TouchableOpacity
                  onPress={() => removeContact(i)}
                  testID={`remove-contact-${i}`}
                >
                  <Trash2 color={colors.lockdown} size={16} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </GlassCard>

      {/* SMS test */}
      <GlassCard style={{ marginTop: 12 }}>
        <View style={styles.row}>
          <TestTube color={colors.accent} size={16} />
          <Text style={styles.smallTitle}>TEST SMS DISPATCH</Text>
        </View>
        <TextInput
          style={styles.input}
          value={testPhone}
          onChangeText={setTestPhone}
          placeholder="+1..."
          placeholderTextColor={colors.textMuted}
          keyboardType="phone-pad"
          testID="test-sms-phone"
        />
        <TouchableOpacity
          style={styles.ghostBtn}
          onPress={sendTest}
          testID="send-test-sms"
        >
          <Text style={styles.ghostBtnText}>SEND TEST MESSAGE</Text>
        </TouchableOpacity>
      </GlassCard>

      {/* People */}
      <View style={styles.sectionHeader}>
        <Text style={styles.section}>KNOWN PEOPLE ({profiles.length})</Text>
        <TouchableOpacity
          onPress={() => router.push("/profile/add")}
          testID="add-profile-btn"
        >
          <Plus color={colors.accent} size={20} />
        </TouchableOpacity>
      </View>
      {profiles.length === 0 ? (
        <GlassCard>
          <Users color={colors.textMuted} size={24} />
          <Text style={styles.desc}>No profiles yet. Tap + to add a person.</Text>
        </GlassCard>
      ) : (
        profiles.map((p) => (
          <GlassCard key={p.id} style={{ marginBottom: 8 }}>
            <View style={styles.headerRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.contactName}>{p.name}</Text>
                <Text style={styles.contactPhone}>{p.role.toUpperCase()}</Text>
                {p.notes ? <Text style={styles.smallNote}>{p.notes}</Text> : null}
              </View>
              <TouchableOpacity
                onPress={() => deleteProfile(p.id)}
                testID={`delete-profile-${p.id}`}
              >
                <Trash2 color={colors.lockdown} size={16} />
              </TouchableOpacity>
            </View>
          </GlassCard>
        ))
      )}

      {/* Vehicles */}
      <Text style={styles.section}>VEHICLE REGISTRY ({vehicles.length})</Text>
      {vehicles.length === 0 ? (
        <GlassCard>
          <Car color={colors.textMuted} size={24} />
          <Text style={styles.desc}>
            Vehicles detected by your cameras will appear here.
          </Text>
        </GlassCard>
      ) : (
        vehicles.map((v) => (
          <GlassCard key={v.id} style={{ marginBottom: 8 }}>
            <View style={styles.headerRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.contactName}>{v.plate || "Unknown plate"}</Text>
                <Text style={styles.contactPhone}>
                  {[v.color, v.make, v.model, v.body_type].filter(Boolean).join(" · ")}
                </Text>
                <Text style={styles.smallNote}>
                  Seen {v.sighting_count}× · last {new Date(v.last_seen).toLocaleString()}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => deleteVehicle(v.id)}
                testID={`delete-vehicle-${v.id}`}
              >
                <Trash2 color={colors.lockdown} size={16} />
              </TouchableOpacity>
            </View>
          </GlassCard>
        ))
      )}
    </ScrollView>
  );
}

function ModePicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Mode;
  onChange: (m: Mode) => void;
}) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.modePickerLabel}>{label}</Text>
      <View style={{ flexDirection: "row", gap: 4 }}>
        {(["passive", "enhanced"] as Mode[]).map((m) => {
          const active = value === m;
          const c = modeColor(m);
          return (
            <TouchableOpacity
              key={m}
              onPress={() => onChange(m)}
              style={[
                styles.modePickerBtn,
                {
                  backgroundColor: active ? c + "22" : "transparent",
                  borderColor: active ? c : colors.border,
                },
              ]}
              testID={`${label}-${m}`}
            >
              <Text
                style={{
                  color: active ? c : colors.textMuted,
                  fontSize: 9,
                  fontWeight: "800",
                  letterSpacing: 0.8,
                }}
              >
                {modeLabel(m)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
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
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: { color: colors.text, fontSize: 13, fontWeight: "800", letterSpacing: 1.2 },
  smallTitle: { color: colors.textSecondary, fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  desc: { color: colors.textSecondary, fontSize: 12, marginTop: 8, lineHeight: 18 },
  section: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    marginTop: 24,
    marginBottom: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 24,
    marginBottom: 10,
  },
  label: { color: colors.textMuted, fontSize: 10, fontWeight: "700", letterSpacing: 1, marginTop: 8 },
  input: {
    backgroundColor: colors.surfaceHigh,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 4,
    fontSize: 14,
  },
  ghostBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 10,
    marginTop: 6,
  },
  ghostBtnText: { color: colors.accent, fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  contactName: { color: colors.text, fontSize: 14, fontWeight: "700" },
  contactPhone: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  smallNote: { color: colors.textMuted, fontSize: 11, marginTop: 4 },
  modePickers: { flexDirection: "row", gap: 12, marginTop: 14 },
  modePickerLabel: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1,
    marginBottom: 6,
  },
  modePickerBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
  },
});
