/**
 * SentinelGuard color palette - Tactical Glassmorphism dark theme.
 * Semantic posture states: green=passive, amber=enhanced, red=lockdown.
 */
export const colors = {
  // Base
  background: "#0A0A0A",
  surface: "#141414",
  surfaceElevated: "#1C1C1C",
  surfaceHigh: "#242424",
  border: "rgba(255,255,255,0.08)",
  borderStrong: "rgba(255,255,255,0.16)",

  // Text
  text: "#F5F5F5",
  textSecondary: "#A0A0A0",
  textMuted: "#666666",

  // Accent
  accent: "#22D3EE", // cyan
  accentDim: "rgba(34,211,238,0.15)",

  // Posture mode semantic colors
  passive: "#22C55E", // green
  passiveDim: "rgba(34,197,94,0.15)",
  passiveBg: "rgba(34,197,94,0.08)",

  enhanced: "#F59E0B", // amber
  enhancedDim: "rgba(245,158,11,0.15)",
  enhancedBg: "rgba(245,158,11,0.08)",

  lockdown: "#EF4444", // red
  lockdownDim: "rgba(239,68,68,0.15)",
  lockdownBg: "rgba(239,68,68,0.08)",

  // Severity
  sevLow: "#22C55E",
  sevMedium: "#F59E0B",
  sevHigh: "#FB7185",
  sevCritical: "#EF4444",
};

export const modeColor = (mode: string) => {
  if (mode === "enhanced") return colors.enhanced;
  if (mode === "lockdown") return colors.lockdown;
  return colors.passive;
};

export const modeBg = (mode: string) => {
  if (mode === "enhanced") return colors.enhancedBg;
  if (mode === "lockdown") return colors.lockdownBg;
  return colors.passiveBg;
};

export const modeDim = (mode: string) => {
  if (mode === "enhanced") return colors.enhancedDim;
  if (mode === "lockdown") return colors.lockdownDim;
  return colors.passiveDim;
};

export const modeLabel = (mode: string) => {
  if (mode === "enhanced") return "ENHANCED";
  if (mode === "lockdown") return "LOCKDOWN";
  return "PASSIVE";
};

export const severityColor = (sev: string) => {
  switch (sev) {
    case "critical":
      return colors.sevCritical;
    case "high":
      return colors.sevHigh;
    case "medium":
      return colors.sevMedium;
    default:
      return colors.sevLow;
  }
};
