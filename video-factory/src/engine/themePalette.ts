export interface BrightThemeTokens {
  track: "tahsili" | "gat" | "step";
  primary: string;
  secondary: string;
  dark: string;
  lightBg: string;
  border: string;
  gradient: string;
  barGradient: string;
}

export const PLATFORM_PALETTES: Record<string, BrightThemeTokens> = {
  "tahsili-math": {
    "track": "tahsili",
    "primary": "#15803D",
    "secondary": "#16A34A",
    "dark": "#14532D",
    "lightBg": "#F0FDF4",
    "border": "#86EFAC",
    "gradient": "linear-gradient(135deg, #14532D 0%, #15803D 100%)",
    "barGradient": "linear-gradient(270deg, #15803D 0%, #4ADE80 100%)"
  },
  "tahsili-physics": {
    "track": "tahsili",
    "primary": "#0284C7",
    "secondary": "#0EA5E9",
    "dark": "#0369A1",
    "lightBg": "#F0F9FF",
    "border": "#7DD3FC",
    "gradient": "linear-gradient(135deg, #0284C7 0%, #38BDF8 100%)",
    "barGradient": "linear-gradient(270deg, #0284C7 0%, #7DD3FC 100%)"
  },
  "tahsili-chemistry": {
    "track": "tahsili",
    "primary": "#DB2777",
    "secondary": "#EC4899",
    "dark": "#9D174D",
    "lightBg": "#FDF2F8",
    "border": "#F9A8D4",
    "gradient": "linear-gradient(135deg, #9D174D 0%, #DB2777 100%)",
    "barGradient": "linear-gradient(270deg, #DB2777 0%, #F9A8D4 100%)"
  },
  "tahsili-biology": {
    "track": "tahsili",
    "primary": "#65A30D",
    "secondary": "#84CC16",
    "dark": "#3F6212",
    "lightBg": "#F7FEE7",
    "border": "#BEF264",
    "gradient": "linear-gradient(135deg, #3F6212 0%, #65A30D 100%)",
    "barGradient": "linear-gradient(270deg, #65A30D 0%, #BEF264 100%)"
  },
  "gat-quant": {
    "track": "gat",
    "primary": "#059669",
    "secondary": "#10B981",
    "dark": "#047857",
    "lightBg": "#ECFDF5",
    "border": "#6EE7B7",
    "gradient": "linear-gradient(135deg, #059669 0%, #34D399 100%)",
    "barGradient": "linear-gradient(270deg, #059669 0%, #6EE7B7 100%)"
  },
  "gat-verbal": {
    "track": "gat",
    "primary": "#16A34A",
    "secondary": "#22C55E",
    "dark": "#15803D",
    "lightBg": "#F0FDF4",
    "border": "#86EFAC",
    "gradient": "linear-gradient(135deg, #16A34A 0%, #4ADE80 100%)",
    "barGradient": "linear-gradient(270deg, #16A34A 0%, #86EFAC 100%)"
  },
  "step-grammar": {
    "track": "step",
    "primary": "#7C3AED",
    "secondary": "#8B5CF6",
    "dark": "#6D28D9",
    "lightBg": "#F5F3FF",
    "border": "#C4B5FD",
    "gradient": "linear-gradient(135deg, #7C3AED 0%, #A78BFA 100%)",
    "barGradient": "linear-gradient(270deg, #7C3AED 0%, #C4B5FD 100%)"
  },
  "step-reading": {
    "track": "step",
    "primary": "#4F46E5",
    "secondary": "#6366F1",
    "dark": "#4338CA",
    "lightBg": "#EEF2FF",
    "border": "#A5B4FC",
    "gradient": "linear-gradient(135deg, #4F46E5 0%, #818CF8 100%)",
    "barGradient": "linear-gradient(270deg, #4F46E5 0%, #A5B4FC 100%)"
  },
  "step-listening": {
    "track": "step",
    "primary": "#9333EA",
    "secondary": "#A855F7",
    "dark": "#7E22CE",
    "lightBg": "#FAF5FF",
    "border": "#D8B4FE",
    "gradient": "linear-gradient(135deg, #9333EA 0%, #C084FC 100%)",
    "barGradient": "linear-gradient(270deg, #9333EA 0%, #D8B4FE 100%)"
  },
  "step-writing": {
    "track": "step",
    "primary": "#C026D3",
    "secondary": "#D946EF",
    "dark": "#A21CAF",
    "lightBg": "#FDF4FF",
    "border": "#F0ABFC",
    "gradient": "linear-gradient(135deg, #C026D3 0%, #E879F9 100%)",
    "barGradient": "linear-gradient(270deg, #C026D3 0%, #F0ABFC 100%)"
  }
};

export function resolveThemePalette(
  themeKey?: string,
  lessonId?: string,
  track?: string
): Partial<BrightThemeTokens> | null {
  if (themeKey && PLATFORM_PALETTES[themeKey]) {
    return PLATFORM_PALETTES[themeKey];
  }
  const probe = ((lessonId || "") + " " + (track || "")).toLowerCase();
  if (probe.includes("phys") || probe.includes("فيزياء")) return PLATFORM_PALETTES["tahsili-physics"];
  if (probe.includes("chem") || probe.includes("كيمياء")) return PLATFORM_PALETTES["tahsili-chemistry"];
  if (probe.includes("bio") || probe.includes("أحياء")) return PLATFORM_PALETTES["tahsili-biology"];
  if (probe.includes("math") || probe.includes("رياضيات")) return PLATFORM_PALETTES["tahsili-math"];
  if (probe.includes("verbal") || probe.includes("لفظي")) return PLATFORM_PALETTES["gat-verbal"];
  if (probe.includes("gat") || probe.includes("quant") || probe.includes("كمي") || probe.includes("قدرات")) return PLATFORM_PALETTES["gat-quant"];
  if (probe.includes("read") || probe.includes("قراءة")) return PLATFORM_PALETTES["step-reading"];
  if (probe.includes("listen") || probe.includes("استماع")) return PLATFORM_PALETTES["step-listening"];
  if (probe.includes("writ") || probe.includes("كتاب")) return PLATFORM_PALETTES["step-writing"];
  if (probe.includes("step") || probe.includes("grammar") || probe.includes("ستيب")) return PLATFORM_PALETTES["step-grammar"];
  return null;
}