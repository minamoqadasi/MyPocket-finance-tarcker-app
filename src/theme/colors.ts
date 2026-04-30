export type ThemeMode = "light" | "dark";
export type BackgroundPreset = "lavender" | "midnight" | "sunset";

type ThemeTokens = {
  mode: ThemeMode;
  backgroundPreset: BackgroundPreset;
  background: string;
  backgroundAlt: string;
  surface: string;
  surfaceMuted: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryStrong: string;
  primarySoft: string;
  success: string;
  danger: string;
  border: string;
  shadow: string;
  chart: string[];
};

const shared = {
  white: "#fffdfc",
  black: "#10211d",
};

const presets: Record<BackgroundPreset, { light: string; dark: string }> = {
  lavender: { light: "#eef8e7", dark: "#10211d" },
  midnight: { light: "#e7f3ef", dark: "#0d1816" },
  sunset: { light: "#f4f7e7", dark: "#1a2417" },
};

export const authColors = {
  canvas: "#eef8e7",
  card: "#fffdfc",
  text: "#18312b",
  textMuted: "#5d7a6e",
  primary: "#35976f",
  primarySoft: "#dff2e7",
  border: "rgba(24, 49, 43, 0.08)",
  shadow: "rgba(18, 58, 43, 0.14)",
};

export function getTheme(mode: ThemeMode, backgroundPreset: BackgroundPreset): ThemeTokens {
  if (mode === "dark") {
    return {
      mode,
      backgroundPreset,
      background: presets[backgroundPreset].dark,
      backgroundAlt: "#152a25",
      surface: "#1d342e",
      surfaceMuted: "#294740",
      text: "#f3fbf6",
      textMuted: "#bfd9ce",
      primary: "#7ad4aa",
      primaryStrong: "#46b485",
      primarySoft: "#24443a",
      success: "#9be7a8",
      danger: "#ffb0a8",
      border: "rgba(255, 255, 255, 0.08)",
      shadow: "rgba(0, 0, 0, 0.28)",
      chart: ["#7ad4aa", "#46b485", "#b7d67a", "#86cbb8", "#f0c66c"],
    };
  }

  return {
    mode,
    backgroundPreset,
    background: presets[backgroundPreset].light,
    backgroundAlt: "#e5f1e7",
    surface: shared.white,
    surfaceMuted: "#edf7ef",
    text: "#18312b",
    textMuted: "#5d7a6e",
    primary: "#49b088",
    primaryStrong: "#35976f",
    primarySoft: "#dff2e7",
    success: "#277a45",
    danger: "#dc2626",
    border: "rgba(24, 49, 43, 0.08)",
    shadow: "rgba(18, 58, 43, 0.14)",
    chart: ["#49b088", "#74c7a8", "#b7d67a", "#f0c66c", "#86cbb8"],
  };
}
