import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  LayoutAnimation,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../../constants/theme";

type CategoryKey =
  | "length"
  | "mass"
  | "volume"
  | "temperature"
  | "pressure"
  | "speed"
  | "energy";

interface UnitDef {
  id: string;
  label: string;
  symbol: string;
  toBase: number; // multiplier to convert 1 unit -> SI base unit
}

interface CategoryConfig {
  key: CategoryKey;
  title: string;
  baseSymbol: string;
  units: UnitDef[];
}

const CATEGORIES: CategoryConfig[] = Array.of(
  {
    key: "length",
    title: "Length",
    baseSymbol: "m",
    units: Array.of(
      { id: "m", label: "Meter", symbol: "m", toBase: 1 },
      { id: "km", label: "Kilometer", symbol: "km", toBase: 1000 },
      { id: "cm", label: "Centimeter", symbol: "cm", toBase: 0.01 },
      { id: "mm", label: "Millimeter", symbol: "mm", toBase: 0.001 },
      { id: "um", label: "Micrometer", symbol: "μm", toBase: 1e-6 },
      { id: "nm", label: "Nanometer", symbol: "nm", toBase: 1e-9 },
      { id: "in", label: "Inch", symbol: "in", toBase: 0.0254 },
      { id: "ft", label: "Foot", symbol: "ft", toBase: 0.3048 },
    ),
  },
  {
    key: "mass",
    title: "Mass",
    baseSymbol: "kg",
    units: Array.of(
      { id: "kg", label: "Kilogram", symbol: "kg", toBase: 1 },
      { id: "g", label: "Gram", symbol: "g", toBase: 0.001 },
      { id: "mg", label: "Milligram", symbol: "mg", toBase: 1e-6 },
      { id: "t", label: "Metric Tonne", symbol: "t", toBase: 1000 },
      { id: "lb", label: "Pound", symbol: "lb", toBase: 0.45359237 },
      { id: "oz", label: "Ounce", symbol: "oz", toBase: 0.028349523 },
    ),
  },
  {
    key: "volume",
    title: "Volume",
    baseSymbol: "m³",
    units: Array.of(
      { id: "m3", label: "Cubic Meter", symbol: "m³", toBase: 1 },
      {
        id: "dm3",
        label: "Cubic Decimeter / Liter",
        symbol: "dm³ (L)",
        toBase: 0.001,
      },
      {
        id: "cm3",
        label: "Cubic Centimeter / mL",
        symbol: "cm³ (mL)",
        toBase: 1e-6,
      },
      { id: "mm3", label: "Cubic Millimeter", symbol: "mm³", toBase: 1e-9 },
    ),
  },
  {
    key: "temperature",
    title: "Temperature",
    baseSymbol: "K",
    units: Array.of(
      { id: "C", label: "Celsius", symbol: "°C", toBase: 1 },
      { id: "K", label: "Kelvin", symbol: "K", toBase: 1 },
      { id: "F", label: "Fahrenheit", symbol: "°F", toBase: 1 },
    ),
  },
  {
    key: "pressure",
    title: "Pressure",
    baseSymbol: "Pa",
    units: Array.of(
      { id: "Pa", label: "Pascal (N/m²)", symbol: "Pa", toBase: 1 },
      { id: "kPa", label: "Kilopascal", symbol: "kPa", toBase: 1000 },
      { id: "atm", label: "Atmosphere", symbol: "atm", toBase: 101325 },
      {
        id: "mmHg",
        label: "Millimeter of Mercury",
        symbol: "mmHg",
        toBase: 133.322368,
      },
      { id: "bar", label: "Bar", symbol: "bar", toBase: 100000 },
    ),
  },
  {
    key: "speed",
    title: "Speed",
    baseSymbol: "m/s",
    units: Array.of(
      { id: "ms", label: "Meters per second", symbol: "m/s", toBase: 1 },
      {
        id: "kmh",
        label: "Kilometers per hour",
        symbol: "km/h",
        toBase: 1 / 3.6,
      },
      { id: "mph", label: "Miles per hour", symbol: "mph", toBase: 0.44704 },
    ),
  },
  {
    key: "energy",
    title: "Energy",
    baseSymbol: "J",
    units: Array.of(
      { id: "J", label: "Joule", symbol: "J", toBase: 1 },
      { id: "kJ", label: "Kilojoule", symbol: "kJ", toBase: 1000 },
      { id: "cal", label: "Calorie", symbol: "cal", toBase: 4.184 },
      { id: "kcal", label: "Kilocalorie", symbol: "kcal", toBase: 4184 },
      {
        id: "eV",
        label: "Electronvolt",
        symbol: "eV",
        toBase: 1.602176634e-19,
      },
    ),
  },
);

function convertTemperature(val: number, fromId: string, toId: string): number {
  if (fromId === toId) return val;
  let celsius = val;
  if (fromId === "K") celsius = val - 273.15;
  else if (fromId === "F") celsius = ((val - 32) * 5) / 9;

  if (toId === "C") return celsius;
  if (toId === "K") return celsius + 273.15;
  return (celsius * 9) / 5 + 32;
}

