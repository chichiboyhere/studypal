import { Stack } from "expo-router";
import { COLORS } from "../constants/theme";
import { AuthProvider } from "../providers/AuthProvider";

export default function RootLayout() {
  return (
    <AuthProvider>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: COLORS.primary },
          headerTintColor: "#fff",
          headerTitleStyle: { fontWeight: "bold" },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="utils/quadratic"
          options={{ title: "Quadratic Equation" }}
        />
        <Stack.Screen
          name="utils/simple-interest"
          options={{ title: "Simple Interest" }}
        />
        <Stack.Screen
          name="utils/compound-interest"
          options={{ title: "Compound Interest" }}
        />
        <Stack.Screen
          name="utils/scientific"
          options={{ title: "Scientific Calculator" }}
        />
        <Stack.Screen
          name="utils/amortization"
          options={{ title: "Amortization Calculator" }}
        />
        <Stack.Screen
          name="utils/multiplication-game"
          options={{ title: "Multiplication Speed Drill" }}
        />
        <Stack.Screen
          name="utils/central-tendency-raw"
          options={{ title: "Central Tendency (Raw)" }}
        />
        <Stack.Screen
          name="utils/central-tendency-tabulated"
          options={{ title: "Central Tendency (Table)" }}
        />
        <Stack.Screen
          name="utils/central-tendency-grouped"
          options={{ title: "Central Tendency (Grouped)" }}
        />
        <Stack.Screen
          name="utils/dispersion-ungrouped"
          options={{ title: "Dispersion (Ungrouped)" }}
        />
        <Stack.Screen
          name="utils/dispersion-grouped"
          options={{ title: "Dispersion (Grouped)" }}
        />
        <Stack.Screen
          name="utils/unit-converter"
          options={{ title: "Unit & Science Converter" }}
        />
      </Stack>
    </AuthProvider>
  );
}
