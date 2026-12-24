import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from "react-native";
import { COLORS } from "../../constants/theme";

function factorial(n: number): number {
  if (n < 0 || !Number.isInteger(n)) return NaN;
  if (n > 170) return Infinity;
  if (n === 0 || n === 1) return 1;
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

function evaluateExpression(
  rawExpr: string,
  isDeg: boolean,
  ansVal: number,
): string {
  try {
    let expr = rawExpr.trim();
    if (!expr) return "";

    // Auto-close any unclosed parentheses
    const openParens = (expr.match(/\(/g) || []).length;
    const closeParens = (expr.match(/\)/g) || []).length;
    if (openParens > closeParens) {
      expr += ")".repeat(openParens - closeParens);
    }

    // Replace constants and Ans
    expr = expr
      .replace(/Ans/g, `(${ansVal})`)
      .replace(/π/g, `(${Math.PI})`)
      .replace(/\be\b/g, `(${Math.E})`);

    // Implicit multiplication: 2π -> 2*π, 2(3) -> 2*(3), )( -> )*(, 2sin -> 2*sin
    expr = expr
      .replace(/(\d|\))(\(|sin|cos|tan|asin|acos|atan|ln|log|√)/g, "$1*$2")
      .replace(/\)(\d)/g, ")*$1");

    // Visual operators to JS operators
    expr = expr
      .replace(/×/g, "*")
      .replace(/÷/g, "/")
      .replace(/−/g, "-")
      .replace(/\^/g, "**")
      .replace(/%/g, "/100");

    // Handle factorials like 5! or (3+2)!
    expr = expr.replace(/(\d+(?:\.\d+)?|\([^()]+\))!/g, "fact($1)");

    // Map functions to helper calls
    expr = expr
      .replace(/asin\(/g, "_asin(")
      .replace(/acos\(/g, "_acos(")
      .replace(/atan\(/g, "_atan(")
      .replace(/\bsin\(/g, "_sin(")
      .replace(/\bcos\(/g, "_cos(")
      .replace(/\btan\(/g, "_tan(")
      .replace(/\bln\(/g, "Math.log(")
      .replace(/\blog\(/g, "Math.log10(")
      .replace(/√\(/g, "Math.sqrt(");

    const toRad = (x: number) => (isDeg ? (x * Math.PI) / 180 : x);
    const fromRad = (x: number) => (isDeg ? (x * 180) / Math.PI : x);

    const _sin = (x: number) => {
      if (isDeg && x % 180 === 0) return 0;
      return Math.sin(toRad(x));
    };
    const _cos = (x: number) => {
      if (isDeg && Math.abs(x % 180) === 90) return 0;
      return Math.cos(toRad(x));
    };
    const _tan = (x: number) => {
      if (isDeg && Math.abs(x % 180) === 90) return NaN;
      if (isDeg && x % 180 === 0) return 0;
      return Math.tan(toRad(x));
    };
    const _asin = (x: number) => fromRad(Math.asin(x));
    const _acos = (x: number) => fromRad(Math.acos(x));
    const _atan = (x: number) => fromRad(Math.atan(x));

    const fn = new Function(
      "fact",
      "_sin",
      "_cos",
      "_tan",
      "_asin",
      "_acos",
      "_atan",
      `"use strict"; return (${expr});`,
    );

    const result = fn(factorial, _sin, _cos, _tan, _asin, _acos, _atan);

    if (typeof result !== "number" || Number.isNaN(result)) {
      return "Math Error";
    }
    if (!Number.isFinite(result)) {
      return result > 0 ? "Infinity" : "-Infinity";
    }

    // Round floating-point noise (e.g., sin(30°) = 0.49999999999999994 -> 0.5)
    const rounded = Number(result.toPrecision(12));
    return rounded.toString();
  } catch {
    return "Syntax Error";
  }
}

export default function ScientificCalculator() {
  const [expression, setExpression] = useState("");
  const [history, setHistory] = useState("");
  const [ans, setAns] = useState<number>(0);
  const [isDeg, setIsDeg] = useState(true);
  const [isInv, setIsInv] = useState(false);
  const [justEvaluated, setJustEvaluated] = useState(false);

  function appendToken(token: string, isOperator = false) {
    if (expression === "Math Error" || expression === "Syntax Error") {
      setExpression(token);
      setJustEvaluated(false);
      return;
    }

    if (justEvaluated) {
      if (isOperator) {
        setExpression((prev) => prev + token);
      } else {
        setHistory(`Ans = ${expression}`);
        setExpression(token);
      }
      setJustEvaluated(false);
    } else {
      setExpression((prev) => prev + token);
    }
  }

  function handleBackspace() {
    if (
      justEvaluated ||
      expression === "Math Error" ||
      expression === "Syntax Error"
    ) {
      setExpression("");
      setJustEvaluated(false);
      return;
    }
    // Remove multi-character tokens cleanly
    const multiTokens = [
      "asin(",
      "acos(",
      "atan(",
      "sin(",
      "cos(",
      "tan(",
      "log(",
      "ln(",
      "Ans",
      "√(",
    ];
    for (const t of multiTokens) {
      if (expression.endsWith(t)) {
        setExpression((prev) => prev.slice(0, -t.length));
        return;
      }
    }
    setExpression((prev) => prev.slice(0, -1));
  }

  function handleClear() {
    setExpression("");
    setHistory("");
    setJustEvaluated(false);
  }

  function handleEquals() {
    if (!expression.trim()) return;
    const res = evaluateExpression(expression, isDeg, ans);
    setHistory(`${expression} =`);
    setExpression(res);
    setJustEvaluated(true);
    const numRes = parseFloat(res);
    if (!isNaN(numRes) && Number.isFinite(numRes)) {
      setAns(numRes);
    }
  }
  type KeyConfig = {
    label: string;
    onPress: () => void;
    variant?: "sci" | "num" | "op" | "eq" | "clear" | "activeToggle";
  };

  const rows: KeyConfig[][] = [
    [
      {
        label: isDeg ? "DEG" : "RAD",
        onPress: () => setIsDeg((p) => !p),
        variant: "activeToggle",
      },
      {
        label: "INV",
        onPress: () => setIsInv((p) => !p),
        variant: isInv ? "activeToggle" : "sci",
      },
      { label: "x!", onPress: () => appendToken("!", true), variant: "sci" },
      { label: "(", onPress: () => appendToken("("), variant: "sci" },
      { label: ")", onPress: () => appendToken(")"), variant: "sci" },
    ],
    [
      {
        label: isInv ? "sin⁻¹" : "sin",
        onPress: () => appendToken(isInv ? "asin(" : "sin("),
        variant: "sci",
      },
      {
        label: isInv ? "cos⁻¹" : "cos",
        onPress: () => appendToken(isInv ? "acos(" : "cos("),
        variant: "sci",
      },
      {
        label: isInv ? "tan⁻¹" : "tan",
        onPress: () => appendToken(isInv ? "atan(" : "tan("),
        variant: "sci",
      },
      { label: "%", onPress: () => appendToken("%", true), variant: "sci" },
      { label: "AC", onPress: handleClear, variant: "clear" },
    ],
    [
      {
        label: isInv ? "eˣ" : "ln",
        onPress: () => appendToken(isInv ? "e^(" : "ln("),
        variant: "sci",
      },
      {
        label: isInv ? "10ˣ" : "log",
        onPress: () => appendToken(isInv ? "10^(" : "log("),
        variant: "sci",
      },
      {
        label: isInv ? "x²" : "√",
        onPress: () => appendToken(isInv ? "^2" : "√(", isInv),
        variant: "sci",
      },
      { label: "xʸ", onPress: () => appendToken("^", true), variant: "sci" },
      { label: "⌫", onPress: handleBackspace, variant: "clear" },
    ],
    [
      { label: "π", onPress: () => appendToken("π"), variant: "sci" },
      { label: "7", onPress: () => appendToken("7"), variant: "num" },
      { label: "8", onPress: () => appendToken("8"), variant: "num" },
      { label: "9", onPress: () => appendToken("9"), variant: "num" },
      { label: "÷", onPress: () => appendToken("÷", true), variant: "op" },
    ],
    [
      { label: "e", onPress: () => appendToken("e"), variant: "sci" },
      { label: "4", onPress: () => appendToken("4"), variant: "num" },
      { label: "5", onPress: () => appendToken("5"), variant: "num" },
      { label: "6", onPress: () => appendToken("6"), variant: "num" },
      { label: "×", onPress: () => appendToken("×", true), variant: "op" },
    ],
    [
      { label: "Ans", onPress: () => appendToken("Ans"), variant: "sci" },
      { label: "1", onPress: () => appendToken("1"), variant: "num" },
      { label: "2", onPress: () => appendToken("2"), variant: "num" },
      { label: "3", onPress: () => appendToken("3"), variant: "num" },
      { label: "−", onPress: () => appendToken("−", true), variant: "op" },
    ],
    [
      {
        label: "EXP",
        onPress: () => appendToken("×10^", true),
        variant: "sci",
      },
      { label: "0", onPress: () => appendToken("0"), variant: "num" },
      { label: ".", onPress: () => appendToken("."), variant: "num" },
      { label: "=", onPress: handleEquals, variant: "eq" },
      { label: "+", onPress: () => appendToken("+", true), variant: "op" },
    ],
  ];

  return (
    <View style={styles.container}>
      {/* Display Screen */}
      <View style={styles.displayCard}>
        <View style={styles.badgeRow}>
          <Text style={styles.modeBadge}>{isDeg ? "DEG" : "RAD"}</Text>
          {isInv && <Text style={styles.invBadge}>INV</Text>}
          <Text style={styles.ansText}>Ans: {ans}</Text>
        </View>

        <Text style={styles.historyText} numberOfLines={1}>
          {history || " "}
        </Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.exprScroll}
        >
          <Text style={styles.expressionText} selectable>
            {expression || "0"}
          </Text>
        </ScrollView>
      </View>

      {/* Keypad */}
      <View style={styles.keypad}>
        {rows.map((row, rIdx) => (
          <View key={rIdx} style={styles.keyRow}>
            {row.map((btn, bIdx) => {
              const btnStyle = [
                styles.key,
                btn.variant === "num" && styles.keyNum,
                btn.variant === "sci" && styles.keySci,
                btn.variant === "op" && styles.keyOp,
                btn.variant === "eq" && styles.keyEq,
                btn.variant === "clear" && styles.keyClear,
                btn.variant === "activeToggle" && styles.keyToggle,
              ];
              const txtStyle = [
                styles.keyText,
                btn.variant === "num" && styles.txtNum,
                btn.variant === "sci" && styles.txtSci,
                btn.variant === "op" && styles.txtOp,
                (btn.variant === "eq" ||
                  btn.variant === "clear" ||
                  btn.variant === "activeToggle") &&
                  styles.txtWhite,
              ];

              return (
                <TouchableOpacity
                  key={bIdx}
                  style={btnStyle}
                  onPress={btn.onPress}
                  activeOpacity={0.7}
                >
                  <Text style={txtStyle}>{btn.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    padding: 12,
    justifyContent: "space-between",
  },
  displayCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    minHeight: 145,
    justifyContent: "space-between",
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  modeBadge: {
    backgroundColor: COLORS.primaryLight,
    color: COLORS.primary,
    fontWeight: "700",
    fontSize: 11,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  invBadge: {
    backgroundColor: "#FEF3C7",
    color: "#B45309",
    fontWeight: "700",
    fontSize: 11,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  ansText: {
    marginLeft: "auto",
    fontSize: 12,
    color: COLORS.muted,
    fontWeight: "600",
  },
  historyText: {
    fontSize: 15,
    color: COLORS.muted,
    textAlign: "right",
    marginTop: 8,
  },
  exprScroll: {
    flexGrow: 1,
    justifyContent: "flex-end",
    alignItems: "flex-end",
  },
  expressionText: {
    fontSize: 34,
    fontWeight: "700",
    color: COLORS.text,
    textAlign: "right",
  },
  keypad: {
    flex: 1,
    marginTop: 12,
    gap: 8,
  },
  keyRow: {
    flex: 1,
    flexDirection: "row",
    gap: 8,
  },
  key: {
    flex: 1,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  keyNum: {
    backgroundColor: COLORS.card,
  },
  keySci: {
    backgroundColor: "#E2E8F0",
  },
  keyOp: {
    backgroundColor: COLORS.primaryLight,
    borderColor: "#BFDBFE",
  },
  keyEq: {
    backgroundColor: COLORS.success,
    borderColor: COLORS.success,
  },
  keyClear: {
    backgroundColor: COLORS.danger,
    borderColor: COLORS.danger,
  },
  keyToggle: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  keyText: {
    fontSize: 16,
    fontWeight: "700",
  },
  txtNum: {
    fontSize: 20,
    color: COLORS.text,
  },
  txtSci: {
    fontSize: 14,
    color: COLORS.text,
  },
  txtOp: {
    fontSize: 20,
    color: COLORS.primary,
  },
  txtWhite: {
    color: "#FFFFFF",
  },
});
