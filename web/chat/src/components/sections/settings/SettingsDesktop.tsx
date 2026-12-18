import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import { ListBox, ListRow, Section, SetRow, Toggle } from "components/sections/settings/settingsUi";

export interface DesktopValues { launchAtSignIn: boolean; tray: boolean; localFolders: boolean }

const kbd = { fontFamily: "inherit", fontSize: 11.5, px: "6px", py: "1px", borderRadius: "5px", border: "1px solid var(--color-line2)", bgcolor: "var(--color-bg)", color: "var(--color-text2)" } as const;

const SettingsDesktop = ({
  values,
  onChange,
}: {
  values: DesktopValues;
  onChange: (key: keyof DesktopValues, on: boolean) => void;
}): JSX.Element => (
  <Section title="Desktop app" sub="Settings for Utinix AI on Windows and macOS.">
    <SetRow title="Quick entry shortcut" sub="Open a chat box from anywhere">
      <Stack direction="row" spacing="10px" sx={{ alignItems: "center" }}>
        <Box component="kbd" sx={kbd}>Ctrl</Box>
        <Box component="kbd" sx={kbd}>Space</Box>
      </Stack>
    </SetRow>
    <SetRow title="Launch at sign-in"><Toggle checked={values.launchAtSignIn} label="Launch at sign-in" onChange={(on) => { onChange("launchAtSignIn", on); }} /></SetRow>
    <SetRow title="Show in system tray"><Toggle checked={values.tray} label="System tray" onChange={(on) => { onChange("tray", on); }} /></SetRow>
    <SetRow title="Allow access to local folders" sub="Read and write files in folders you choose">
      <Toggle checked={values.localFolders} label="Local folders" onChange={(on) => { onChange("localFolders", on); }} />
    </SetRow>
    <Typography component="b" sx={{ fontWeight: 700, mt: "16px" }}>Allowed folders</Typography>
    <ListBox>
      <ListRow>
        <Icon icon="material-symbols:folder-outline-rounded" width={16} />
        <Typography sx={{ flex: 1, fontSize: 13 }}>C:\Users\priya\Documents\MIS</Typography>
        <Box component="span" sx={{ fontSize: 12, fontWeight: 500, px: "9px", py: "2px", borderRadius: 99, bgcolor: "var(--color-bg2)", color: "var(--color-text2)" }}>Read only</Box>
      </ListRow>
    </ListBox>
    <Stack direction="row" spacing="10px" sx={{ alignItems: "center", mt: "14px", p: "18px", borderRadius: "14px", bgcolor: "var(--color-bg2)" }}>
      <Icon icon="material-symbols:download-rounded" width={22} />
      <Box sx={{ flex: 1 }}>
        <Typography component="b" sx={{ fontSize: 13, fontWeight: 700 }}>Utinix AI for desktop 2.4.1</Typography>
        <Typography component="span" sx={{ display: "block", fontSize: 12, color: "text.secondary" }}>Up to date · distributed by IT through Software Center</Typography>
      </Box>
    </Stack>
  </Section>
);

export default SettingsDesktop;
