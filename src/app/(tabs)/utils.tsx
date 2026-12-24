//src/app/(tabs)//utils.tsx
import { Href } from "expo-router";
import { ListRenderItem } from "react-native";
interface ToolItem {
  id: string;
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  route?: Href;
  active: boolean;
}

import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../../constants/theme";

const TOOLS: ToolItem[] = [
  {
    id: "1",
    title: "Quadratic Equation",
    icon: "analytics-outline",
    route: "/utils/quadratic",
    active: true,
  },
  {
    id: "2",
    title: "Scientific Calculator",
    icon: "calculator-outline",
    route: "/utils/scientific",
    active: true,
  },

  {
    id: "3",
    title: "Multiplication Game",
    icon: "game-controller-outline",
    route: "/utils/multiplication-game",
    active: true,
  },

  {
    id: "4",
    title: "Simple Interest",
    icon: "cash-outline",
    route: "/utils/simple-interest",
    active: true,
  },

  {
    id: "5",
    title: "Compound Interest",
    icon: "trending-up-outline",
    route: "/utils/compound-interest",
    active: true,
  },

  {
    id: "6",
    title: "Amortization",
    icon: "calendar-outline",
    route: "/utils/amortization",
    active: true,
  },

  {
    id: "7",
    title: "Central Tendency (Raw)",
    icon: "stats-chart-outline",
    route: "/utils/central-tendency-raw",
    active: true,
  },

  {
    id: "8",
    title: "Central Tendency (Table)",
    icon: "grid-outline",
    route: "/utils/central-tendency-tabulated",
    active: true,
  },

  {
    id: "9",
    title: "Central Tendency (Grouped)",
    icon: "bar-chart-outline",
    route: "/utils/central-tendency-grouped",
    active: true,
  },

  {
    id: "10",
    title: "Dispersion (Ungrouped)",
    icon: "pulse-outline",
    route: "/utils/dispersion-ungrouped",
    active: true,
  },

  {
    id: "11",
    title: "Dispersion (Grouped)",
    icon: "layers-outline",
    route: "/utils/dispersion-grouped",
    active: true,
  },

  {
    id: "12",
    title: "Unit & Science Converter",
    icon: "swap-horizontal-outline",
    route: "/utils/unit-converter",
    active: true,
  },
];

export default function UtilsScreen() {
  const router = useRouter();

  const renderItem: ListRenderItem<ToolItem> = ({ item }) => (
    <TouchableOpacity
      disabled={!item.active}
      onPress={() => item.route && router.push(item.route)}
      style={[styles.card, !item.active && styles.cardDisabled]}
    >
      <View style={[styles.iconWrap, !item.active && styles.iconWrapDisabled]}>
        <Ionicons
          name={item.icon}
          size={26}
          color={item.active ? COLORS.primary : COLORS.muted}
        />
      </View>
      <Text style={[styles.cardTitle, !item.active && styles.textDisabled]}>
        {item.title}
      </Text>
      {!item.active && <Text style={styles.soonTag}>Soon</Text>}
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Offline Math & Study Tools</Text>
      <FlatList
        data={TOOLS}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={styles.row}
        renderItem={renderItem}
        contentContainerStyle={{ paddingBottom: 24 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, padding: 16 },
  header: {
    fontSize: 16,
    fontWeight: "600",
    color: COLORS.muted,
    marginBottom: 12,
  },
  row: { justifyContent: "space-between", marginBottom: 12 },
  card: {
    width: "48%",
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
  },
  cardDisabled: {
    backgroundColor: "#F1F5F9",
    borderColor: COLORS.disabled,
    opacity: 0.65,
  },
  iconWrap: {
    backgroundColor: COLORS.primaryLight,
    padding: 12,
    borderRadius: 50,
    marginBottom: 10,
  },
  iconWrapDisabled: { backgroundColor: "#E2E8F0" },
  cardTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
    textAlign: "center",
  },
  textDisabled: { color: COLORS.muted },
  soonTag: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 4,
    fontWeight: "600",
  },
});
