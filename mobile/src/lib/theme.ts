import { useColorScheme } from "react-native";

const light = {
  bg: "#f2f2f7",
  card: "#ffffff",
  elevated: "#ffffff",
  text: "#0b0b0f",
  muted: "#6b6b76",
  faint: "#a1a1aa",
  border: "#e4e4e9",
  input: "#f2f2f7",
  primary: "#7c3aed",
  primarySoft: "#7c3aed1a",
  onPrimary: "#ffffff",
  success: "#059669",
  danger: "#dc2626",
  warning: "#d97706",
  info: "#4f46e5",
  track: "#e9e9ee",
};

const dark: typeof light = {
  bg: "#000000",
  card: "#1c1c1e",
  elevated: "#48484a",
  text: "#f5f5f7",
  muted: "#a1a1aa",
  faint: "#6b6b76",
  border: "#2c2c2e",
  input: "#2c2c2e",
  primary: "#a78bfa",
  primarySoft: "#a78bfa26",
  onPrimary: "#140a2e",
  success: "#34d399",
  danger: "#f87171",
  warning: "#fbbf24",
  info: "#818cf8",
  track: "#2c2c2e",
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === "dark" ? dark : light;
}

export const radius = { sm: 10, md: 14, lg: 20 };
