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
import { User } from "lucide-react-native";
import { colors } from "../../lib/colors";
import { api } from "../../lib/api";
import GlassCard from "../../components/GlassCard";

const ROLES = ["family", "friend", "known", "banned"];

export default function AddProfile() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [role, setRole] = useState("known");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const onSave = async () => {
    if (!name.trim()) {
      Alert.alert("Name required");
      return;
    }
    setSaving(true);
    try {
      await api.createProfile({ name: name.trim(), role, notes: notes.trim() });
      router.back();
    } catch (e: any) {
      Alert.alert("Failed", e.message);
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
            <User color={colors.accent} size={20} />
            <Text style={styles.title}>NEW PROFILE</Text>
          </View>
          <Text style={styles.desc}>
            Add a person so the system can recognize and label them in event logs.
          </Text>

          <Text style={styles.label}>Name</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Full name"
            placeholderTextColor={colors.textMuted}
            testID="profile-name"
          />

          <Text style={styles.label}>Role</Text>
          <View style={styles.rolesRow}>
            {ROLES.map((r) => {
              const active = role === r;
              return (
                <TouchableOpacity
                  key={r}
                  onPress={() => setRole(r)}
                  style={[
                    styles.roleBtn,
                    {
                      borderColor: active ? colors.accent : colors.border,
                      backgroundColor: active ? colors.accent + "22" : "transparent",
                    },
                  ]}
                  testID={`role-${r}`}
                >
                  <Text
                    style={{
                      color: active ? colors.accent : colors.textMuted,
                      fontSize: 11,
                      fontWeight: "800",
                      letterSpacing: 0.5,
                    }}
                  >
                    {r.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Notes</Text>
          <TextInput
            style={[styles.input, { minHeight: 80, textAlignVertical: "top" }]}
            value={notes}
            onChangeText={setNotes}
            multiline
            placeholder="e.g. wears glasses, drives silver SUV..."
            placeholderTextColor={colors.textMuted}
            testID="profile-notes"
          />
        </GlassCard>

        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={onSave}
          disabled={saving}
          testID="save-profile"
        >
          <Text style={styles.primaryBtnText}>{saving ? "SAVING..." : "SAVE PROFILE"}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.cancelBtn} onPress={() => router.back()}>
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
  rolesRow: { flexDirection: "row", gap: 6, marginTop: 8, flexWrap: "wrap" },
  roleBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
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
