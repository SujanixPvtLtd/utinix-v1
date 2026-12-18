import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import { Section, Seg, SetRow, Toggle } from "components/sections/settings/settingsUi";

export interface AppearanceValues {
  theme: "light" | "dark" | "system";
  fontFamily: string;
  fontSize: number;
  enterToSend: boolean;
  showThinking: boolean;
}

const THEMES: { key: AppearanceValues["theme"]; label: string; bg: string; side: string; ink: string }[] = [
  { key: "light", label: "Light", bg: "#FDFBFB", side: "#F3F1F1", ink: "#272424" },
  { key: "dark", label: "Dark", bg: "#171515", side: "#211E1E", ink: "#F3F1F1" },
  { key: "system", label: "Match system", bg: "linear-gradient(90deg,#FDFBFB 50%,#171515 50%)", side: "#888", ink: "#888" },
];
const FONTS: [string, string][] = [["Default", "Noto Sans"], ["System", "System"], ["Dyslexia-friendly", "Dyslexia-friendly"]];
const SIZES: [string, number][] = [["Small", 13], ["Medium", 15], ["Large", 17]];

// Every control applies straight away, like the reference.
const SettingsAppearance = ({
  initial,
  onSave,
}: {
  initial: AppearanceValues;
  onSave: (v: AppearanceValues) => Promise<void> | void;
}): JSX.Element => {
  const set = (patch: Partial<AppearanceValues>): void => { void onSave({ ...initial, ...patch }); };
  const font = FONTS.find(([, v]) => v === initial.fontFamily)?.[0] ?? "Default";
  const size = [...SIZES].sort((a, b) => Math.abs(a[1] - initial.fontSize) - Math.abs(b[1] - initial.fontSize))[0]?.[0] ?? "Medium";
  return (
    <Section title="Appearance">
      <Typography component="div" sx={{ fontSize: 13, fontWeight: 600, mt: "6px" }}>Theme</Typography>
      <Box sx={{ display: "grid", gap: "16px", m: "8px 0 10px", gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" } }}>
        {THEMES.map((t) => {
          const on = initial.theme === t.key;
          return (
            <Box
              key={t.key}
              component="button"
              type="button"
              aria-pressed={on}
              onClick={() => { set({ theme: t.key }); }}
              sx={{
                textAlign: "left", display: "flex", flexDirection: "column", gap: "10px", p: "18px", borderRadius: "14px", cursor: "pointer", font: "inherit", color: "inherit",
                bgcolor: "var(--color-surface)", border: on ? "2px solid var(--color-primary)" : "1px solid var(--color-line)", ...(on && { p: "17px" }),
              }}
            >
              <Box sx={{ height: 70, borderRadius: "8px", background: t.bg, border: "1px solid var(--color-line2)", display: "flex", gap: "6px", p: "8px" }}>
                <Box sx={{ width: "18%", bgcolor: t.side, borderRadius: "4px" }} />
                <Box sx={{ flex: 1, display: "flex", flexDirection: "column", gap: "5px", pt: "4px" }}>
                  <Box sx={{ height: 5, width: "60%", bgcolor: "#9E3B3B", borderRadius: "2px" }} />
                  <Box sx={{ height: 4, width: "85%", bgcolor: t.ink, opacity: 0.4, borderRadius: "2px" }} />
                </Box>
              </Box>
              <Box sx={{ display: "flex", alignItems: "center" }}>
                <Typography component="b" sx={{ flex: 1, fontSize: 13, fontWeight: 700 }}>{t.label}</Typography>
                {on && <Icon icon="material-symbols:check-rounded" width={16} />}
              </Box>
            </Box>
          );
        })}
      </Box>
      <SetRow title="Chat font" sub="Used for messages and artifacts">
        <Seg label="Chat font" options={FONTS.map(([l]) => l)} value={font} onChange={(l) => { set({ fontFamily: FONTS.find(([k]) => k === l)?.[1] ?? "Noto Sans" }); }} />
      </SetRow>
      <SetRow title="Text size">
        <Seg label="Text size" options={SIZES.map(([l]) => l)} value={size} onChange={(l) => { set({ fontSize: SIZES.find(([k]) => k === l)?.[1] ?? 15 }); }} />
      </SetRow>
      <SetRow title="Send with Enter" sub="Use Shift + Enter for a new line">
        <Toggle checked={initial.enterToSend} label="Send with Enter" onChange={(on) => { set({ enterToSend: on }); }} />
      </SetRow>
      <SetRow title="Show thinking by default" sub="Expand the reasoning and tool steps on new answers">
        <Toggle checked={initial.showThinking} label="Show thinking" onChange={(on) => { set({ showThinking: on }); }} />
      </SetRow>
    </Section>
  );
};

export default SettingsAppearance;
