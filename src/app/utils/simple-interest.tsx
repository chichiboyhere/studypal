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

type FieldKey = "principal" | "rate" | "time" | "interest" | "amount";

export default function SimpleInterest() {
  const [principal, setPrincipal] = useState("");
  const [rate, setRate] = useState("");
  const [timeYear, setTimeYear] = useState("");
  const [timeMonth, setTimeMonth] = useState("");
  const [interest, setInterest] = useState("");
  const [amount, setAmount] = useState("");

  const [solvedFields, setSolvedFields] = useState<
    Partial<Record<FieldKey, boolean>>
  >({});
  const [steps, setSteps] = useState<string[]>([]);
  const [showWorking, setShowWorking] = useState(false);

  const fmt = (n: number): string =>
    Number.isInteger(n) ? n.toString() : n.toFixed(2);

  function applyTimeOutputs(totalYears: number) {
    const wholeYears = Math.floor(totalYears);
    const remMonths = Math.round((totalYears - wholeYears) * 12);

    if (remMonths === 12) {
      setTimeYear((wholeYears + 1).toString());
      setTimeMonth("0");
    } else {
      setTimeYear(wholeYears > 0 ? wholeYears.toString() : "0");
      setTimeMonth(remMonths > 0 ? remMonths.toString() : "0");
    }
  }

  function handleCalculate() {
    const hasP = principal.trim() !== "";
    const hasR = rate.trim() !== "";
    const hasT = timeYear.trim() !== "" || timeMonth.trim() !== "";
    const hasI = interest.trim() !== "";
    const hasA = amount.trim() !== "";

    const p = parseFloat(principal);
    const r = parseFloat(rate);
    const yr = timeYear.trim() === "" ? 0 : parseFloat(timeYear);
    const mo = timeMonth.trim() === "" ? 0 : parseFloat(timeMonth);
    const t = yr + mo / 12;
    const i = parseFloat(interest);
    const a = parseFloat(amount);

    if (
      (hasP && (isNaN(p) || p <= 0)) ||
      (hasR && (isNaN(r) || r <= 0)) ||
      (hasT && (isNaN(yr) || isNaN(mo) || yr < 0 || mo < 0 || t <= 0)) ||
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
        "Total Amount (A) must be greater than Interest (I).",
      );
      return;
    }

    const filledCount = [hasP, hasR, hasT, hasI, hasA].filter(Boolean).length;

    if (filledCount < 3) {
      Alert.alert(
        "Insufficient Information",
        "Please fill at least 3 fields (Years & Months count together as Time).",
      );
      return;
    }

    const timeStepText =
      mo > 0
        ? "Convert Time to years: T = " +
          yr +
          " + (" +
          mo +
          " / 12) = " +
          t.toFixed(4) +
          " yrs"
        : "Time: T = " + t + " yr(s)";

    let newSolved: Partial<Record<FieldKey, boolean>> = {};
    let workSteps: string[] = [];

    if (hasP && hasR && hasT && !hasI && !hasA) {
      const calcI = (p * r * t) / 100;
      const calcA = p + calcI;
      setInterest(fmt(calcI));
      setAmount(fmt(calcA));
      newSolved = { interest: true, amount: true };
      workSteps = [
        "1. Given: P = " + p + ", R = " + r + "%, " + timeStepText,
        "2. Simple Interest Formula:\n   I = (P × R × T) / 100",
        "3. Solve for I:\n   I = (" +
          p +
          " × " +
          r +
          " × " +
          Number(t.toFixed(4)) +
          ") / 100 = " +
          fmt(calcI),
        "4. Total Amount:\n   A = P + I = " +
          p +
          " + " +
          fmt(calcI) +
          " = " +
          fmt(calcA),
      ];
    } else if (hasP && hasT && hasI && !hasR && !hasA) {
      const calcR = (100 * i) / (p * t);
      const calcA = p + i;
      setRate(fmt(calcR));
      setAmount(fmt(calcA));
      newSolved = { rate: true, amount: true };
      workSteps = [
        "1. Given: P = " + p + ", I = " + i + ", " + timeStepText,
        "2. Rate Formula:\n   R = (100 × I) / (P × T)",
        "3. Solve for R:\n   R = (100 × " +
          i +
          ") / (" +
          p +
          " × " +
          Number(t.toFixed(4)) +
          ") = " +
          fmt(calcR) +
          "%",
        "4. Total Amount:\n   A = P + I = " +
          p +
          " + " +
          i +
          " = " +
          fmt(calcA),
      ];
    } else if (hasP && hasR && hasI && !hasT && !hasA) {
      const calcT = (100 * i) / (p * r);
      const calcA = p + i;
      applyTimeOutputs(calcT);
      setAmount(fmt(calcA));
      newSolved = { time: true, amount: true };
      workSteps = [
        "1. Given: P = " + p + ", R = " + r + "%, I = " + i,
        "2. Time Formula:\n   T = (100 × I) / (P × R)",
        "3. Solve for T:\n   T = (100 × " +
          i +
          ") / (" +
          p +
          " × " +
          r +
          ") = " +
          calcT.toFixed(3) +
          " yrs",
        "4. Total Amount:\n   A = P + I = " +
          p +
          " + " +
          i +
          " = " +
          fmt(calcA),
      ];
    } else if (hasR && hasT && hasI && !hasP && !hasA) {
      const calcP = (100 * i) / (r * t);
      const calcA = calcP + i;
      setPrincipal(fmt(calcP));
      setAmount(fmt(calcA));
      newSolved = { principal: true, amount: true };
      workSteps = [
        "1. Given: R = " + r + "%, I = " + i + ", " + timeStepText,
        "2. Principal Formula:\n   P = (100 × I) / (R × T)",
        "3. Solve for P:\n   P = (100 × " +
          i +
          ") / (" +
          r +
          " × " +
          Number(t.toFixed(4)) +
          ") = " +
          fmt(calcP),
        "4. Total Amount:\n   A = P + I = " +
          fmt(calcP) +
          " + " +
          i +
          " = " +
          fmt(calcA),
      ];
    } else if (hasI && hasA && hasR && !hasP && !hasT) {
      const calcP = a - i;
      const calcT = (100 * i) / (calcP * r);
      setPrincipal(fmt(calcP));
      applyTimeOutputs(calcT);
      newSolved = { principal: true, time: true };
      workSteps = [
        "1. Given: A = " + a + ", I = " + i + ", R = " + r + "%",
        "2. Find Principal:\n   P = A - I = " +
          a +
          " - " +
          i +
          " = " +
          fmt(calcP),
        "3. Time Formula:\n   T = (100 × I) / (P × R)",
        "4. Solve for T:\n   T = (100 × " +
          i +
          ") / (" +
          fmt(calcP) +
          " × " +
          r +
          ") = " +
          calcT.toFixed(3) +
          " yrs",
      ];
    } else if (hasP && hasA && hasT && !hasI && !hasR) {
      const calcI = a - p;
      const calcR = (100 * calcI) / (p * t);
      setInterest(fmt(calcI));
      setRate(fmt(calcR));
      newSolved = { interest: true, rate: true };
      workSteps = [
        "1. Given: P = " + p + ", A = " + a + ", " + timeStepText,
        "2. Find Interest:\n   I = A - P = " +
          a +
          " - " +
          p +
          " = " +
          fmt(calcI),
        "3. Rate Formula:\n   R = (100 × I) / (P × T)",
        "4. Solve for R:\n   R = (100 × " +
          fmt(calcI) +
          ") / (" +
          p +
          " × " +
          Number(t.toFixed(4)) +
          ") = " +
          fmt(calcR) +
          "%",
      ];
    } else if (hasA && hasR && hasT && !hasP && !hasI) {
      const calcP = a / (1 + (r * t) / 100);
      const calcI = a - calcP;
      setPrincipal(fmt(calcP));
      setInterest(fmt(calcI));
      newSolved = { principal: true, interest: true };
      workSteps = [
        "1. Given: A = " + a + ", R = " + r + "%, " + timeStepText,
        "2. Principal from Amount Formula:\n   P = A / (1 + (R × T) / 100)",
        "3. Solve for P:\n   P = " +
          a +
          " / (1 + (" +
          r +
          " × " +
          Number(t.toFixed(4)) +
          ") / 100) = " +
          fmt(calcP),
        "4. Find Interest:\n   I = A - P = " +
          a +
          " - " +
          fmt(calcP) +
          " = " +
          fmt(calcI),
      ];
    } else if (hasP && hasA && hasR && !hasI && !hasT) {
      const calcI = a - p;
      const calcT = (100 * calcI) / (p * r);
      setInterest(fmt(calcI));
      applyTimeOutputs(calcT);
      newSolved = { interest: true, time: true };
      workSteps = [
        "1. Given: P = " + p + ", A = " + a + ", R = " + r + "%",
        "2. Find Interest:\n   I = A - P = " +
          a +
          " - " +
          p +
          " = " +
          fmt(calcI),
        "3. Time Formula:\n   T = (100 × I) / (P × R)",
        "4. Solve for T:\n   T = (100 × " +
          fmt(calcI) +
          ") / (" +
          p +
          " × " +
          r +
          ") = " +
          calcT.toFixed(3) +
          " yrs",
      ];
    } else if (hasI && hasA && hasT && !hasP && !hasR) {
      const calcP = a - i;
      const calcR = (100 * i) / (calcP * t);
      setPrincipal(fmt(calcP));
      setRate(fmt(calcR));
      newSolved = { principal: true, rate: true };
      workSteps = [
        "1. Given: A = " + a + ", I = " + i + ", " + timeStepText,
        "2. Find Principal:\n   P = A - I = " +
          a +
          " - " +
          i +
          " = " +
          fmt(calcP),
        "3. Rate Formula:\n   R = (100 × I) / (P × T)",
        "4. Solve for R:\n   R = (100 × " +
          i +
          ") / (" +
          fmt(calcP) +
          " × " +
          Number(t.toFixed(4)) +
          ") = " +
          fmt(calcR) +
          "%",
      ];
    } else if (hasP && hasI && hasA && !hasR && !hasT) {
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
          "P, I, and A are dependent (A = P + I). Please provide either Rate or Time as well.",
        );
      }
      return;
    } else if (hasP && hasI && hasA && hasT && !hasR) {
      if (Math.abs(p + i - a) > 0.01) {
        Alert.alert(
          "Inconsistent Entries",
          p + " + " + i + " ≠ " + a + ". Please check your numbers.",
        );
        return;
      }
      const calcR = (100 * i) / (p * t);
      setRate(fmt(calcR));
      newSolved = { rate: true };
      workSteps = [
        "1. Verified: P + I = " + p + " + " + i + " = " + a,
        "2. R = (100 × " +
          i +
          ") / (" +
          p +
          " × " +
          Number(t.toFixed(4)) +
          ") = " +
          fmt(calcR) +
          "%",
      ];
    } else if (hasP && hasI && hasA && hasR && !hasT) {
      if (Math.abs(p + i - a) > 0.01) {
        Alert.alert(
          "Inconsistent Entries",
          p + " + " + i + " ≠ " + a + ". Please check your numbers.",
        );
        return;
      }
      const calcT = (100 * i) / (p * r);
      applyTimeOutputs(calcT);
      newSolved = { time: true };
      workSteps = [
        "1. Verified: P + I = " + p + " + " + i + " = " + a,

        "2. T = (100 × " +
          i +
          ") / (" +
          p +
          " × " +
          r +
          ") = " +
          calcT.toFixed(3) +
          " yrs",
      ];
    } else {
      Alert.alert(
        "Reset Required",
        "Tap Reset before running a new combination of inputs.",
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
    setTimeYear("");
    setTimeMonth("");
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
            <Text style={styles.label}>Rate (% per annum)</Text>
            {solvedFields.rate && (
              <Text style={styles.solvedBadge}>Solved</Text>
            )}
          </View>
          <TextInput
            style={[styles.input, solvedFields.rate && styles.outputInput]}
            keyboardType="decimal-pad"
            placeholder="e.g. 5"
            placeholderTextColor={COLORS.muted}
            value={rate}
            onChangeText={setRate}
          />
        </View>

        {/* Time */}
        <View style={styles.fieldGroup}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Time (T)</Text>
            {solvedFields.time && (
              <Text style={styles.solvedBadge}>Solved</Text>
            )}
          </View>
          <View style={styles.timeRow}>
            <TextInput
              style={[
                styles.input,
                styles.halfInput,
                solvedFields.time && styles.outputInput,
              ]}
              keyboardType="decimal-pad"
              placeholder="Year(s)"
              placeholderTextColor={COLORS.muted}
              value={timeYear}
              onChangeText={setTimeYear}
            />
            <TextInput
              style={[
                styles.input,
                styles.halfInput,
                solvedFields.time && styles.outputInput,
              ]}
              keyboardType="decimal-pad"
              placeholder="Month(s)"
              placeholderTextColor={COLORS.muted}
              value={timeMonth}
              onChangeText={setTimeMonth}
            />
          </View>
        </View>

        {/* Interest */}
        <View style={styles.fieldGroup}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Simple Interest (I)</Text>
            {solvedFields.interest && (
              <Text style={styles.solvedBadge}>Solved</Text>
            )}
          </View>
          <TextInput
            style={[styles.input, solvedFields.interest && styles.outputInput]}
            keyboardType="decimal-pad"
            placeholder="e.g. 7500"
            placeholderTextColor={COLORS.muted}
            value={interest}
            onChangeText={setInterest}
          />
        </View>

        {/* Amount */}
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
            placeholder="e.g. 57500"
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
  timeRow: { flexDirection: "row", justifyContent: "space-between", gap: 10 },
  halfInput: { flex: 1 },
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
