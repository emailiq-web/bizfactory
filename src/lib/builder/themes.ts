export interface BuilderTheme {
  id: string;
  name: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  cardColor: string;
  textColor: string;
  fontFamily: string;
  borderRadius: string;
  buttonStyle: "rounded" | "pill" | "sharp";
  headingFont: string;
}

export const BUILDER_THEMES: BuilderTheme[] = [
  {
    id: "midnight",
    name: "Midnight Pro",
    primaryColor: "#6366f1",
    secondaryColor: "#8b5cf6",
    accentColor: "#06b6d4",
    backgroundColor: "#0a0a0a",
    cardColor: "#141414",
    textColor: "#fafafa",
    fontFamily: "Inter, sans-serif",
    borderRadius: "12px",
    buttonStyle: "rounded",
    headingFont: "Space Grotesk, sans-serif",
  },
  {
    id: "crimson",
    name: "Crimson Bold",
    primaryColor: "#ef4444",
    secondaryColor: "#f43f5e",
    accentColor: "#f97316",
    backgroundColor: "#0c0a0a",
    cardColor: "#1a1414",
    textColor: "#fef2f2",
    fontFamily: "Inter, sans-serif",
    borderRadius: "8px",
    buttonStyle: "sharp",
    headingFont: "Clash Display, sans-serif",
  },
  {
    id: "ocean",
    name: "Ocean Deep",
    primaryColor: "#0ea5e9",
    secondaryColor: "#06b6d4",
    accentColor: "#10b981",
    backgroundColor: "#0a0f14",
    cardColor: "#0f1a24",
    textColor: "#f0f9ff",
    fontFamily: "Inter, sans-serif",
    borderRadius: "16px",
    buttonStyle: "pill",
    headingFont: "Cabinet Grotesk, sans-serif",
  },
  {
    id: "amber",
    name: "Amber Glow",
    primaryColor: "#f59e0b",
    secondaryColor: "#d97706",
    accentColor: "#f97316",
    backgroundColor: "#0a0806",
    cardColor: "#1a140e",
    textColor: "#fffbeb",
    fontFamily: "Inter, sans-serif",
    borderRadius: "10px",
    buttonStyle: "rounded",
    headingFont: "Space Grotesk, sans-serif",
  },
  {
    id: "emerald",
    name: "Emerald Luxe",
    primaryColor: "#10b981",
    secondaryColor: "#059669",
    accentColor: "#34d399",
    backgroundColor: "#060c0a",
    cardColor: "#0e1a14",
    textColor: "#ecfdf5",
    fontFamily: "Inter, sans-serif",
    borderRadius: "12px",
    buttonStyle: "pill",
    headingFont: "Sentient, serif",
  },
  {
    id: "violet",
    name: "Violet Haze",
    primaryColor: "#a855f7",
    secondaryColor: "#d946ef",
    accentColor: "#818cf8",
    backgroundColor: "#0a0810",
    cardColor: "#14101e",
    textColor: "#f5f3ff",
    fontFamily: "Inter, sans-serif",
    borderRadius: "14px",
    buttonStyle: "rounded",
    headingFont: "Cabinet Grotesk, sans-serif",
  },
];

export function getThemeById(id: string): BuilderTheme {
  return BUILDER_THEMES.find((t) => t.id === id) || BUILDER_THEMES[0];
}

export function buildThemeCSS(theme: BuilderTheme): string {
  return `@layer base {
  :root {
    --background: ${theme.backgroundColor};
    --foreground: ${theme.textColor};
    --card: ${theme.cardColor};
    --card-foreground: ${theme.textColor};
    --primary: ${theme.primaryColor};
    --primary-foreground: ${theme.textColor};
    --secondary: ${theme.secondaryColor};
    --secondary-foreground: ${theme.textColor};
    --accent: ${theme.accentColor};
    --accent-foreground: ${theme.textColor};
    --border: ${theme.cardColor}cc;
    --input: ${theme.cardColor}cc;
    --ring: ${theme.primaryColor};
    --radius: ${theme.borderRadius};
    --font-sans: ${theme.fontFamily};
    --font-heading: ${theme.headingFont};
    --button-radius: ${theme.buttonStyle === "pill" ? "9999px" : theme.buttonStyle === "sharp" ? "0px" : "12px"};
  }
}`;
}

export function buildThemePrompt(theme: BuilderTheme): string {
  return `
DESIGN THEME (apply these colors and styles):
- Primary color: ${theme.primaryColor} (use for buttons, links, key accents)
- Secondary color: ${theme.secondaryColor} (use for gradients, secondary elements)
- Accent color: ${theme.accentColor} (use for highlights, badges)
- Background: ${theme.backgroundColor}
- Card/section bg: ${theme.cardColor}
- Text color: ${theme.textColor}
- Font: ${theme.fontFamily}
- Heading font: ${theme.headingFont}
- Border radius: ${theme.borderRadius}
- Button style: ${theme.buttonStyle} (${theme.buttonStyle === "pill" ? "fully rounded" : theme.buttonStyle === "sharp" ? "square" : "slightly rounded"})

Apply these colors consistently throughout the app using Tailwind classes or inline styles. Use the heading font for h1-h3 and the body font for everything else.`;
}
