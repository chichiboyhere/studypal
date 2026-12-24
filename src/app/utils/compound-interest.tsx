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

type FieldKey = "principal" | "rate" | "periods" | "interest" | "amount";

export default function CompoundInterest() {
  const [principal, setPrincipal] = useState("");
  const [rate, setRate] = useState("");
  const [numOfCpd, setNumOfCpd] = useState("");
  const [interest, setInterest] = useState("");
  const [amount, setAmount] = useState("");

  const [solvedFields, setSolvedFields] = useState<
    Partial<Record<FieldKey, boolean>>
  >({});
  const [steps, setSteps] = useState<string[]>([]);
  const [showWorking, setShowWorking] = useState(false);

  const fmt = (n: number): string =>
    Number.isInteger(n) ? n.toString() : n.toFixed(2);

  const fmtPeriod = (n: number): string =>
    Number.isInteger(n) ? n.toString() : n.toFixed(2);

  function handleCalculate() {
    const hasP = principal.trim() !== "";
    const hasR = rate.trim() !== "";
    const hasN = numOfCpd.trim() !== "";
    const hasI = interest.trim() !== "";
    const hasA = amount.trim() !== "";

    const p = parseFloat(principal);
    const r = parseFloat(rate);
    const n = parseFloat(numOfCpd);
    const i = parseFloat(interest);
    const a = parseFloat(amount);

    if (
      (hasP && (isNaN(p) || p <= 0)) ||
      (hasR && (isNaN(r) || r <= 0)) ||
      (hasN && (isNaN(n) || n <= 0)) ||
      (hasI && (isNaN(i) || i <= 0)) ||
      (hasA && (isNaN(a) || a <= 0))
    ) {
      Alert.alert("Invalid Input", "Please enter positive numbers only.");
      return;
    }

    if (hasA && hasP && a <= p) {
      Alert.alert(
        "Invalid Amount",
        "Total Amount (A) must be greater than Principal (P).",
      );
      return;
    }
    if (hasA && hasI && a <= i) {
      Alert.alert(
        "Invalid Amount",
        "Total Amount (A) must be greater than Compound Interest (I).",
      );
      return;
    }

    const filledCount = [hasP, hasR, hasN, hasI, hasA].filter(Boolean).length;

    if (filledCount < 3) {
      Alert.alert(
        "Insufficient Information",
        "Please fill at least 3 relevant fields.",
      );
      return;
    }

    let newSolved: Partial<Record<FieldKey, boolean>> = {};
    let workSteps: string[] = [];

    // 1. P, R, n -> A, I
    if (hasP && hasR && hasN && !hasI && !hasA) {
      const factor = 1 + r / 100;
      const calcA = p * Math.pow(factor, n);
      const calcI = calcA - p;
      setAmount(fmt(calcA));
      setInterest(fmt(calcI));
      newSolved = { amount: true, interest: true };
      workSteps = [
        "1. Given: P = " + p + ", R = " + r + "%, n = " + n,
        "2. Compound Amount Formula:\n   A = P × (1 + R/100)ⁿ",
        "3. Solve for A:\n   A = " +
          p +
          " × (1 + " +
          r +
          "/100)^" +
          n +
          "\n   A = " +
          p +
          " × (" +
          factor +
          ")^" +
          n +
          " = " +
          fmt(calcA),
        "4. Compound Interest:\n   I = A - P = " +
          fmt(calcA) +
          " - " +
          p +
          " = " +
          fmt(calcI),
      ];
    }
    // 2. P, n, I -> R, A
    else if (hasP && hasN && hasI && !hasR && !hasA) {
      const calcA = p + i;
      const ratio = calcA / p;
      const calcR = 100 * (Math.pow(ratio, 1 / n) - 1);
      setRate(fmt(calcR));
      setAmount(fmt(calcA));
      newSolved = { rate: true, amount: true };
      workSteps = [
        "1. Given: P = " + p + ", n = " + n + ", I = " + i,
        "2. Find Total Amount:\n   A = P + I = " +
          p +
          " + " +
          i +
          " = " +
          fmt(calcA),
        "3. Rate Formula:\n   R = 100 × [(A / P)^(1/n) - 1]",
        "4. Solve for R:\n   R = 100 × [(" +
          fmt(calcA) +
          " / " +
          p +
          ")^(1/" +
          n +
          ") - 1] = " +
          fmt(calcR) +
          "%",
      ];
    }
    // 3. P, R, I -> n, A
    else if (hasP && hasR && hasI && !hasN && !hasA) {
      const calcA = p + i;
      const ratio = calcA / p;
      const factor = 1 + r / 100;
      const calcN = Math.log10(ratio) / Math.log10(factor);
      setAmount(fmt(calcA));
      setNumOfCpd(fmtPeriod(calcN));
      newSolved = { amount: true, periods: true };
      workSteps = [
        "1. Given: P = " + p + ", R = " + r + "%, I = " + i,
        "2. Find Total Amount:\n   A = P + I = " +
          p +
          " + " +
          i +
          " = " +
          fmt(calcA),
        "3. Periods Formula:\n   n = log(A / P) / log(1 + R/100)",
        "4. Solve for n:\n   n = log(" +
          fmt(calcA) +
          " / " +
          p +
          ") / log(" +
          factor +
          ") = " +
          fmtPeriod(calcN),
      ];
    }
    // 4. R, n, I -> P, A
    else if (hasR && hasN && hasI && !hasP && !hasA) {
      const factor = 1 + r / 100;
      const calcP = i / (Math.pow(factor, n) - 1);
      const calcA = calcP + i;
      setPrincipal(fmt(calcP));
      setAmount(fmt(calcA));
      newSolved = { principal: true, amount: true };
      workSteps = [
        "1. Given: R = " + r + "%, n = " + n + ", I = " + i,
        "2. Principal from Interest Formula:\n   P = I / [(1 + R/100)ⁿ - 1]",
        "3. Solve for P:\n   P = " +
          i +
          " / [(" +
          factor +
          ")^" +
          n +
          " - 1] = " +
          fmt(calcP),
        "4. Total Amount:\n   A = P + I = " +
          fmt(calcP) +
          " + " +
          i +
          " = " +
          fmt(calcA),
      ];
    }
    // 5. I, A, R -> P, n
    else if (hasI && hasA && hasR && !hasP && !hasN) {
      const calcP = a - i;
      const ratio = a / calcP;
      const factor = 1 + r / 100;
      const calcN = Math.log10(ratio) / Math.log10(factor);
      setPrincipal(fmt(calcP));
      setNumOfCpd(fmtPeriod(calcN));
      newSolved = { principal: true, periods: true };
      workSteps = [
        "1. Given: A = " + a + ", I = " + i + ", R = " + r + "%",
        "2. Find Principal:\n   P = A - I = " +
          a +
          " - " +
          i +
          " = " +
          fmt(calcP),
        "3. Periods Formula:\n   n = log(A / P) / log(1 + R/100)",
        "4. Solve for n:\n   n = log(" +
          a +
          " / " +
          fmt(calcP) +
          ") / log(" +
          factor +
          ") = " +
          fmtPeriod(calcN),
      ];
    }
    // 6. P, A, n -> I, R
    else if (hasP && hasA && hasN && !hasI && !hasR) {
      const calcI = a - p;
      const ratio = a / p;
      const calcR = 100 * (Math.pow(ratio, 1 / n) - 1);
      setInterest(fmt(calcI));
      setRate(fmt(calcR));
      newSolved = { interest: true, rate: true };
      workSteps = [
        "1. Given: P = " + p + ", A = " + a + ", n = " + n,
        "2. Find Compound Interest:\n   I = A - P = " +
          a +
          " - " +
          p +
          " = " +
          fmt(calcI),
        "3. Rate Formula:\n   R = 100 × [(A / P)^(1/n) - 1]",
        "4. Solve for R:\n   R = 100 × [(" +
          a +
          " / " +
          p +
          ")^(1/" +
          n +
          ") - 1] = " +
          fmt(calcR) +
          "%",
      ];
    }
    // 7. A, R, n -> P, I
    else if (hasA && hasR && hasN && !hasP && !hasI) {
      const factor = 1 + r / 100;
      const calcP = a / Math.pow(factor, n);
      const calcI = a - calcP;
      setPrincipal(fmt(calcP));
      setInterest(fmt(calcI));
      newSolved = { principal: true, interest: true };
      workSteps = [
        "1. Given: A = " + a + ", R = " + r + "%, n = " + n,
        "2. Present Value / Principal Formula:\n   P = A / (1 + R/100)ⁿ",
        "3. Solve for P:\n   P = " +
          a +
          " / (" +
          factor +
          ")^" +
          n +
          " = " +
          fmt(calcP),
        "4. Compound Interest:\n   I = A - P = " +
          a +
          " - " +
          fmt(calcP) +
          " = " +
          fmt(calcI),
      ];
    }
    // 8. P, A, R -> I, n
    else if (hasP && hasA && hasR && !hasI && !hasN) {
      const calcI = a - p;
      const ratio = a / p;
      const factor = 1 + r / 100;
      const calcN = Math.log10(ratio) / Math.log10(factor);
      setInterest(fmt(calcI));
      setNumOfCpd(fmtPeriod(calcN));
      newSolved = { interest: true, periods: true };
      workSteps = [
        "1. Given: P = " + p + ", A = " + a + ", R = " + r + "%",
        "2. Find Compound Interest:\n   I = A - P = " +
          a +
          " - " +
          p +
          " = " +
          fmt(calcI),
        "3. Periods Formula:\n   n = log(A / P) / log(1 + R/100)",
        "4. Solve for n:\n   n = log(" +
          a +
          " / " +
          p +
          ") / log(" +
          factor +
          ") = " +
          fmtPeriod(calcN),
      ];
    }
    // 9. I, A, n -> P, R
    else if (hasI && hasA && hasN && !hasP && !hasR) {
      const calcP = a - i;
      const ratio = a / calcP;
      const calcR = 100 * (Math.pow(ratio, 1 / n) - 1);
      setPrincipal(fmt(calcP));
      setRate(fmt(calcR));
      newSolved = { principal: true, rate: true };
      workSteps = [
        "1. Given: A = " + a + ", I = " + i + ", n = " + n,
        "2. Find Principal:\n   P = A - I = " +
          a +
          " - " +
          i +
          " = " +
          fmt(calcP),
        "3. Rate Formula:\n   R = 100 × [(A / P)^(1/n) - 1]",
        "4. Solve for R:\n   R = 100 × [(" +
          a +
          " / " +
          fmt(calcP) +
          ")^(1/" +
          n +
          ") - 1] = " +
          fmt(calcR) +
          "%",
      ];
    }
    // 10. P, I, A only (dependent variables)
    else if (hasP && hasI && hasA && !hasR && !hasN) {
      if (Math.abs(p + i - a) > 0.01) {
        Alert.alert(
          "Inconsistent Entries",
          "Principal (" +
            p +
            ") + Interest (" +
            i +
            ") does not equal Amount (" +
            a +
            ").",
        );
      } else {
        Alert.alert(
          "Insufficient Information",
          "P, I, and A are dependent (A = P + I). Please also enter Rate or Number of Compoundings.",
        );
      }
      return;
    }
    // 11. 4 fields entered (P, I, A + n -> solve R)
    else if (hasP && hasI && hasA && hasN && !hasR) {
      if (Math.abs(p + i - a) > 0.01) {
        Alert.alert(
          "Inconsistent Entries",
          p + " + " + i + " ≠ " + a + ". Please check your inputs.",
        );
        return;
      }
      const calcR = 100 * (Math.pow(a / p, 1 / n) - 1);
      setRate(fmt(calcR));
      newSolved = { rate: true };
      workSteps = [
        "1. Verified: P + I = " + p + " + " + i + " = " + a,
        "2. R = 100 × [(" +
          a +
          " / " +
          p +
          ")^(1/" +
          n +
          ") - 1] = " +
          fmt(calcR) +
          "%",
      ];
    }
    // 12. 4 fields entered (P, I, A + R -> solve n)
    else if (hasP && hasI && hasA && hasR && !hasN) {
      if (Math.abs(p + i - a) > 0.01) {
        Alert.alert(
          "Inconsistent Entries",
          p + " + " + i + " ≠ " + a + ". Please check your inputs.",
        );
        return;
      }
      const calcN = Math.log10(a / p) / Math.log10(1 + r / 100);
      setNumOfCpd(fmtPeriod(calcN));
      newSolved = { periods: true };
      workSteps = [
        "1. Verified: P + I = " + p + " + " + i + " = " + a,
        "2. n = log(" +
          a +
          " / " +
          p +
          ") / log(1 + " +
          r +
          "/100) = " +
          fmtPeriod(calcN),
      ];
    } else {
      Alert.alert(
        "Reset Required",
        "Tap Reset before entering a new combination of inputs.",
      );
      return;
    }
    setSolvedFields(newSolved);
    setSteps(workSteps);
    setShowWorking(false);
  }
  function toggleWorking() {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setShowWorking((prev) => !prev);
  }

  function reset() {
    setPrincipal("");
    setRate("");
    setNumOfCpd("");
    setInterest("");
    setAmount("");
    setSolvedFields({});
    setSteps([]);
    setShowWorking(false);
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 32 }}
    >
      <View style={styles.card}>
        <Text style={styles.instruction}>
          Fill any 3 relevant fields and tap Calculate to solve for the rest:
        </Text>

        {/* Principal */}
        <View style={styles.fieldGroup}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Principal (P)</Text>
            {solvedFields.principal && (
              <Text style={styles.solvedBadge}>Solved</Text>
            )}
          </View>
          <TextInput
            style={[styles.input, solvedFields.principal && styles.outputInput]}
            keyboardType="decimal-pad"
            placeholder="e.g. 50000"
            placeholderTextColor={COLORS.muted}
            value={principal}
            onChangeText={setPrincipal}
          />
        </View>

        {/* Rate */}
        <View style={styles.fieldGroup}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Rate (% per period)</Text>
            {solvedFields.rate && (
              <Text style={styles.solvedBadge}>Solved</Text>
            )}
          </View>
          <TextInput
            style={[styles.input, solvedFields.rate && styles.outputInput]}
            keyboardType="decimal-pad"
            placeholder="e.g. 8"
            placeholderTextColor={COLORS.muted}
            value={rate}
            onChangeText={setRate}
          />
        </View>

        {/* Number of Compoundings */}
        <View style={styles.fieldGroup}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Number of Compoundings (n)</Text>
            {solvedFields.periods && (
              <Text style={styles.solvedBadge}>Solved</Text>
            )}
          </View>
          <TextInput
            style={[styles.input, solvedFields.periods && styles.outputInput]}
            keyboardType="decimal-pad"
            placeholder="e.g. 3"
            placeholderTextColor={COLORS.muted}
            value={numOfCpd}
            onChangeText={setNumOfCpd}
          />
        </View>

        {/* Compound Interest */}
        <View style={styles.fieldGroup}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Compound Interest (I)</Text>
            {solvedFields.interest && (
              <Text style={styles.solvedBadge}>Solved</Text>
            )}
          </View>
          <TextInput
            style={[styles.input, solvedFields.interest && styles.outputInput]}
            keyboardType="decimal-pad"
            placeholder="e.g. 12985.60"
            placeholderTextColor={COLORS.muted}
            value={interest}
            onChangeText={setInterest}
          />
        </View>

        {/* Total Amount */}
        <View style={styles.fieldGroup}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Total Amount (A = P + I)</Text>
            {solvedFields.amount && (
              <Text style={styles.solvedBadge}>Solved</Text>
            )}
          </View>
          <TextInput
            style={[styles.input, solvedFields.amount && styles.outputInput]}
            keyboardType="decimal-pad"
            placeholder="e.g. 62985.60"
            placeholderTextColor={COLORS.muted}
            value={amount}
            onChangeText={setAmount}
          />
        </View>

        {/* Action Buttons */}
        <View style={styles.btnRow}>
          <TouchableOpacity style={styles.calcBtn} onPress={handleCalculate}>
            <Text style={styles.btnText}>Calculate</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.resetBtn} onPress={reset}>
            <Text style={styles.btnText}>Reset</Text>
          </TouchableOpacity>
        </View>

        {steps.length > 0 && (
          <>
            <Text style={styles.resetHint}>
              Tap Reset before entering a new question.
            </Text>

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
                {steps.map((step, index) => (
                  <Text key={index} style={styles.stepText}>
                    {step}
                  </Text>
                ))}
              </View>
            )}
          </>
        )}
      </View>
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
  instruction: { fontSize: 14, color: COLORS.muted, marginBottom: 14 },
  fieldGroup: { marginBottom: 12 },
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  label: { fontSize: 13, fontWeight: "600", color: COLORS.text },
  solvedBadge: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.success,
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    backgroundColor: COLORS.background,
    color: COLORS.text,
  },
  outputInput: {
    borderColor: COLORS.success,
    backgroundColor: "#F0FDF4",
    fontWeight: "700",
    color: COLORS.success,
  },
  btnRow: { flexDirection: "row", gap: 12, marginTop: 8 },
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
  resetHint: {
    fontSize: 12,
    color: COLORS.muted,
    textAlign: "center",
    marginTop: 10,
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
