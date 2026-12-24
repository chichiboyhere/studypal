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

interface ClassInputRow {
  id: string;
  lower: string;
  upper: string;
  frequency: string;
}

interface GroupedComputedRow {
  classLabel: string;
  boundaryLabel: string;
  lcb: number;
  ucb: number;
  width: number;
  midpoint: number;
  f: number;
  fx: number;
  cf: number;
}

interface GroupedResult {
  sumF: string;
  sumFx: string;
  mean: string;
  median: string;
  mode: string;
  table: GroupedComputedRow[];
  steps: string[];
}

export default function CentralTendencyGrouped() {
  const [rows, setRows] = useState<ClassInputRow[]>([
    { id: "1", lower: "", upper: "", frequency: "" },
    { id: "2", lower: "", upper: "", frequency: "" },
    { id: "3", lower: "", upper: "", frequency: "" },
  ]);
  const [result, setResult] = useState<GroupedResult | null>(null);
  const [showWorking, setShowWorking] = useState(false);

  const fmt = (n: number): string =>
    Number.isInteger(n) ? n.toString() : Number(n.toFixed(4)).toString();

  function addRow() {
    const newId = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setRows((prev) => [
      ...prev,
      { id: newId, lower: "", upper: "", frequency: "" },
    ]);
  }

  function removeRow(id: string) {
    if (rows.length <= 1) {
      Alert.alert("Minimum Row", "At least one class interval is required.");
      return;
    }
    setRows((prev) => prev.filter((r) => r.id !== id));
  }

  function updateRow(
    id: string,
    field: "lower" | "upper" | "frequency",
    text: string,
  ) {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: text } : r)),
    );
  }

  function handleCalculate() {
    if (
      rows.some(
        (r) =>
          r.lower.trim() === "" ||
          r.upper.trim() === "" ||
          r.frequency.trim() === "",
      )
    ) {
      Alert.alert(
        "Incomplete Table",
        "Please fill Lower limit, Upper limit, and Frequency for every row.",
      );
      return;
    }

    const parsed: { lower: number; upper: number; f: number }[] = [];
    for (let i = 0; i < rows.length; i++) {
      const lower = parseFloat(rows[i].lower);
      const upper = parseFloat(rows[i].upper);
      const f = parseFloat(rows[i].frequency);

      if (isNaN(lower) || isNaN(upper) || isNaN(f)) {
        Alert.alert(
          "Invalid Entry",
          `Row ${i + 1} contains an invalid number.`,
        );
        return;
      }
      if (upper < lower) {
        Alert.alert(
          "Invalid Interval",
          `In Row ${i + 1}, Upper limit (${upper}) cannot be less than Lower limit (${lower}).`,
        );
        return;
      }
      if (f < 0) {
        Alert.alert(
          "Invalid Frequency",
          `Frequency in Row ${i + 1} cannot be negative.`,
        );
        return;
      }
      parsed.push({ lower, upper, f });
    }

    // Sort ascending by lower limit
    parsed.sort((a, b) => a.lower - b.lower);

    const totalF = parsed.reduce((acc, r) => acc + r.f, 0);
    if (totalF <= 0) {
      Alert.alert(
        "Invalid Frequencies",
        "Total frequency (Σf) must be greater than 0.",
      );
      return;
    }

    // Determine boundary adjustment (half the gap between consecutive classes)
    let gap = 0;
    if (parsed.length > 1) {
      gap = Math.max(0, parsed[1].lower - parsed[0].upper);
    }
    const halfGap = gap / 2;

    let runningCf = 0;
    let totalFx = 0;

    const table: GroupedComputedRow[] = parsed.map((r, idx) => {
      const prevGap =
        idx > 0 ? Math.max(0, r.lower - parsed[idx - 1].upper) : gap;
      const nextGap =
        idx < parsed.length - 1
          ? Math.max(0, parsed[idx + 1].lower - r.upper)
          : gap;

      const lcb = r.lower - prevGap / 2;
      const ucb = r.upper + nextGap / 2;
      const width = ucb - lcb;
      const midpoint = (r.lower + r.upper) / 2;
      const fx = midpoint * r.f;
      runningCf += r.f;
      totalFx += fx;

      return {
        classLabel: `${fmt(r.lower)}–${fmt(r.upper)}`,
        boundaryLabel: `${fmt(lcb)}–${fmt(ucb)}`,
        lcb,
        ucb,
        width,
        midpoint,
        f: r.f,
        fx,
        cf: runningCf,
      };
    });

    // 1. Mean
    const meanVal = totalFx / totalF;

    // 2. Median: L + ((N/2 - cf_b) / f_m) * c
    const halfN = totalF / 2;
    const medIdx = table.findIndex((r) => r.cf >= halfN);
    const medRow = table[medIdx];
    const cfBefore = medIdx > 0 ? table[medIdx - 1].cf : 0;
    const medianVal =
      medRow.lcb + ((halfN - cfBefore) / medRow.f) * medRow.width;

    // 3. Mode: L + (d1 / (d1 + d2)) * c
    let maxF = -1;
    let modeIdx = 0;
    table.forEach((r, idx) => {
      if (r.f > maxF) {
        maxF = r.f;
        modeIdx = idx;
      }
    });

    const modeRow = table[modeIdx];
    const f1 = modeRow.f;
    const f0 = modeIdx > 0 ? table[modeIdx - 1].f : 0;
    const f2 = modeIdx < table.length - 1 ? table[modeIdx + 1].f : 0;
    const d1 = f1 - f0;
    const d2 = f1 - f2;
    const denom = d1 + d2;
    const modeVal =
      denom === 0
        ? modeRow.midpoint
        : modeRow.lcb + (d1 / denom) * modeRow.width;

    const workSteps = [
      `1. Totals & Class Boundary Adjustment:\n` +
        `   Boundary shift = ${fmt(halfGap)} | Σf = ${fmt(totalF)} | Σfx = ${fmt(totalFx)}`,
      `2. Grouped Mean (x̄ = Σfx / Σf):\n` +
        `   x̄ = ${fmt(totalFx)} / ${fmt(totalF)} = ${fmt(meanVal)}`,
      `3. Grouped Median:\n` +
        `   N/2 = ${fmt(totalF)} / 2 = ${fmt(halfN)} → Median Class: ${medRow.classLabel}\n` +
        `   L = ${fmt(medRow.lcb)}, cf_b = ${fmt(cfBefore)}, f_m = ${fmt(medRow.f)}, c = ${fmt(medRow.width)}\n` +
        `   Median = ${fmt(medRow.lcb)} + ((${fmt(halfN)} - ${fmt(cfBefore)}) / ${fmt(medRow.f)}) × ${fmt(medRow.width)} = ${fmt(medianVal)}`,
      `4. Grouped Mode:\n` +
        `   Modal Class: ${modeRow.classLabel} (highest f₁ = ${fmt(f1)})\n` +
        `   L = ${fmt(modeRow.lcb)}, f₀ = ${fmt(f0)}, f₂ = ${fmt(f2)}, c = ${fmt(modeRow.width)}\n` +
        `   Δ₁ = f₁ - f₀ = ${fmt(d1)},  Δ₂ = f₁ - f₂ = ${fmt(d2)}\n` +
        `   Mode = ${fmt(modeRow.lcb)} + (${fmt(d1)} / (${fmt(d1)} + ${fmt(d2)})) × ${fmt(modeRow.width)} = ${fmt(modeVal)}`,
    ];

    setResult({
      sumF: fmt(totalF),
      sumFx: fmt(totalFx),
      mean: fmt(meanVal),
      median: fmt(medianVal),
      mode: fmt(modeVal),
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
      { id: "1", lower: "", upper: "", frequency: "" },
      { id: "2", lower: "", upper: "", frequency: "" },
      { id: "3", lower: "", upper: "", frequency: "" },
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
          Enter class intervals (Lower & Upper limits) and their frequencies
          (f):
        </Text>

        {/* Column Headers */}
        <View style={styles.tableHeaderRow}>
          <Text style={[styles.colHeader, { flex: 1 }]}>Lower</Text>
          <Text style={[styles.colHeader, { flex: 1 }]}>Upper</Text>
          <Text style={[styles.colHeader, { flex: 1 }]}>Freq (f)</Text>
          <View style={{ width: 38 }} />
        </View>

        {/* Dynamic Class Rows */}
        {rows.map((row) => (
          <View key={row.id} style={styles.inputRow}>
            <TextInput
              style={styles.cellInput}
              placeholder="Lower"
              placeholderTextColor={COLORS.muted}
              keyboardType="numbers-and-punctuation"
              value={row.lower}
              onChangeText={(text) => updateRow(row.id, "lower", text)}
            />
            <TextInput
              style={styles.cellInput}
              placeholder="Upper"
              placeholderTextColor={COLORS.muted}
              keyboardType="numbers-and-punctuation"
              value={row.upper}
              onChangeText={(text) => updateRow(row.id, "upper", text)}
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

        {/* Add Class Row */}
        <TouchableOpacity style={styles.addRowBtn} onPress={addRow}>
          <Ionicons
            name="add-circle-outline"
            size={18}
            color={COLORS.primary}
          />
          <Text style={styles.addRowText}>Add Class Interval</Text>
        </TouchableOpacity>

        {/* Action Buttons */}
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
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Mode</Text>
              <Text style={[styles.metricValue, { color: COLORS.success }]}>
                {result.mode}
              </Text>
            </View>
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
              <ScrollView horizontal showsHorizontalScrollIndicator={true}>
                <View style={styles.compTable}>
                  <View style={styles.compHeader}>
                    <Text style={[styles.compHeadCell, { width: 76 }]}>
                      Class
                    </Text>
                    <Text style={[styles.compHeadCell, { width: 88 }]}>
                      Boundary
                    </Text>
                    <Text style={[styles.compHeadCell, { width: 58 }]}>x</Text>
                    <Text style={[styles.compHeadCell, { width: 48 }]}>f</Text>
                    <Text style={[styles.compHeadCell, { width: 66 }]}>fx</Text>
                    <Text style={[styles.compHeadCell, { width: 52 }]}>cf</Text>
                  </View>
                  {result.table.map((r, i) => (
                    <View
                      key={i}
                      style={[styles.compRow, i % 2 === 1 && styles.compRowAlt]}
                    >
                      <Text style={[styles.compCell, { width: 76 }]}>
                        {r.classLabel}
                      </Text>
                      <Text style={[styles.compCell, { width: 88 }]}>
                        {r.boundaryLabel}
                      </Text>
                      <Text style={[styles.compCell, { width: 58 }]}>
                        {fmt(r.midpoint)}
                      </Text>
                      <Text style={[styles.compCell, { width: 48 }]}>
                        {fmt(r.f)}
                      </Text>
                      <Text style={[styles.compCell, { width: 66 }]}>
                        {fmt(r.fx)}
                      </Text>
                      <Text
                        style={[
                          styles.compCell,
                          { width: 52, fontWeight: "700" },
                        ]}
                      >
                        {fmt(r.cf)}
                      </Text>
                    </View>
                  ))}
                </View>
              </ScrollView>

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
    gap: 6,
    marginBottom: 6,
    paddingHorizontal: 2,
  },
  colHeader: {
    fontSize: 12.5,
    fontWeight: "700",
    color: COLORS.text,
    textAlign: "center",
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
  },
  cellInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 8,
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
  metricRow: { flexDirection: "row", gap: 8 },
  metricBox: {
    flex: 1,
    backgroundColor: COLORS.background,
    padding: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  metricLabel: {
    fontSize: 12,
    color: COLORS.muted,
    fontWeight: "600",
    marginBottom: 2,
  },
  metricValue: { fontSize: 17, fontWeight: "800", color: COLORS.primary },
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
    color: "#fff",
    fontWeight: "700",
    fontSize: 12.5,
    textAlign: "center",
  },
  compRow: {
    flexDirection: "row",
    paddingVertical: 6,
    backgroundColor: COLORS.card,
  },
  compRowAlt: { backgroundColor: COLORS.background },
  compCell: { fontSize: 12.5, color: COLORS.text, textAlign: "center" },
  stepText: {
    fontSize: 13.5,
    color: COLORS.text,
    lineHeight: 20,
    fontFamily: "monospace",
  },
});
