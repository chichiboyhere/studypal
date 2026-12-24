import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  ScrollView,
  StyleSheet,
  LayoutAnimation,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../../constants/theme";

interface InputRow {
  id: string;
  value: string;
  frequency: string;
}

interface ComputedRow {
  x: number;
  f: number;
  fx: number;
  cf: number;
}

interface TabulatedResult {
  sumF: string;
  sumFx: string;
  mean: string;
  median: string;
  mode: string;
  table: ComputedRow[];
  steps: string[];
}

export default function CentralTendencyTabulated() {
  const [rows, setRows] = useState<InputRow[]>([
    { id: "1", value: "", frequency: "" },
    { id: "2", value: "", frequency: "" },
    { id: "3", value: "", frequency: "" },
  ]);
  const [result, setResult] = useState<TabulatedResult | null>(null);
  const [showWorking, setShowWorking] = useState(false);

  const fmt = (n: number): string =>
    Number.isInteger(n) ? n.toString() : Number(n.toFixed(4)).toString();

  function addRow() {
    const newId = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setRows((prev) => [...prev, { id: newId, value: "", frequency: "" }]);
  }

  function removeRow(id: string) {
    if (rows.length <= 1) {
      Alert.alert("Minimum Row", "At least one row is required.");
      return;
    }
    setRows((prev) => prev.filter((r) => r.id !== id));
  }

  function updateRow(id: string, field: "value" | "frequency", text: string) {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: text } : r)),
    );
  }

  function handleCalculate() {
    if (rows.some((r) => r.value.trim() === "" || r.frequency.trim() === "")) {
      Alert.alert(
        "Incomplete Table",
        "Please fill in both Value (x) and Frequency (f) for all rows.",
      );
      return;
    }

    const groupedMap = new Map<number, number>();

    for (let idx = 0; idx < rows.length; idx++) {
      const x = parseFloat(rows[idx].value);
      const f = parseFloat(rows[idx].frequency);

      if (isNaN(x) || isNaN(f)) {
        Alert.alert(
          "Invalid Entry",
          `Row ${idx + 1} contains an invalid number.`,
        );
        return;
      }
      if (f <= 0) {
        Alert.alert(
          "Invalid Frequency",
          `Frequency in Row ${idx + 1} must be greater than 0.`,
        );
        return;
      }
      groupedMap.set(x, (groupedMap.get(x) || 0) + f);
    }

    // Sort ascending by Value (x)
    const sortedKeys = Array.from(groupedMap.keys()).sort((a, b) => a - b);

    let runningCf = 0;
    let totalFx = 0;
    const table: ComputedRow[] = sortedKeys.map((x) => {
      const f = groupedMap.get(x)!;
      const fx = x * f;
      runningCf += f;
      totalFx += fx;
      return { x, f, fx, cf: runningCf };
    });

    const N = runningCf;

    // 1. Mean
    const meanVal = totalFx / N;

    // 2. Median using Cumulative Frequency (cf)
    const getNthItem = (pos: number): number => {
      for (const row of table) {
        if (row.cf >= pos) return row.x;
      }
      return table[table.length - 1].x;
    };

    let medianVal = 0;
    let medianStep = "";

    if (Number.isInteger(N) && N % 2 === 0) {
      const pos1 = N / 2;
      const pos2 = N / 2 + 1;
      const val1 = getNthItem(pos1);
      const val2 = getNthItem(pos2);
      medianVal = (val1 + val2) / 2;
      medianStep =
        `   Total Frequency Σf = ${fmt(N)} (Even)\n` +
        `   Median positions = ${pos1}th and ${pos2}th items\n` +
        `   From cf column: ${pos1}th = ${fmt(val1)}, ${pos2}th = ${fmt(val2)}\n` +
        `   Median = (${fmt(val1)} + ${fmt(val2)}) / 2 = ${fmt(medianVal)}`;
    } else {
      const pos = (N + 1) / 2;
      medianVal = getNthItem(pos);
      medianStep =
        `   Total Frequency Σf = ${fmt(N)}\n` +
        `   Median position = (Σf + 1) / 2 = (${fmt(N)} + 1) / 2 = ${fmt(pos)}th item\n` +
        `   First row where cf ≥ ${fmt(pos)} gives Median = ${fmt(medianVal)}`;
    }

    // 3. Mode (value(s) with highest frequency)
    let maxF = 0;
    for (const row of table) {
      if (row.f > maxF) maxF = row.f;
    }
    const modes = table.filter((r) => r.f === maxF).map((r) => r.x);

    let modeText = "";
    if (modes.length === table.length) {
      modeText = "No Mode (all frequencies equal)";
    } else if (modes.length === 1) {
      modeText = `${fmt(modes[0])} (f = ${fmt(maxF)})`;
    } else {
      modeText = `${modes.map(fmt).join(", ")} (each f = ${fmt(maxF)})`;
    }

    const workSteps = [
      `1. Totals from Frequency Table:\n   Σf = ${fmt(N)},   Σfx = ${fmt(totalFx)}`,
      `2. Calculate Mean (x̄ = Σfx / Σf):\n   x̄ = ${fmt(totalFx)} / ${fmt(N)} = ${fmt(meanVal)}`,
      `3. Calculate Median (using Cumulative Frequency cf):\n${medianStep}`,
      `4. Calculate Mode:\n   Highest frequency is f = ${fmt(maxF)}\n   Mode = ${modeText}`,
    ];

    setResult({
      sumF: fmt(N),
      sumFx: fmt(totalFx),
      mean: fmt(meanVal),
      median: fmt(medianVal),
      mode: modeText,
      table,
      steps: workSteps,
    });
    setShowWorking(false);
  }
  function toggleWorking() {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setShowWorking((prev) => !prev);
  }

  function handleReset() {
    setRows([
      { id: "1", value: "", frequency: "" },
      { id: "2", value: "", frequency: "" },
      { id: "3", value: "", frequency: "" },
    ]);
    setResult(null);
    setShowWorking(false);
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 32 }}
    >
      <View style={styles.card}>
        <Text style={styles.instruction}>
          Enter each value (x) and its frequency (f) below:
        </Text>

        {/* Column Headers */}
        <View style={styles.tableHeaderRow}>
          <Text style={[styles.colHeader, { flex: 1 }]}>Value (x)</Text>
          <Text style={[styles.colHeader, { flex: 1 }]}>Freq (f)</Text>
          <View style={{ width: 38 }} />
        </View>

        {/* Dynamic Input Rows */}
        {rows.map((row) => (
          <View key={row.id} style={styles.inputRow}>
            <TextInput
              style={styles.cellInput}
              placeholder="x"
              placeholderTextColor={COLORS.muted}
              keyboardType="numbers-and-punctuation"
              value={row.value}
              onChangeText={(text) => updateRow(row.id, "value", text)}
            />
            <TextInput
              style={styles.cellInput}
              placeholder="f"
              placeholderTextColor={COLORS.muted}
              keyboardType="decimal-pad"
              value={row.frequency}
              onChangeText={(text) => updateRow(row.id, "frequency", text)}
            />
            <TouchableOpacity
              style={styles.delBtn}
              onPress={() => removeRow(row.id)}
            >
              <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
            </TouchableOpacity>
          </View>
        ))}

        {/* Add Row Button */}
        <TouchableOpacity style={styles.addRowBtn} onPress={addRow}>
          <Ionicons
            name="add-circle-outline"
            size={18}
            color={COLORS.primary}
          />
          <Text style={styles.addRowText}>Add Row</Text>
        </TouchableOpacity>

        {/* Calculate / Reset */}
        <View style={styles.btnRow}>
          <TouchableOpacity onPress={handleCalculate} style={styles.calcBtn}>
            <Text style={styles.btnText}>Calculate</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleReset} style={styles.resetBtn}>
            <Text style={styles.btnText}>Reset</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Results Card */}
      {result && (
        <View style={styles.resultCard}>
          <View style={styles.metaRow}>
            <Text style={styles.metaBadge}>Σf = {result.sumF}</Text>
            <Text style={styles.metaBadge}>Σfx = {result.sumFx}</Text>
          </View>

          <View style={styles.metricRow}>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Mean (x̄)</Text>
              <Text style={styles.metricValue}>{result.mean}</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Median</Text>
              <Text style={styles.metricValue}>{result.median}</Text>
            </View>
          </View>

          <View style={styles.modeBox}>
            <Text style={styles.metricLabel}>Mode</Text>
            <Text style={styles.modeValue}>{result.mode}</Text>
          </View>

          <TouchableOpacity
            style={styles.workingToggle}
            onPress={toggleWorking}
          >
            <Text style={styles.workingToggleText}>
              {showWorking ? "Hide Working & Table" : "Show Working & Table"}
            </Text>
            <Ionicons
              name={showWorking ? "chevron-up" : "chevron-down"}
              size={18}
              color={COLORS.primary}
            />
          </TouchableOpacity>

          {showWorking && (
            <View style={styles.stepsBox}>
              {/* Computed Frequency Table */}
              <View style={styles.compTable}>
                <View style={styles.compHeader}>
                  <Text style={styles.compHeadCell}>x</Text>
                  <Text style={styles.compHeadCell}>f</Text>
                  <Text style={styles.compHeadCell}>fx</Text>
                  <Text style={styles.compHeadCell}>cf</Text>
                </View>
                {result.table.map((r, i) => (
                  <View
                    key={i}
                    style={[styles.compRow, i % 2 === 1 && styles.compRowAlt]}
                  >
                    <Text style={styles.compCell}>{fmt(r.x)}</Text>
                    <Text style={styles.compCell}>{fmt(r.f)}</Text>
                    <Text style={styles.compCell}>{fmt(r.fx)}</Text>
                    <Text style={[styles.compCell, { fontWeight: "700" }]}>
                      {fmt(r.cf)}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Step-by-step text */}
              {result.steps.map((step, index) => (
                <Text key={index} style={styles.stepText}>
                  {step}
                </Text>
              ))}
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, padding: 16 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  instruction: { fontSize: 14, color: COLORS.muted, marginBottom: 12 },
  tableHeaderRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 6,
    paddingHorizontal: 2,
  },
  colHeader: { fontSize: 13, fontWeight: "700", color: COLORS.text },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  cellInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    fontSize: 15,
    backgroundColor: COLORS.background,
    color: COLORS.text,
    textAlign: "center",
  },
  delBtn: {
    width: 38,
    height: 40,
    borderRadius: 8,
    backgroundColor: "#FEF2F2",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  addRowBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderStyle: "dashed",
    marginTop: 4,
    marginBottom: 14,
  },
  addRowText: { color: COLORS.primary, fontWeight: "700", fontSize: 14 },
  btnRow: { flexDirection: "row", gap: 12 },
  calcBtn: {
    flex: 2,
    backgroundColor: COLORS.success,
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: "center",
  },
  resetBtn: {
    flex: 1,
    backgroundColor: COLORS.danger,
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: "center",
  },
  btnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  resultCard: {
    marginTop: 16,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderLeftWidth: 5,
    borderLeftColor: COLORS.success,
  },
  metaRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  metaBadge: {
    backgroundColor: COLORS.primaryLight,
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "700",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  metricRow: { flexDirection: "row", gap: 10, marginBottom: 10 },
  metricBox: {
    flex: 1,
    backgroundColor: COLORS.background,
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  metricLabel: {
    fontSize: 12,
    color: COLORS.muted,
    fontWeight: "600",
    marginBottom: 2,
  },
  metricValue: { fontSize: 20, fontWeight: "800", color: COLORS.primary },
  modeBox: {
    backgroundColor: COLORS.background,
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  modeValue: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.success,
    textAlign: "center",
  },
  workingToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 14,
    paddingVertical: 9,
    backgroundColor: COLORS.primaryLight,
    borderRadius: 8,
    gap: 6,
  },
  workingToggleText: { color: COLORS.primary, fontWeight: "700", fontSize: 14 },
  stepsBox: {
    marginTop: 12,
    backgroundColor: COLORS.background,
    padding: 12,
    borderRadius: 8,
    gap: 10,
  },
  compTable: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    overflow: "hidden",
  },
  compHeader: {
    flexDirection: "row",
    backgroundColor: COLORS.primary,
    paddingVertical: 7,
  },
  compHeadCell: {
    flex: 1,
    color: "#fff",
    fontWeight: "700",
    fontSize: 13,
    textAlign: "center",
  },
  compRow: {
    flexDirection: "row",
    paddingVertical: 6,
    backgroundColor: COLORS.card,
  },
  compRowAlt: { backgroundColor: COLORS.background },
  compCell: { flex: 1, fontSize: 13, color: COLORS.text, textAlign: "center" },
  stepText: {
    fontSize: 13.5,
    color: COLORS.text,
    lineHeight: 20,
    fontFamily: "monospace",
  },
});
