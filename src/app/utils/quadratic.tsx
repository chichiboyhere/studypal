//src/app/utils/quadratic.tsx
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
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../../constants/theme";

interface Solution {
  summary: string;
  steps: string[];
}

export default function QuadraticEquation() {
  const [aVal, setAVal] = useState("");
  const [bVal, setBVal] = useState("");
  const [cVal, setCVal] = useState("");
  //   const [solution, setSolution] = useState(null);
  const [solution, setSolution] = useState<Solution | null>(null);
  const [showWorking, setShowWorking] = useState(false);

  const formatNum = (n: number) =>
    Number.isInteger(n) ? n.toString() : n.toFixed(3);

  function solveProblem() {
    const a = parseFloat(aVal);
    const b = parseFloat(bVal);
    const c = parseFloat(cVal);

    if (isNaN(a) || isNaN(b) || isNaN(c)) {
      Alert.alert(
        "Invalid Input",
        "Please enter valid numbers for a, b, and c.",
      );
      return;
    }
    if (a === 0) {
      Alert.alert(
        "Invalid Coefficient",
        'Coefficient "a" cannot be 0 in a quadratic equation.',
      );
      return;
    }

    const D = b * b - 4 * a * c;
    const twoA = 2 * a;
    const negB = -b;
    let summary = "";
    let nature = "";
    let finalSteps = [];

    if (D < 0) {
      nature = "Complex / Unreal Roots (D < 0)";
      const realPart = formatNum(negB / twoA);
      const imagPart = formatNum(Math.sqrt(Math.abs(D)) / Math.abs(twoA));
      summary = `x = ${realPart} + ${imagPart}i  or  x = ${realPart} - ${imagPart}i`;
      finalSteps = [
        `Since D = ${formatNum(D)} < 0, there are no real roots.`,
        `x = (${negB} ± √(${formatNum(D)})) / ${twoA}`,
        `x = ${realPart} ± ${imagPart}i`,
      ];
    } else if (D === 0) {
      nature = "Real and Equal Roots (D = 0)";
      const root = formatNum(negB / twoA);
      summary = `x = ${root} (twice)`;
      finalSteps = [
        `Since D = 0, the equation has one repeated real root.`,
        `x = (${negB} ± √0) / ${twoA}`,
        `x = ${negB} / ${twoA} = ${root}`,
      ];
    } else {
      nature = "Real and Distinct Roots (D > 0)";
      const sqrtD = Math.sqrt(D);
      const r1 = formatNum((negB + sqrtD) / twoA);
      const r2 = formatNum((negB - sqrtD) / twoA);
      summary = `x = ${r1}  or  x = ${r2}`;
      finalSteps = [
        `√D = √${formatNum(D)} ≈ ${formatNum(sqrtD)}`,
        `x₁ = (${negB} + ${formatNum(sqrtD)}) / ${twoA} = ${formatNum(negB + sqrtD)} / ${twoA} = ${r1}`,
        `x₂ = (${negB} - ${formatNum(sqrtD)}) / ${twoA} = ${formatNum(negB - sqrtD)} / ${twoA} = ${r2}`,
      ];
    }

    const steps = [
      `1. Identify coefficients:\n   a = ${a},  b = ${b},  c = ${c}`,
      `2. Quadratic Formula:\n   x = (-b ± √(b² - 4ac)) / 2a`,
      `3. Calculate Discriminant (D = b² - 4ac):\n   D = (${b})² - 4(${a})(${c})\n   D = ${b * b} - (${4 * a * c}) = ${formatNum(D)}`,
      `4. Root Nature:\n   ${nature}`,
      `5. Solve for x:\n   ${finalSteps.join("\n   ")}`,
    ];

    setShowWorking(false);
    setSolution({ summary, steps });
  }

  function toggleWorking() {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setShowWorking((prev) => !prev);
  }

  function reset() {
    setAVal("");
    setBVal("");
    setCVal("");
    setSolution(null);
    setShowWorking(false);
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 32 }}
    >
      <View style={styles.card}>
        <Text style={styles.instruction}>
          Enter coefficients for the standard quadratic equation:
        </Text>
        <View style={styles.previewBox}>
          <Text style={styles.equationText}>
            {aVal || "a"}x² + ({bVal || "b"})x + ({cVal || "c"}) = 0
          </Text>
        </View>

        <View style={styles.inputRow}>
          {[
            { label: "a (x²)", val: aVal, setter: setAVal },
            { label: "b (x)", val: bVal, setter: setBVal },
            { label: "c (const)", val: cVal, setter: setCVal },
          ].map((item, idx) => (
            <View key={idx} style={styles.inputGroup}>
              <Text style={styles.label}>{item.label}</Text>
              <TextInput
                style={styles.input}
                keyboardType="numbers-and-punctuation"
                placeholder="0"
                placeholderTextColor={COLORS.muted}
                value={item.val}
                onChangeText={item.setter}
              />
            </View>
          ))}
        </View>

        <View style={styles.btnRow}>
          <TouchableOpacity style={styles.calcBtn} onPress={solveProblem}>
            <Text style={styles.btnText}>Calculate</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.resetBtn} onPress={reset}>
            <Text style={styles.btnText}>Reset</Text>
          </TouchableOpacity>
        </View>
      </View>

      {solution && (
        <View style={styles.resultCard}>
          <Text style={styles.resultLabel}>Result</Text>
          <Text style={styles.resultText}>{solution.summary}</Text>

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
              {solution.steps.map((step, index) => (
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
  instruction: { fontSize: 14, color: COLORS.muted, marginBottom: 10 },
  previewBox: {
    backgroundColor: COLORS.primaryLight,
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
    marginBottom: 16,
  },
  equationText: { fontSize: 18, fontWeight: "700", color: COLORS.primary },
  inputRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  inputGroup: { width: "31%" },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.text,
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    padding: 10,
    fontSize: 16,
    textAlign: "center",
    backgroundColor: COLORS.background,
    color: COLORS.text,
  },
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
    borderLeftWidth: 5,
    borderLeftColor: COLORS.success,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  resultLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.muted,
    textTransform: "uppercase",
  },
  resultText: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.text,
    marginTop: 4,
  },
  workingToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 14,
    paddingVertical: 8,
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
  stepText: {
    fontSize: 13.5,
    color: COLORS.text,
    lineHeight: 20,
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
  },
});
