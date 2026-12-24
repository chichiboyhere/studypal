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

interface CentralTendencyResult {
  count: number;
  sum: string;
  mean: string;
  median: string;
  mode: string;
  sortedList: string;
  steps: string[];
}

export default function CentralTendencyRaw() {
  const [input, setInput] = useState("");
  const [result, setResult] = useState<CentralTendencyResult | null>(null);
  const [showWorking, setShowWorking] = useState(false);

  const fmt = (n: number): string =>
    Number.isInteger(n) ? n.toString() : Number(n.toFixed(4)).toString();

  function handleCalculate() {
    const trimmed = input.trim();
    if (!trimmed) {
      Alert.alert(
        "Empty Input",
        "Please enter numbers separated by commas or spaces.",
      );
      return;
    }

    const tokens = trimmed
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    const numbers: number[] = [];
    for (const token of tokens) {
      const parsed = Number(token);
      if (Number.isNaN(parsed) || !Number.isFinite(parsed)) {
        Alert.alert("Invalid Entry", '"' + token + '" is not a valid number.');
        return;
      }
      numbers.push(parsed);
    }

    if (numbers.length === 0) {
      Alert.alert("Empty Input", "Please enter at least one valid number.");
      return;
    }

    const N = numbers.length;

    // 1. Mean
    const sum = numbers.reduce((acc, val) => acc + val, 0);
    const meanVal = sum / N;

    // 2. Median (non-mutating sort)
    const sorted = Array.from(numbers).sort((a, b) => a - b);
    let medianVal = 0;
    let medianStep = "";

    if (N % 2 === 1) {
      const midIdx = (N - 1) / 2;
      medianVal = sorted[midIdx];
      medianStep =
        "   Position = (N + 1) / 2 = (" +
        N +
        " + 1) / 2 = " +
        (midIdx + 1) +
        "th term\n   Median = " +
        fmt(medianVal);
    } else {
      const idx1 = N / 2 - 1;
      const idx2 = N / 2;
      medianVal = (sorted[idx1] + sorted[idx2]) / 2;
      medianStep =
        "   N is even (" +
        N +
        "), average the " +
        (idx1 + 1) +
        "th (" +
        fmt(sorted[idx1]) +
        ") and " +
        (idx2 + 1) +
        "th (" +
        fmt(sorted[idx2]) +
        ") terms:\n   Median = (" +
        fmt(sorted[idx1]) +
        " + " +
        fmt(sorted[idx2]) +
        ") / 2 = " +
        fmt(medianVal);
    }

    // 3. Mode
    const freqMap = new Map<number, number>();
    for (const num of sorted) {
      freqMap.set(num, (freqMap.get(num) || 0) + 1);
    }

    let maxFreq = 0;
    freqMap.forEach((count) => {
      if (count > maxFreq) maxFreq = count;
    });

    const modes: number[] = [];
    const freqSummary: string[] = [];
    freqMap.forEach((count, num) => {
      freqSummary.push(fmt(num) + " (" + count + "x)");
      if (count === maxFreq) modes.push(num);
    });

    let modeText = "";
    if (maxFreq === 1 || modes.length === freqMap.size) {
      modeText = "No Mode";
    } else if (modes.length === 1) {
      modeText = fmt(modes[0]) + " (appears " + maxFreq + " times)";
    } else {
      modeText =
        modes.map(fmt).join(", ") + " (each appears " + maxFreq + " times)";
    }

    const workSteps = [
      "1. Arrange Data in Ascending Order (N = " +
        N +
        "):\n   " +
        sorted.map(fmt).join(", "),
      "2. Calculate Mean (x̄ = Σx / N):\n   Σx = " +
        numbers.map(fmt).join(" + ") +
        " = " +
        fmt(sum) +
        "\n   Mean = " +
        fmt(sum) +
        " / " +
        N +
        " = " +
        fmt(meanVal),
      "3. Calculate Median:\n" + medianStep,
      "4. Calculate Mode (Frequency Count):\n   " +
        freqSummary.join(", ") +
        "\n   Mode = " +
        modeText,
    ];

    setResult({
      count: N,
      sum: fmt(sum),
      mean: fmt(meanVal),
      median: fmt(medianVal),
      mode: modeText,
      sortedList: sorted.map(fmt).join(", "),
      steps: workSteps,
    });
    setShowWorking(false);
  }
  function toggleWorking() {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setShowWorking((prev) => !prev);
  }

  function handleReset() {
    setInput("");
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
          Enter ungrouped numbers separated by commas or spaces:
        </Text>

        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="e.g. 12, 15, 12, 18, 20, 14"
          placeholderTextColor={COLORS.muted}
          keyboardType="numbers-and-punctuation"
          multiline
          style={styles.textArea}
        />

        <View style={styles.btnRow}>
          <TouchableOpacity onPress={handleCalculate} style={styles.calcBtn}>
            <Text style={styles.btnText}>Calculate</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleReset} style={styles.resetBtn}>
            <Text style={styles.btnText}>Reset</Text>
          </TouchableOpacity>
        </View>
      </View>

      {result && (
        <View style={styles.resultCard}>
          <View style={styles.metaRow}>
            <Text style={styles.metaBadge}>Count (N): {result.count}</Text>
            <Text style={styles.metaBadge}>Sum (Σx): {result.sum}</Text>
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
              {showWorking ? "Hide Working" : "Show Working"}
            </Text>
            <Ionicons
              name={showWorking ? "chevron-up" : "chevron-down"}
              size={18}
              color={COLORS.primary}
            />
          </TouchableOpacity>

          {showWorking && (
            <View style={styles.stepsBox}>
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
  textArea: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
    minHeight: 88,
    textAlignVertical: "top",
    backgroundColor: COLORS.background,
    color: COLORS.text,
  },
  btnRow: { flexDirection: "row", gap: 12, marginTop: 14 },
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
    gap: 8,
  },
  stepText: {
    fontSize: 13.5,
    color: COLORS.text,
    lineHeight: 20,
    fontFamily: "monospace",
  },
});
