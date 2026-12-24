import { View, Text, StyleSheet } from "react-native";
import { COLORS } from "../../constants/theme";

export default function NotesScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.badge}>TODO</Text>
      <Text style={styles.title}>Coming Soon</Text>
      <Text style={styles.sub}>This module is under active development.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.background,
    padding: 20,
  },
  badge: {
    backgroundColor: COLORS.primaryLight,
    color: COLORS.primary,
    fontWeight: "bold",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 8,
  },
  title: { fontSize: 20, fontWeight: "bold", color: COLORS.text },
  sub: { color: COLORS.muted, marginTop: 4, textAlign: "center" },
});
