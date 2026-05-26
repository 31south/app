import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { colors } from "../lib/colors";
// Side-effect import: registers the background geofence task at app entry
import "../lib/backgroundGeofence";

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.text,
            headerTitleStyle: { fontWeight: "700" },
            contentStyle: { backgroundColor: colors.background },
            animation: "slide_from_right",
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="camera/[id]"
            options={{ title: "Camera Detail", presentation: "card" }}
          />
          <Stack.Screen
            name="camera/add"
            options={{ title: "Add Camera", presentation: "modal" }}
          />
          <Stack.Screen
            name="event/[id]"
            options={{ title: "Event Detail" }}
          />
          <Stack.Screen
            name="lockdown"
            options={{
              title: "EMERGENCY LOCKDOWN",
              presentation: "modal",
              headerStyle: { backgroundColor: "#1a0606" },
              headerTitleStyle: { color: colors.lockdown, fontWeight: "800", letterSpacing: 1 },
            }}
          />
          <Stack.Screen
            name="profile/add"
            options={{ title: "Add Person", presentation: "modal" }}
          />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
