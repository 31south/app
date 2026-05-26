import { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { Activity, Trash2, Filter } from "lucide-react-native";
import { colors, severityColor } from "../../lib/colors";
import { api } from "../../lib/api";
import ModeChip from "../../components/ModeChip";
import GlassCard from "../../components/GlassCard";

const FILTERS = ["all", "passive", "enhanced", "lockdown"] as const;

export default function Events() {
  const router = useRouter();
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");

  const load = useCallback(async () => {
    try {
      const params = filter === "all" ? {} : { mode: filter };
      const data = await api.listEvents({ ...params, limit: 200 });
      setEvents(data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filter]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onCleanup = async () => {
    await api.cleanup();
    load();
  };

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Filter row */}
      <View style={styles.filterRow}>
        <Filter color={colors.textMuted} size={14} />
        {FILTERS.map((f) => (
          <TouchableOpacity
            key={f}
            onPress={() => setFilter(f)}
            style={[styles.filter, filter === f && styles.filterActive]}
            testID={`filter-${f}`}
          >
            <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
              {f.toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
        <View style={{ flex: 1 }} />
        <TouchableOpacity onPress={onCleanup} testID="cleanup-btn">
          <Trash2 color={colors.textMuted} size={16} />
        </TouchableOpacity>
      </View>

      <FlatList
        data={events}
        keyExtractor={(e) => e.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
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
        ListEmptyComponent={
          <GlassCard style={{ marginTop: 60 }}>
            <Activity color={colors.textMuted} size={32} />
            <Text style={styles.emptyTitle}>No events to show</Text>
            <Text style={styles.emptyDesc}>
              When your cameras detect activity, events appear here.
            </Text>
          </GlassCard>
        }
        renderItem={({ item }) => {
          const sev = severityColor(item.severity);
          return (
            <TouchableOpacity
              onPress={() => router.push(`/event/${item.id}`)}
              activeOpacity={0.85}
              testID={`event-${item.id}`}
            >
              <GlassCard accentColor={sev}>
                <View style={styles.row}>
                  <ModeChip mode={item.mode} size="sm" />
                  <View
                    style={[
                      styles.sevPill,
                      { backgroundColor: sev + "22", borderColor: sev + "55" },
                    ]}
                  >
                    <Text style={[styles.sevText, { color: sev }]}>
                      {String(item.severity).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }} />
                  <Text style={styles.time}>
                    {new Date(item.timestamp).toLocaleString()}
                  </Text>
                </View>
                <Text style={styles.summary} numberOfLines={3}>
                  {item.summary || item.event_type}
                </Text>
                <View style={styles.metaRow}>
                  <Text style={styles.meta}>
                    {item.camera_name} · {item.event_type}
                  </Text>
                  {item.alarm_triggered && (
                    <Text style={[styles.meta, { color: colors.lockdown }]}>
                      ALARM
                    </Text>
                  )}
                  {item.sms_dispatched && (
                    <Text style={[styles.meta, { color: colors.enhanced }]}>
                      SMS SENT
                    </Text>
                  )}
                </View>
                {(item.persons?.length > 0 || item.vehicles?.length > 0) && (
                  <View style={styles.chipsRow}>
                    {item.persons?.slice(0, 3).map((p: any, i: number) => (
                      <View key={`p${i}`} style={styles.detChip}>
                        <Text style={styles.detText}>
                          {p.name || "Person"}
                        </Text>
                      </View>
                    ))}
                    {item.vehicles?.slice(0, 2).map((v: any, i: number) => (
                      <View
                        key={`v${i}`}
                        style={[styles.detChip, { borderColor: colors.enhanced + "55" }]}
                      >
                        <Text style={[styles.detText, { color: colors.enhanced }]}>
                          {v.plate || v.description || [v.color, v.body_type].filter(Boolean).join(" ") || "Vehicle"}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </GlassCard>
            </TouchableOpacity>
          );
        }}
      />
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
  filterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  filter: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterActive: { backgroundColor: colors.accent + "22", borderColor: colors.accent },
  filterText: { fontSize: 10, color: colors.textMuted, fontWeight: "700", letterSpacing: 0.5 },
  filterTextActive: { color: colors.accent },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  sevPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
  sevText: { fontSize: 9, fontWeight: "800", letterSpacing: 0.8 },
  time: { color: colors.textMuted, fontSize: 11 },
  summary: { color: colors.text, fontSize: 14, marginTop: 10, lineHeight: 20 },
  metaRow: { flexDirection: "row", gap: 12, marginTop: 8, flexWrap: "wrap" },
  meta: { color: colors.textMuted, fontSize: 11, fontWeight: "600" },
  chipsRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  detChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.accent + "55",
    backgroundColor: colors.accent + "11",
  },
  detText: { color: colors.accent, fontSize: 10, fontWeight: "700" },
  emptyTitle: { color: colors.text, fontSize: 16, fontWeight: "700", marginTop: 12 },
  emptyDesc: { color: colors.textSecondary, fontSize: 13, marginTop: 8 },
});
