import { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from "react-native";
import * as Location from "expo-location";
import { MapPin, Target, Crosshair, Save, Trash2 } from "lucide-react-native";
import { colors, modeColor, modeLabel } from "../../lib/colors";
import { api } from "../../lib/api";
import GlassCard from "../../components/GlassCard";

export default function GeofenceTab() {
  const [loading, setLoading] = useState(true);
  const [gf, setGf] = useState<any>(null);
  const [check, setCheck] = useState<any>(null);
  const [permGranted, setPermGranted] = useState(false);
  const [coords, setCoords] = useState<any>(null);

  const [name, setName] = useState("Home");
  const [radius, setRadius] = useState("150");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [active, setActive] = useState(true);

  const load = async () => {
    try {
      const data = await api.getGeofence();
      if (data) {
        setGf(data);
        setName(data.name || "Home");
        setRadius(String(data.radius || 150));
        setLat(String(data.latitude));
        setLng(String(data.longitude));
        setActive(data.active);
      }
      const { status } = await Location.getForegroundPermissionsAsync();
      setPermGranted(status === "granted");
      if (status === "granted") {
        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });
        setCoords(loc.coords);
        if (data) {
          const c = await api.checkGeofence(loc.coords.latitude, loc.coords.longitude);
          setCheck(c);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const requestPermission = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    setPermGranted(status === "granted");
    if (status === "granted") load();
  };

  const useMyLocation = async () => {
    if (!permGranted) {
      requestPermission();
      return;
    }
    const loc = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });
    setCoords(loc.coords);
    setLat(loc.coords.latitude.toFixed(6));
    setLng(loc.coords.longitude.toFixed(6));
  };

  const onSave = async () => {
    const latN = parseFloat(lat);
    const lngN = parseFloat(lng);
    const radN = parseFloat(radius);
    if (isNaN(latN) || isNaN(lngN) || isNaN(radN)) {
      Alert.alert("Invalid input", "Please fill all numeric fields.");
      return;
    }
    const data = await api.setGeofence({
      name,
      latitude: latN,
      longitude: lngN,
      radius: radN,
      active,
    });
    setGf(data);
    if (coords) {
      const c = await api.checkGeofence(coords.latitude, coords.longitude);
      setCheck(c);
    }
    Alert.alert("Saved", "Geofence updated.");
  };

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
    >
      {/* Status card */}
      <GlassCard
        accentColor={check?.inside ? colors.passive : colors.enhanced}
        style={{ marginBottom: 16 }}
      >
        <View style={styles.row}>
          <MapPin
            color={check?.inside ? colors.passive : colors.enhanced}
            size={22}
          />
          <Text style={styles.title}>HOME ZONE STATUS</Text>
        </View>
        {!permGranted ? (
          <View>
            <Text style={styles.desc}>
              Location permission is required for geofence auto mode-switching. Your precise
              location is checked locally — no location data is stored.
            </Text>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={requestPermission}
              testID="grant-location-btn"
            >
              <Text style={styles.primaryBtnText}>GRANT LOCATION ACCESS</Text>
            </TouchableOpacity>
          </View>
        ) : !gf ? (
          <Text style={styles.desc}>
            No geofence configured yet. Use the form below to set up your home zone.
          </Text>
        ) : (
          <View style={{ marginTop: 8 }}>
            <Text style={styles.bigStat}>
              {check?.inside ? "INSIDE" : "OUTSIDE"}
            </Text>
            <Text style={styles.desc}>
              {check?.distance_m}m from home · {check?.radius_m}m radius
            </Text>
            {check?.current_mode && (
              <Text style={[styles.desc, { color: modeColor(check.current_mode) }]}>
                Current posture: {modeLabel(check.current_mode)}
              </Text>
            )}
          </View>
        )}
      </GlassCard>

      {/* Configure */}
      <Text style={styles.sectionTitle}>CONFIGURE HOME ZONE</Text>
      <GlassCard>
        <Text style={styles.label}>Name</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          style={styles.input}
          placeholder="Home"
          placeholderTextColor={colors.textMuted}
          testID="geofence-name"
        />

        <View style={styles.coordRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Latitude</Text>
            <TextInput
              value={lat}
              onChangeText={setLat}
              style={styles.input}
              keyboardType="numbers-and-punctuation"
              placeholder="37.7749"
              placeholderTextColor={colors.textMuted}
              testID="geofence-lat"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Longitude</Text>
            <TextInput
              value={lng}
              onChangeText={setLng}
              style={styles.input}
              keyboardType="numbers-and-punctuation"
              placeholder="-122.4194"
              placeholderTextColor={colors.textMuted}
              testID="geofence-lng"
            />
          </View>
        </View>

        <TouchableOpacity
          onPress={useMyLocation}
          style={styles.ghostBtn}
          testID="use-my-location-btn"
        >
          <Crosshair color={colors.accent} size={16} />
          <Text style={styles.ghostBtnText}>USE MY CURRENT LOCATION</Text>
        </TouchableOpacity>

        <Text style={styles.label}>Radius (meters)</Text>
        <TextInput
          value={radius}
          onChangeText={setRadius}
          style={styles.input}
          keyboardType="numeric"
          placeholder="150"
          placeholderTextColor={colors.textMuted}
          testID="geofence-radius"
        />

        <TouchableOpacity
          style={[styles.primaryBtn, { marginTop: 20 }]}
          onPress={onSave}
          testID="save-geofence"
        >
          <Save color="#000" size={16} />
          <Text style={[styles.primaryBtnText, { color: "#000", marginLeft: 6 }]}>
            SAVE GEOFENCE
          </Text>
        </TouchableOpacity>
      </GlassCard>

      <GlassCard style={{ marginTop: 16 }}>
        <View style={styles.row}>
          <Target color={colors.textMuted} size={16} />
          <Text style={styles.smallTitle}>AUTO MODE SWITCHING</Text>
        </View>
        <Text style={styles.desc}>
          When enabled, your security posture automatically switches based on your geofence
          location. Configure inside/outside modes in Settings.
        </Text>
      </GlassCard>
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
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  title: { color: colors.text, fontSize: 13, fontWeight: "800", letterSpacing: 1.5 },
  smallTitle: { color: colors.textSecondary, fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  bigStat: { color: colors.text, fontSize: 32, fontWeight: "900", letterSpacing: 2 },
  desc: { color: colors.textSecondary, fontSize: 13, marginTop: 10, lineHeight: 19 },
  sectionTitle: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    marginBottom: 10,
  },
  label: { color: colors.textMuted, fontSize: 11, fontWeight: "700", letterSpacing: 1, marginTop: 10 },
  input: {
    backgroundColor: colors.surfaceHigh,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 6,
    fontSize: 15,
  },
  coordRow: { flexDirection: "row", gap: 10 },
  primaryBtn: {
    backgroundColor: colors.accent,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    marginTop: 16,
  },
  primaryBtnText: { color: "#000", fontSize: 13, fontWeight: "800", letterSpacing: 1.5 },
  ghostBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 10,
    marginTop: 4,
  },
  ghostBtnText: { color: colors.accent, fontSize: 11, fontWeight: "700", letterSpacing: 1 },
});
