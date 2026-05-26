import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { colors, modeColor, modeLabel } from "../lib/colors";

interface ModeChipProps {
  mode: string;
  size?: "sm" | "md";
}

export default function ModeChip({ mode, size = "md" }: ModeChipProps) {
  const c = modeColor(mode);
  return (
    <View
      style={[
        styles.chip,
        size === "sm" ? styles.chipSm : null,
        { backgroundColor: c + "22", borderColor: c + "55" },
      ]}
      testID={`mode-chip-${mode}`}
    >
      <View style={[styles.dot, { backgroundColor: c }]} />
      <Text
        style={[
          styles.text,
          size === "sm" ? styles.textSm : null,
          { color: c },
        ]}
      >
        {modeLabel(mode)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    gap: 6,
    alignSelf: "flex-start",
  },
  chipSm: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  text: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
  },
  textSm: { fontSize: 10 },
});
