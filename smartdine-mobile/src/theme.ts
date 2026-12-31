import { Platform } from "react-native";

export const COLORS = {
  red: "#EF2A39",
  redDark: "#D61F2D",
  pink: "#FF939B",
  pinkLight: "#FFA3AB",
  tint: "#FFF1F2",
  blushBg: "#FFF8F9",
  blushBorder: "#FFE1E6",
  dark: "#3C2F2F",
  espresso: "#261C1C",
  muted: "#6A6A6A",
  surface: "#F3F4F6",
  border: "#EAEAEA",
  white: "#FFFFFF",
  star: "#FF9633",
  goldBg: "#FFF3CD",
  goldText: "#9A6700",
  yellow: "#FFE066",
  mild: "#1CC019",
  safeGreen: "#15803D",
  safeTint: "#F0FDF4",
  safeBorder: "#BBF7D0",
  allergenRed: "#B91C1C",
  allergenTint: "#FEF2F2",
  allergenBorder: "#FECACA",
  amberTint: "#FFF7ED",
  amberBorder: "#FDBA74",
  amberText: "#9A3412",
} as const;

export const GRADIENT_FOODGO: readonly [string, string, string] = [
  "#FFA3AB",
  "#EF2A39",
  "#DC1B2B",
];

export const SHADOWS = {
  card: Platform.select({
    ios: {
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.07,
      shadowRadius: 14,
    },
    default: {
      elevation: 4,
    },
  }),
  red: Platform.select({
    ios: {
      shadowColor: "#EF2A39",
      shadowOffset: { width: 0, height: 5 },
      shadowOpacity: 0.25,
      shadowRadius: 12,
    },
    default: {
      elevation: 5,
    },
  }),
  dark: Platform.select({
    ios: {
      shadowColor: "#3C2F2F",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.22,
      shadowRadius: 14,
    },
    default: {
      elevation: 6,
    },
  }),
};
