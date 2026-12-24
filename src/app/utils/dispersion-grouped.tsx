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

interface GroupedDispersionRow {
  classLabel: string;
  x: number;
  f: number;
  fx: number;
  absDev: number;
  fAbsDev: number;
  sqDev: number;
  fSqDev: number;
}

interface GroupedDispersionResult {
  sumF: string;
  mean: string;
  range: string;
  meanDeviation: string;
  variance: string;
  stdDev: string;
  table: GroupedDispersionRow[];
  steps: string[];
}

export default function DispersionGrouped() {
  const [rows, setRows] = useState<ClassInputRow[]>([
    { id: "1", lower: "", upper: "", frequency: "" },
    { id: "2", lower: "", upper: "", frequency: "" },
    { id: "3", lower: "", upper: "", frequency: "" },
  ]);
  const [result, setResult] = useState<GroupedDispersionResult | null>(null);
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
      if (f <= 0) {
        Alert.alert(
          "Invalid Frequency",
          `Frequency in Row ${i + 1} must be greater than 0.`,
        );
        return;
      }
      parsed.push({ lower, upper, f });
    }

    parsed.sort((a, b) => a.lower - b.lower);

    let sumF = 0;
    let sumFx = 0;
    parsed.forEach((r) => {
      const mid = (r.lower + r.upper) / 2;
      sumF += r.f;
      sumFx += mid * r.f;
    });

    const meanVal = sumFx / sumF;
    const minLower = parsed[0].lower;
    const maxUpper = parsed[parsed.length - 1].upper;
    const rangeVal = maxUpper - minLower;

    let sumFAbsDev = 0;
    let sumFSqDev = 0;

    const table: GroupedDispersionRow[] = parsed.map((r) => {
      const x = (r.lower + r.upper) / 2;
      const fx = x * r.f;
      const absDev = Math.abs(x - meanVal);
      const fAbsDev = r.f * absDev;
      const sqDev = Math.pow(x - meanVal, 2);
      const fSqDev = r.f * sqDev;

      sumFAbsDev += fAbsDev;
      sumFSqDev += fSqDev;

      return {
        classLabel: `${fmt(r.lower)}–${fmt(r.upper)}`,
        x,
        f: r.f,
        fx,
        absDev,
        fAbsDev,
        sqDev,
        fSqDev,
      };
    });

    const mdVal = sumFAbsDev / sumF;
    const varianceVal = sumFSqDev / sumF;
    const sdVal = Math.sqrt(varianceVal);

    const workSteps = [
      `1. Mean (Reference: x̄ = Σfx / Σf):\n` +
        `   Using class midpoints x = (Lower + Upper) / 2\n` +
        `   Σfx = ${fmt(sumFx)},  Σf = ${fmt(sumF)}\n` +
        `   x̄ = ${fmt(sumFx)} / ${fmt(sumF)} = ${fmt(meanVal)}`,
      `2. Range (Highest Upper Limit − Lowest Lower Limit):\n` +
        `   Range = ${fmt(maxUpper)} − (${fmt(minLower)}) = ${fmt(rangeVal)}`,
      `3. Mean Deviation (MD = Σf|x − x̄| / Σf):\n` +
        `   Σf|x − x̄| = ${fmt(sumFAbsDev)}\n` +
        `   MD = ${fmt(sumFAbsDev)} / ${fmt(sumF)} = ${fmt(mdVal)}`,
      `4. Variance (σ² = Σf(x − x̄)² / Σf):\n` +
        `   Σf(x − x̄)² = ${fmt(sumFSqDev)}\n` +
        `   σ² = ${fmt(sumFSqDev)} / ${fmt(sumF)} = ${fmt(varianceVal)}`,
      `5. Standard Deviation (σ = √Variance):\n` +
        `   σ = √(${fmt(varianceVal)}) = ${fmt(sdVal)}`,
    ];

    setResult({
      sumF: fmt(sumF),
      mean: fmt(meanVal),
      range: fmt(rangeVal),
      meanDeviation: fmt(mdVal),
      variance: fmt(varianceVal),
      stdDev: fmt(sdVal),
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
          Enter class intervals (Lower & Upper limits) and frequencies (f):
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
            <Text style={styles.metaBadge}>Mean (x̄) = {result.mean}</Text>
          </View>

          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Range</Text>
              <Text style={styles.statVal}>{result.range}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Mean Deviation</Text>
              <Text style={styles.statVal}>{result.meanDeviation}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Variance (σ²)</Text>
              <Text style={styles.statVal}>{result.variance}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Std. Deviation (σ)</Text>
              <Text style={[styles.statVal, { color: COLORS.success }]}>
                {result.stdDev}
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
                    <Text style={[styles.compHeadCell, { width: 72 }]}>
                      Class
                    </Text>
                    <Text style={[styles.compHeadCell, { width: 54 }]}>
                      Mid (x)
                    </Text>
                    <Text style={[styles.compHeadCell, { width: 44 }]}>f</Text>
                    <Text style={[styles.compHeadCell, { width: 64 }]}>fx</Text>
                    <Text style={[styles.compHeadCell, { width: 68 }]}>
                      |x−x̄|
                    </Text>
                    <Text style={[styles.compHeadCell, { width: 74 }]}>
                      f|x−x̄|
                    </Text>
                    <Text style={[styles.compHeadCell, { width: 74 }]}>
                      (x−x̄)²
                    </Text>
                    <Text style={[styles.compHeadCell, { width: 80 }]}>
                      f(x−x̄)²
                    </Text>
                  </View>
                  {result.table.map((r, i) => (
                    <View
                      key={i}
                      style={[styles.compRow, i % 2 === 1 && styles.compRowAlt]}
                    >
                      <Text style={[styles.compCell, { width: 72 }]}>
                        {r.classLabel}
                      </Text>
                      <Text style={[styles.compCell, { width: 54 }]}>
                        {fmt(r.x)}
                      </Text>
                      <Text style={[styles.compCell, { width: 44 }]}>
                        {fmt(r.f)}
                      </Text>
                      <Text style={[styles.compCell, { width: 64 }]}>
                        {fmt(r.fx)}
                      </Text>
                      <Text style={[styles.compCell, { width: 68 }]}>
                        {fmt(r.absDev)}
                      </Text>
                      <Text style={[styles.compCell, { width: 74 }]}>
                        {fmt(r.fAbsDev)}
                      </Text>
                      <Text style={[styles.compCell, { width: 74 }]}>
                        {fmt(r.sqDev)}
                      </Text>
                      <Text
                        style={[
                          styles.compCell,
                          { width: 80, fontWeight: "700" },
                        ]}
                      >
                        {fmt(r.fSqDev)}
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
    fontSize: 12.5,
    fontWeight: "700",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 10,
  },
  statBox: {
    width: "48%",
    backgroundColor: COLORS.background,
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.muted,
    fontWeight: "600",
    marginBottom: 2,
  },
  statVal: { fontSize: 18, fontWeight: "800", color: COLORS.primary },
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
    fontSize: 12,
    textAlign: "center",
  },
  compRow: {
    flexDirection: "row",
    paddingVertical: 6,
    backgroundColor: COLORS.card,
  },
  compRowAlt: { backgroundColor: COLORS.background },
  compCell: { fontSize: 12, color: COLORS.text, textAlign: "center" },
  stepText: {
    fontSize: 13.5,
    color: COLORS.text,
    lineHeight: 20,
    fontFamily: "monospace",
  },
});