function getTempFormula(
  val: number,
  fromId: string,
  toId: string,
  resultStr: string,
): string {
  if (fromId === toId) return `Same unit: ${val} = ${resultStr}`;
  if (fromId === "C" && toId === "K")
    return `T(K) = T(°C) + 273.15 = ${val} + 273.15 = ${resultStr} K`;
  if (fromId === "K" && toId === "C")
    return `T(°C) = T(K) − 273.15 = ${val} − 273.15 = ${resultStr} °C`;
  if (fromId === "C" && toId === "F")
    return `T(°F) = (T(°C) × 9/5) + 32 = (${val} × 1.8) + 32 = ${resultStr} °F`;
  if (fromId === "F" && toId === "C")
    return `T(°C) = (T(°F) − 32) × 5/9 = (${val} − 32) × 5/9 = ${resultStr} °C`;
  if (fromId === "K" && toId === "F")
    return `First convert K → °C (${val} − 273.15), then °C → °F = ${resultStr} °F`;
  return `First convert °F → °C ((${val} − 32) × 5/9), then °C → K = ${resultStr} K`;
}

function formatSci(n: number): string {
  if (n === 0) return "0";
  const abs = Math.abs(n);
  if (abs >= 1e7 || abs < 1e-4) {
    return n.toExponential(4);
  }
  return Number(n.toPrecision(7)).toString();
}

