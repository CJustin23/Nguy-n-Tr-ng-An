import React from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { COLORS } from "../theme";
import {
  DEFAULT_KITCHEN_SUGGESTIONS,
  appendKitchenSuggestion,
  normalizeVietnamese,
} from "../utils/vn";

/** Native free-text Kitchen Note box with 1-tap quick chips (replaces rigid allergen checkboxes). */
export function KitchenNoteBox({
  value,
  onChange,
  label = "Ghi chú với nhà bếp",
  helper,
  placeholder = "VD: Dị ứng đậu phộng, không bỏ hành ngò, ít dầu mỡ...",
  compact = false,
  suggestions = DEFAULT_KITCHEN_SUGGESTIONS,
}: {
  value: string;
  onChange: (next: string) => void;
  label?: string;
  helper?: string;
  placeholder?: string;
  compact?: boolean;
  suggestions?: string[];
}) {
  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleCol}>
          <View style={styles.labelRow}>
            <MaterialCommunityIcons name="chef-hat" size={16} color={COLORS.red} />
            <Text style={styles.labelText}>{label}</Text>
          </View>
          {helper ? <Text style={styles.helperText}>{helper}</Text> : null}
        </View>
        {value.trim().length > 0 && (
          <Pressable
            onPress={() => onChange("")}
            style={styles.clearBtn}
            accessibilityLabel="Xóa ghi chú nhà bếp"
          >
            <Ionicons name="close" size={14} color={COLORS.muted} />
          </Pressable>
        )}
      </View>

      <TextInput
        multiline
        numberOfLines={compact ? 2 : 3}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={COLORS.muted}
        style={[styles.input, compact ? styles.inputCompact : styles.inputStandard]}
      />

      <View style={styles.chipRow}>
        {suggestions.map((chip) => {
          const added = normalizeVietnamese(value).includes(normalizeVietnamese(chip));
          return (
            <Pressable
              key={chip}
              onPress={() => onChange(appendKitchenSuggestion(value, chip))}
              style={[styles.chip, added ? styles.chipActive : styles.chipIdle]}
            >
              <Text style={[styles.chipText, added ? styles.chipTextActive : styles.chipTextIdle]}>
                {added ? `✓ ${chip}` : `+ ${chip}`}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    backgroundColor: COLORS.blushBg,
    borderWidth: 1,
    borderColor: COLORS.blushBorder,
    padding: 12,
    gap: 8,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  titleCol: {
    flex: 1,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  labelText: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.dark,
  },
  helperText: {
    fontSize: 10,
    color: COLORS.muted,
    marginTop: 2,
  },
  clearBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.blushBorder,
    backgroundColor: COLORS.white,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
    color: COLORS.dark,
    textAlignVertical: "top",
  },
  inputCompact: {
    minHeight: 46,
  },
  inputStandard: {
    minHeight: 62,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipActive: {
    backgroundColor: COLORS.red,
    borderColor: COLORS.red,
  },
  chipIdle: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.blushBorder,
  },
  chipText: {
    fontSize: 10,
    fontWeight: "700",
  },
  chipTextActive: {
    color: COLORS.white,
  },
  chipTextIdle: {
    color: COLORS.dark,
  },
});
