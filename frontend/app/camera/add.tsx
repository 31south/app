import { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { Video } from "lucide-react-native";
import { colors } from "../../lib/colors";
import { api } from "../../lib/api";
import GlassCard from "../../components/GlassCard";

export default function AddCamera() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [rtsp, setRtsp] = useState("");
  const [zone, setZone] = useState("");
  const [saving, setSaving] = useState(false);

  const onSave = async () => {
    if (!name.trim() || !rtsp.trim()) {
      Alert.alert("Required fields", "Name and RTSP/ONVIF URL are required.");
      return;
    }
    setSaving(true);
    try {
      await api.createCamera({
        name: name.trim(),
        rtsp_url: rtsp.trim(),
        zone: zone.trim() || "Default",
      });
      router.back();
    } catch (e: any) {
      Alert.alert("Failed to add camera", e.message);
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <GlassCard>
          <View style={styles.headRow}>
            <Video color={colors.accent} size={22} />
            <Text style={styles.title}>NEW CAMERA</Text>
          </View>
          <Text style={styles.desc}>
            Add an RTSP or ONVIF camera stream. The system will capture frames and analyze
            them with AI vision based on your current security posture.
          </Text>

          <Text style={styles.label}>Camera name</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="e.g. Front Door"
            placeholderTextColor={colors.textMuted}
            testID="cam-name"
          />

          <Text style={styles.label}>Zone</Text>
          <TextInput
            style={styles.input}
            value={zone}
            onChangeText={setZone}
            placeholder="e.g. Entrance, Driveway, Backyard"
            placeholderTextColor={colors.textMuted}
            testID="cam-zone"
          />

          <Text style={styles.label}>RTSP / ONVIF URL</Text>
          <TextInput
            style={[styles.input, { fontFamily: "monospace", fontSize: 12 }]}
            value={rtsp}
            onChangeText={setRtsp}
            placeholder="rtsp://user:pass@192.168.1.10:554/stream"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            multiline
            testID="cam-rtsp"
          />
          <Text style={styles.hint}>
            Examples: rtsp://192.168.1.10:554/h264 · onvif://camera.local/stream1
          </Text>
        </GlassCard>

        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={onSave}
          disabled={saving}
          testID="save-camera"
        >
          <Text style={styles.primaryBtnText}>
            {saving ? "SAVING..." : "ADD CAMERA"}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.cancelBtn}
          onPress={() => router.back()}
          testID="cancel-add-camera"
        >
          <Text style={styles.cancelText}>CANCEL</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  headRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  title: { color: colors.text, fontSize: 14, fontWeight: "800", letterSpacing: 1.5 },
  desc: { color: colors.textSecondary, fontSize: 13, marginTop: 10, lineHeight: 19 },
  label: { color: colors.textMuted, fontSize: 10, fontWeight: "700", letterSpacing: 1, marginTop: 14 },
  input: {
    backgroundColor: colors.surfaceHigh,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 6,
    fontSize: 14,
  },
  hint: { color: colors.textMuted, fontSize: 10, marginTop: 6 },
  primaryBtn: {
    backgroundColor: colors.accent,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 20,
  },
  primaryBtnText: { color: "#000", fontSize: 13, fontWeight: "800", letterSpacing: 1.5 },
  cancelBtn: { paddingVertical: 14, alignItems: "center", marginTop: 8 },
  cancelText: { color: colors.textMuted, fontSize: 12, fontWeight: "700", letterSpacing: 1 },
});
