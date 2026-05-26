import { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { Video, Plus, Circle } from "lucide-react-native";
import { colors } from "../../lib/colors";
import { api } from "../../lib/api";
import GlassCard from "../../components/GlassCard";

export default function Cameras() {
  const router = useRouter();
  const [cameras, setCameras] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api.listCameras();
      setCameras(data);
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

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  const renderItem = ({ item }: any) => (
    <TouchableOpacity
      onPress={() => router.push(`/camera/${item.id}`)}
      style={styles.tile}
      activeOpacity={0.85}
      testID={`camera-tile-${item.id}`}
    >
      <View style={styles.thumb}>
        {item.last_snapshot ? (
          <Image
            source={{ uri: `data:image/jpeg;base64,${item.last_snapshot}` }}
            style={styles.thumbImg}
          />
        ) : (
          <View style={styles.thumbEmpty}>
            <Video color={colors.textMuted} size={28} />
            <Text style={styles.thumbEmptyText}>NO SNAPSHOT</Text>
          </View>
        )}
        <View style={styles.statusBadge}>
          <Circle
            color={item.active ? colors.passive : colors.textMuted}
            size={8}
            fill={item.active ? colors.passive : colors.textMuted}
          />
          <Text style={styles.statusText}>{item.active ? "LIVE" : "OFF"}</Text>
        </View>
      </View>
      <View style={styles.meta}>
        <Text style={styles.tileName} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.tileZone} numberOfLines={1}>
          {item.zone}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={cameras}
        keyExtractor={(c) => c.id}
        renderItem={renderItem}
        numColumns={2}
        columnWrapperStyle={{ gap: 12 }}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 90 }}
        ListEmptyComponent={
          <GlassCard style={{ marginTop: 40 }}>
            <Video color={colors.textMuted} size={32} />
            <Text style={styles.emptyTitle}>No cameras added yet</Text>
            <Text style={styles.emptyDesc}>
              Add an RTSP/ONVIF camera to start monitoring. The system will analyze frames
              with AI vision according to your security posture.
            </Text>
          </GlassCard>
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={colors.accent}
          />
        }
      />
      <TouchableOpacity
        style={styles.fab}
        onPress={() => router.push("/camera/add")}
        activeOpacity={0.85}
        testID="add-camera-fab"
      >
        <Plus color="#000" size={26} />
      </TouchableOpacity>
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
  tile: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },
  thumb: { aspectRatio: 4 / 3, backgroundColor: colors.surfaceHigh, position: "relative" },
  thumbImg: { width: "100%", height: "100%" },
  thumbEmpty: { flex: 1, justifyContent: "center", alignItems: "center", gap: 6 },
  thumbEmptyText: { color: colors.textMuted, fontSize: 9, fontWeight: "700", letterSpacing: 1 },
  statusBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusText: { color: "#fff", fontSize: 9, fontWeight: "800", letterSpacing: 0.8 },
  meta: { padding: 10 },
  tileName: { color: colors.text, fontSize: 13, fontWeight: "700" },
  tileZone: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  emptyTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "700",
    marginTop: 12,
  },
  emptyDesc: { color: colors.textSecondary, fontSize: 13, marginTop: 8, lineHeight: 19 },
  fab: {
    position: "absolute",
    right: 20,
    bottom: 88,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.accent,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: colors.accent,
    shadowOpacity: 0.5,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
});
