import { useState } from "react";
import { Check, X, Palette, Sliders } from "lucide-react";
import { cn } from "../../lib/utils";
import { BUILDER_THEMES } from "../../lib/builder/themes";

interface ColorOverrides {
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  backgroundColor?: string;
  cardColor?: string;
  textColor?: string;
}

export function ThemeSelector({ selected, onSelect, onCustomize, onClose }: {
  selected: string;
  onSelect: (themeId: string) => void;
  onCustomize?: (overrides: ColorOverrides) => void;
  onClose: () => void;
}) {
  const [customizing, setCustomizing] = useState(false);
  const [overrides, setOverrides] = useState<ColorOverrides>({});

  const currentTheme = BUILDER_THEMES.find((t) => t.id === selected) || BUILDER_THEMES[0];
  const colors: Array<{ key: keyof ColorOverrides; label: string }> = [
    { key: "primaryColor", label: "Primary" },
    { key: "secondaryColor", label: "Secondary" },
    { key: "accentColor", label: "Accent" },
    { key: "backgroundColor", label: "Background" },
    { key: "cardColor", label: "Card" },
    { key: "textColor", label: "Text" },
  ];

  const handleColorChange = (key: keyof ColorOverrides, value: string) => {
    const next = { ...overrides, [key]: value };
    setOverrides(next);
    onCustomize?.(next);
  };

  return (
    <div className="h-full flex flex-col bg-foreground/[0.02]">
      <div className="flex items-center justify-between px-3 py-2 border-b border-foreground/10">
        <div className="flex items-center gap-2">
          <Palette className="w-4 h-4 text-sky-400" />
          <span className="text-xs font-medium text-foreground/60">Design Themes</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-foreground/5 text-foreground/50 hover:text-foreground transition">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-2 border-b border-foreground/10">
        <p className="text-[10px] text-foreground/60 px-1">
          Choose a theme for your generated store. The AI will apply these colors and styles automatically.
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {BUILDER_THEMES.map((theme) => (
          <button
            key={theme.id}
            onClick={() => { onSelect(theme.id); setOverrides({}); setCustomizing(false); }}
            className={cn(
              "w-full rounded-xl p-3 text-left transition border",
              selected === theme.id && !customizing
                ? "border-sky-500/50 bg-sky-500/5"
                : "border-transparent hover:bg-foreground/5",
            )}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className="flex -space-x-1">
                  <div className="w-4 h-4 rounded-full border border-foreground/10" style={{ backgroundColor: theme.primaryColor }} />
                  <div className="w-4 h-4 rounded-full border border-foreground/10" style={{ backgroundColor: theme.secondaryColor }} />
                  <div className="w-4 h-4 rounded-full border border-foreground/10" style={{ backgroundColor: theme.accentColor }} />
                </div>
                <span className="text-xs font-medium text-foreground/80">{theme.name}</span>
              </div>
              {selected === theme.id && !customizing && (
                <div className="w-4 h-4 rounded-full bg-sky-500 flex items-center justify-center">
                  <Check className="w-3 h-3 text-foreground" />
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-[10px] text-foreground/60">
              <span className="px-1.5 py-0.5 rounded" style={{ backgroundColor: theme.cardColor, color: theme.textColor }}>
                {theme.fontFamily.split(",")[0]}
              </span>
              <span>{theme.borderRadius}</span>
              <span className="capitalize">{theme.buttonStyle}</span>
            </div>

            <div className="mt-2 flex gap-1">
              {[theme.primaryColor, theme.secondaryColor, theme.accentColor, theme.backgroundColor].map((color) => (
                <div
                  key={color}
                  className="w-5 h-5 rounded border border-foreground/5"
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </button>
        ))}

        <button
          onClick={() => setCustomizing(!customizing)}
          className={cn(
            "w-full rounded-xl p-3 text-left transition border",
            customizing ? "border-sky-500/50 bg-sky-500/5" : "border-transparent hover:bg-foreground/5",
          )}
        >
          <div className="flex items-center gap-2 mb-2">
            <Sliders className="w-4 h-4 text-foreground/60" />
            <span className="text-xs font-medium text-foreground/80">Custom Colors</span>
          </div>
          <p className="text-[10px] text-foreground/60">Override individual colors for the selected theme</p>
        </button>

        {customizing && (
          <div className="p-3 rounded-xl bg-foreground/5 border border-foreground/10 space-y-3">
            {colors.map(({ key, label }) => (
              <div key={key}>
                <label className="text-[10px] text-foreground/60 font-medium uppercase tracking-wider block mb-1">
                  {label}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={overrides[key] || currentTheme[key] || "#000000"}
                    onChange={(e) => handleColorChange(key, e.target.value)}
                    className="w-8 h-8 rounded cursor-pointer border border-foreground/10 bg-transparent"
                  />
                  <input
                    value={overrides[key] || currentTheme[key] || ""}
                    onChange={(e) => handleColorChange(key, e.target.value)}
                    placeholder={currentTheme[key] || ""}
                    className="flex-1 bg-foreground/5 border border-foreground/10 rounded px-2 py-1 text-xs text-foreground/80 font-mono focus:outline-none focus:border-sky-500/50"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
