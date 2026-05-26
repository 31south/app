import React from "react";
import { View, StyleSheet, ViewStyle } from "react-native";
import { colors } from "../lib/colors";

interface GlassCardProps {
  children: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
  accentColor?: string;
}

/** Tactical-glassmorphism card with subtle border + soft shadow. */
export default function GlassCard({ children, style, accentColor }: GlassCardProps) {
  return (
    <View
      style={[
        styles.card,
        accentColor ? { borderColor: accentColor + "40" } : null,
        style as any,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 4,
  },
});
