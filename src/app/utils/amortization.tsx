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

interface ScheduleRow {
  month: number;
  payment: string;
  principal: string;
  interest: string;
  balance: string;
}

interface LoanSummary {
  monthlyPayment: string;
  totalPayment: string;
  totalInterest: string;
  steps: string[];
}

export default function Amortization() {
  const [loanAmount, setLoanAmount] = useState("");
  const [interestRate, setInterestRate] = useState("");
  const [loanTerm, setLoanTerm] = useState("");
  const [schedule, setSchedule] = useState<ScheduleRow[]>([]);
  const [summary, setSummary] = useState<LoanSummary | null>(null);
  const [showWorking, setShowWorking] = useState(false);

  const fmt = (n: number): string =>
    n.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  function calculateAmortization() {
    const P = parseFloat(loanAmount);
    const annualRate = parseFloat(interestRate);
    const years = parseFloat(loanTerm);

    if (isNaN(P) || P <= 0) {
      Alert.alert(
        "Invalid Loan Amount",
        "Please enter a valid positive loan principal.",
      );
      return;
    }
    if (isNaN(annualRate) || annualRate < 0) {
      Alert.alert(
        "Invalid Interest Rate",
        "Please enter a valid interest rate (0 or higher).",
      );
      return;
    }
    if (isNaN(years) || years <= 0) {
      Alert.alert(
        "Invalid Loan Term",
        "Please enter a valid loan duration in years.",
      );
      return;
    }

    const n = Math.round(years * 12);
    if (n <= 0) {
      Alert.alert("Invalid Term", "Loan term must be at least 1 month.");
      return;
    }

    const r = annualRate / 100 / 12;
    let monthlyPayment = 0;

    if (r === 0) {
      monthlyPayment = P / n;
    } else {
      const factor = Math.pow(1 + r, n);
      monthlyPayment = (P * (r * factor)) / (factor - 1);
    }

    const totalPayment = monthlyPayment * n;
    const totalInterest = totalPayment - P;

    let balance = P;
    const rows: ScheduleRow[] = [];

    for (let month = 1; month <= n; month++) {
      const interestPaid = balance * r;
      let principalPaid = monthlyPayment - interestPaid;

      // Prevent tiny floating-point remainder on final payment
      if (month === n) {
        principalPaid = balance;
      }

      balance = Math.max(balance - principalPaid, 0);

      rows.push({
        month,
        payment: fmt(
          month === n ? principalPaid + interestPaid : monthlyPayment,
        ),
        principal: fmt(principalPaid),
        interest: fmt(interestPaid),
        balance: fmt(balance),
      });
    }

    const firstMonthInt = P * r;
    const firstMonthPrinc = monthlyPayment - firstMonthInt;

    const workSteps = [
      `1. Given:\n   Principal (P) = ${fmt(P)}\n   Annual Rate = ${annualRate}%\n   Term = ${years} yr(s) (${n} months)`,
      `2. Monthly Interest Rate (r):\n   r = ${annualRate}% / 12 = ${(r * 100).toFixed(4)}% (${r.toFixed(6)})`,
      r === 0
        ? `3. Monthly Payment (0% Interest):\n   M = P / n = ${fmt(P)} / ${n} = ${fmt(monthlyPayment)}`
        : `3. Amortization Formula:\n   M = P × [r(1 + r)ⁿ] / [(1 + r)ⁿ - 1]\n   M = ${fmt(monthlyPayment)}`,
      `4. Total Cost Breakdown:\n   Total Paid = ${fmt(monthlyPayment)} × ${n} = ${fmt(totalPayment)}\n   Total Interest = ${fmt(totalPayment)} - ${fmt(P)} = ${fmt(totalInterest)}`,
      `5. Month 1 Breakdown:\n   Interest = ${fmt(P)} × ${r.toFixed(6)} = ${fmt(firstMonthInt)}\n   Principal = ${fmt(monthlyPayment)} - ${fmt(firstMonthInt)} = ${fmt(firstMonthPrinc)}`,
    ];

    setSchedule(rows);
    setSummary({
      monthlyPayment: fmt(monthlyPayment),
      totalPayment: fmt(totalPayment),
      totalInterest: fmt(totalInterest),
      steps: workSteps,
    });
    setShowWorking(false);
  }

  function toggleWorking() {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setShowWorking((prev) => !prev);
  }

  function handleReset() {
    setLoanAmount("");
    setInterestRate("");
    setLoanTerm("");
    setSchedule([]);
    setSummary(null);
    setShowWorking(false);
  }
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 32 }}
    >
      {/* Input Card */}
      <View style={styles.card}>
        <Text style={styles.instruction}>
          Enter loan details to generate the monthly repayment schedule:
        </Text>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Loan Principal (P)</Text>
          <TextInput
            keyboardType="decimal-pad"
            style={styles.input}
            placeholder="e.g. 500000"
            placeholderTextColor={COLORS.muted}
            value={loanAmount}
            onChangeText={setLoanAmount}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Annual Interest Rate (%)</Text>
          <TextInput
            keyboardType="decimal-pad"
            style={styles.input}
            placeholder="e.g. 12"
            placeholderTextColor={COLORS.muted}
            value={interestRate}
            onChangeText={setInterestRate}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Loan Term (Years)</Text>
          <TextInput
            keyboardType="decimal-pad"
            style={styles.input}
            placeholder="e.g. 2"
            placeholderTextColor={COLORS.muted}
            value={loanTerm}
            onChangeText={setLoanTerm}
          />
        </View>

        <View style={styles.btnRow}>
          <TouchableOpacity
            onPress={calculateAmortization}
            style={styles.calcBtn}
          >
            <Text style={styles.btnText}>Calculate</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleReset} style={styles.resetBtn}>
            <Text style={styles.btnText}>Reset</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Summary & Show Working */}
      {summary && (
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Loan Summary</Text>

          <View style={styles.metricRow}>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Monthly Pay</Text>
              <Text style={styles.metricValuePrimary}>
                {summary.monthlyPayment}
              </Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Total Interest</Text>
              <Text style={styles.metricValueDanger}>
                {summary.totalInterest}
              </Text>
            </View>
          </View>

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total Repayment:</Text>
            <Text style={styles.totalValue}>{summary.totalPayment}</Text>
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
              {summary.steps.map((step, index) => (
                <Text key={index} style={styles.stepText}>
                  {step}
                </Text>
              ))}
            </View>
          )}
        </View>
      )}

      {/* Amortization Schedule Table */}
      {schedule.length > 0 && (
        <View style={styles.tableCard}>
          <Text style={styles.tableTitle}>
            Repayment Schedule ({schedule.length} Months)
          </Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={true}>
            <View>
              {/* Header */}
              <View style={styles.tableHeader}>
                <Text style={[styles.headerCell, styles.colMonth]}>Mo</Text>
                <Text style={[styles.headerCell, styles.colNum]}>Payment</Text>
                <Text style={[styles.headerCell, styles.colNum]}>
                  Principal
                </Text>
                <Text style={[styles.headerCell, styles.colNum]}>Interest</Text>
                <Text style={[styles.headerCell, styles.colNum]}>Balance</Text>
              </View>

              {/* Rows */}
              {schedule.map((item, idx) => (
                <View
                  key={item.month.toString()}
                  style={[styles.tableRow, idx % 2 === 1 && styles.tableRowAlt]}
                >
                  <Text style={[styles.cell, styles.colMonth, styles.boldCell]}>
                    {item.month}
                  </Text>
                  <Text style={[styles.cell, styles.colNum]}>
                    {item.payment}
                  </Text>
                  <Text style={[styles.cell, styles.colNum, styles.greenCell]}>
                    {item.principal}
                  </Text>
                  <Text style={[styles.cell, styles.colNum, styles.redCell]}>
                    {item.interest}
                  </Text>
                  <Text style={[styles.cell, styles.colNum]}>
                    {item.balance}
                  </Text>
                </View>
              ))}
            </View>
          </ScrollView>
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
  instruction: { fontSize: 14, color: COLORS.muted, marginBottom: 14 },
  fieldGroup: { marginBottom: 12 },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.text,
    marginBottom: 4,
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
  summaryCard: {
    marginTop: 16,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderLeftWidth: 5,
    borderLeftColor: COLORS.primary,
  },
  summaryTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.muted,
    textTransform: "uppercase",
    marginBottom: 10,
  },
  metricRow: { flexDirection: "row", gap: 10, marginBottom: 10 },
  metricBox: {
    flex: 1,
    backgroundColor: COLORS.background,
    padding: 12,
    borderRadius: 10,
  },
  metricLabel: { fontSize: 12, color: COLORS.muted, marginBottom: 2 },
  metricValuePrimary: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.primary,
  },
  metricValueDanger: { fontSize: 17, fontWeight: "700", color: COLORS.danger },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  totalLabel: { fontSize: 14, fontWeight: "600", color: COLORS.text },
  totalValue: { fontSize: 15, fontWeight: "700", color: COLORS.success },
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
    fontSize: 13,
    color: COLORS.text,
    lineHeight: 20,
    fontFamily: "monospace",
  },
  tableCard: {
    marginTop: 16,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tableTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 10,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: COLORS.primary,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
  headerCell: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 12.5,
    textAlign: "right",
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  tableRowAlt: { backgroundColor: COLORS.background },
  cell: { fontSize: 12.5, color: COLORS.text, textAlign: "right" },
  colMonth: { width: 42, textAlign: "center" },
  colNum: { width: 96, paddingRight: 6 },
  boldCell: { fontWeight: "700" },
  greenCell: { color: COLORS.success },
  redCell: { color: COLORS.danger },
});