export default function UnitConverter() {
  const [catKey, setCatKey] = useState<CategoryKey>("length");
  const [fromId, setFromId] = useState<string>("km");
  const [toId, setToId] = useState<string>("m");
  const [inputVal, setInputVal] = useState<string>("1");
  const [showWorking, setShowWorking] = useState<boolean>(false);

  const currentCat = CATEGORIES.find((c) => c.key === catKey) || CATEGORIES[0];
  const fromUnit =
    currentCat.units.find((u) => u.id === fromId) || currentCat.units[0];
  const toUnit =
    currentCat.units.find((u) => u.id === toId) || currentCat.units[1];

  function handleSelectCategory(key: CategoryKey) {
    const nextCat = CATEGORIES.find((c) => c.key === key)!;
    setCatKey(key);
    setFromId(nextCat.units[0].id);
    setToId(nextCat.units[1]?.id || nextCat.units[0].id);
    setInputVal("1");
  }

  function handleSwap() {
    setFromId(toUnit.id);
    setToId(fromUnit.id);
  }

  function toggleWorking() {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setShowWorking((prev) => !prev);
  }

  const parsedNum = parseFloat(inputVal);
  const isValid =
    inputVal.trim() !== "" && !isNaN(parsedNum) && Number.isFinite(parsedNum);

  let convertedValue = 0;
  if (isValid) {
    if (catKey === "temperature") {
      convertedValue = convertTemperature(parsedNum, fromUnit.id, toUnit.id);
    } else {
      const inBase = parsedNum * fromUnit.toBase;
      convertedValue = inBase / toUnit.toBase;
    }
  }

  const formattedResult = isValid ? formatSci(convertedValue) : "—";

  const workingSteps: string[] = isValid
    ? catKey === "temperature"
      ? [
          `1. Category: Temperature`,
          `2. Formula Applied:\n   ${getTempFormula(parsedNum, fromUnit.id, toUnit.id, formattedResult)}`,
        ]
      : [
          `1. Convert ${fromUnit.symbol} to SI Base (${currentCat.baseSymbol}):\n   1 ${fromUnit.symbol} = ${formatSci(fromUnit.toBase)} ${currentCat.baseSymbol}\n   ${parsedNum} × ${formatSci(fromUnit.toBase)} = ${formatSci(parsedNum * fromUnit.toBase)} ${currentCat.baseSymbol}`,
          `2. Convert SI Base (${currentCat.baseSymbol}) to ${toUnit.symbol}:\n   1 ${toUnit.symbol} = ${formatSci(toUnit.toBase)} ${currentCat.baseSymbol}\n   ${formatSci(parsedNum * fromUnit.toBase)} ÷ ${formatSci(toUnit.toBase)} = ${formattedResult} ${toUnit.symbol}`,
        ]
    : [];
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 32 }}
    >
      {/* Category Selector Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.catScroll}
        contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
      >
        {CATEGORIES.map((cat) => {
          const active = cat.key === catKey;
          return (
            <TouchableOpacity
              key={cat.key}
              style={[styles.catPill, active && styles.catPillActive]}
              onPress={() => handleSelectCategory(cat.key)}
            >
              <Text
                style={[styles.catPillText, active && styles.catPillTextActive]}
              >
                {cat.title}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Main Converter Card */}
      <View style={styles.card}>
        <Text style={styles.label}>Value to Convert</Text>
        <View style={styles.inputRow}>
          <TextInput
            style={styles.mainInput}
            keyboardType="numbers-and-punctuation"
            placeholder="Enter value"
            placeholderTextColor={COLORS.muted}
            value={inputVal}
            onChangeText={setInputVal}
          />
          {inputVal.length > 0 && (
            <TouchableOpacity
              style={styles.clearBtn}
              onPress={() => setInputVal("")}
            >
              <Ionicons name="close-circle" size={22} color={COLORS.muted} />
            </TouchableOpacity>
          )}
        </View>

        {/* FROM Unit Chips */}
        <Text style={[styles.label, { marginTop: 14 }]}>
          From ({fromUnit.label})
        </Text>
        <View style={styles.unitGrid}>
          {currentCat.units.map((u) => {
            const selected = u.id === fromUnit.id;
            return (
              <TouchableOpacity
                key={u.id}
                style={[styles.unitChip, selected && styles.unitChipActive]}
                onPress={() => setFromId(u.id)}
              >
                <Text
                  style={[
                    styles.unitChipText,
                    selected && styles.unitChipTextActive,
                  ]}
                >
                  {u.symbol}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Swap Button */}
        <View style={styles.swapRow}>
          <TouchableOpacity style={styles.swapBtn} onPress={handleSwap}>
            <Ionicons name="swap-vertical" size={18} color={COLORS.primary} />
            <Text style={styles.swapText}>Swap Units</Text>
          </TouchableOpacity>
        </View>

        {/* TO Unit Chips */}
        <Text style={styles.label}>To ({toUnit.label})</Text>
        <View style={styles.unitGrid}>
          {currentCat.units.map((u) => {
            const selected = u.id === toUnit.id;
            return (
              <TouchableOpacity
                key={u.id}
                style={[styles.unitChip, selected && styles.unitChipToActive]}
                onPress={() => setToId(u.id)}
              >
                <Text
                  style={[
                    styles.unitChipText,
                    selected && styles.unitChipTextActive,
                  ]}
                >
                  {u.symbol}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Output Banner */}
      <View style={styles.resultCard}>
        <Text style={styles.resultSub}>
          {isValid
            ? `${parsedNum} ${fromUnit.symbol} =`
            : "Enter a valid number above"}
        </Text>
        <Text style={styles.resultMain} selectable>
          {formattedResult} {isValid ? toUnit.symbol : ""}
        </Text>

        {isValid && (
          <>
            <TouchableOpacity
              style={styles.workingToggle}
              onPress={toggleWorking}
            >
              <Text style={styles.workingToggleText}>
                {showWorking
                  ? "Hide Conversion Steps"
                  : "Show Conversion Steps"}
              </Text>
              <Ionicons
                name={showWorking ? "chevron-up" : "chevron-down"}
                size={18}
                color={COLORS.primary}
              />
            </TouchableOpacity>

            {showWorking && (
              <View style={styles.stepsBox}>
                {workingSteps.map((step, idx) => (
                  <Text key={idx} style={styles.stepText}>
                    {step}
                  </Text>
                ))}
              </View>
            )}
          </>
        )}
      </View>

      {/* Quick Reference: All Units in Category */}
      {isValid && (
        <View style={[styles.card, { marginTop: 14 }]}>
          <Text style={styles.refTitle}>
            All {currentCat.title} Equivalents
          </Text>
          {currentCat.units.map((u) => {
            const val =
              catKey === "temperature"
                ? convertTemperature(parsedNum, fromUnit.id, u.id)
                : (parsedNum * fromUnit.toBase) / u.toBase;
            return (
              <View key={u.id} style={styles.refRow}>
                <Text style={styles.refUnit}>{u.label}</Text>
                <Text style={styles.refVal}>
                  {formatSci(val)} {u.symbol}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, padding: 16 },
  catScroll: { marginBottom: 12, maxHeight: 46 },
  catPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  catPillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  catPillText: { fontSize: 13.5, fontWeight: "700", color: COLORS.text },
  catPillTextActive: { color: "#FFFFFF" },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 6,
  },
  inputRow: { flexDirection: "row", alignItems: "center" },
  mainInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 18,
    fontWeight: "700",
    backgroundColor: COLORS.background,
    color: COLORS.text,
  },
  clearBtn: { position: "absolute", right: 12 },
  unitGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  unitChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  unitChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  unitChipToActive: {
    backgroundColor: COLORS.success,
    borderColor: COLORS.success,
  },
  unitChipText: { fontSize: 13.5, fontWeight: "700", color: COLORS.text },
  unitChipTextActive: { color: "#FFFFFF" },
  swapRow: { alignItems: "center", marginVertical: 12 },
  swapBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
  },
  swapText: { color: COLORS.primary, fontWeight: "700", fontSize: 13 },
  resultCard: {
    marginTop: 14,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderLeftWidth: 5,
    borderLeftColor: COLORS.success,
  },
  resultSub: { fontSize: 13, color: COLORS.muted, fontWeight: "600" },
  resultMain: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.success,
    marginTop: 4,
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
    fontSize: 13,
    color: COLORS.text,
    lineHeight: 20,
    fontFamily: "monospace",
  },
  refTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 8,
  },
  refRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  refUnit: { fontSize: 13.5, color: COLORS.muted },
  refVal: { fontSize: 13.5, fontWeight: "700", color: COLORS.text },
});
