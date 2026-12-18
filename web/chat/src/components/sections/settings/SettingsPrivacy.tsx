import { Link as RouterLink } from "react-router";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import { Icon } from "@iconify/react";
import { Section, SetRow, Toggle, inputSx } from "components/sections/settings/settingsUi";


const outlined = { borderColor: "var(--color-line)", fontWeight: 500 } as const;

const SettingsPrivacy = ({
  archiveDays,
  neverArchiveStarred,
  helpImprove,
  onChange,
  onExport,
  onDeleteAllChats,
}: {
  archiveDays: number;
  neverArchiveStarred: boolean;
  helpImprove: boolean;
  onChange: (patch: { archiveDays?: number; neverArchiveStarred?: boolean; helpImprove?: boolean }) => void;
  onExport: () => Promise<void> | void;
  onDeleteAllChats: () => Promise<void> | void;
}): JSX.Element => (
  <Section title="Privacy & data" sub="How your data is handled. Some settings are managed by your organisation.">
    <Stack direction="row" spacing="10px" sx={{ m: "6px 0 8px", p: "12px 14px", borderRadius: "12px", bgcolor: "var(--color-secondary-l)", color: "var(--color-secondary-t)", fontSize: 14 }}>
      <Icon icon="material-symbols:shield-outline-rounded" width={18} />
      <div>Utinix AI runs on your organisation&apos;s own servers. Prompts and files are not used to train models and never leave the network.</div>
    </Stack>
    <SetRow title="Archive inactive chats after" sub="Chats with no new messages move to Archived. Your organisation's limit is 90 days.">
      <Select size="small" value={String(archiveDays)} sx={{ ...inputSx, height: 32, fontSize: 13 }} slotProps={{ input: { "aria-label": "Archive inactive chats after" } }} onChange={(e) => { onChange({ archiveDays: Number(e.target.value) }); }}>
        {[30, 60, 90].map((d) => <MenuItem key={d} value={String(d)}>{d} days</MenuItem>)}
      </Select>
    </SetRow>
    <SetRow title="Never archive starred chats" sub="Starred chats stay in your active list">
      <Toggle checked={neverArchiveStarred} label="Never archive starred chats" onChange={(on) => { onChange({ neverArchiveStarred: on }); }} />
    </SetRow>
    <SetRow title="Keep archived chats" sub="Set by your organisation's records policy">
      <Stack direction="row" spacing="10px" sx={{ alignItems: "center" }}>
        <Box component="span" sx={{ fontSize: 12, fontWeight: 500, px: "9px", py: "2px", borderRadius: 99, bgcolor: "var(--color-bg2)", color: "var(--color-text2)" }}>7 years</Box>
        <Button component={RouterLink} to="/chats/archived" size="small" color="inherit">View archived</Button>
      </Stack>
    </SetRow>
    <SetRow title="Help improve Utinix AI" sub="Share anonymised feedback ratings with the AI team">
      <Toggle checked={helpImprove} label="Help improve" onChange={(on) => { onChange({ helpImprove: on }); }} />
    </SetRow>
    <SetRow title="Export your data" sub="Chats, artifacts and memory as a ZIP">
      <Button size="small" variant="outlined" color="inherit" sx={outlined} onClick={() => void onExport()}>Request export</Button>
    </SetRow>
    <SetRow title="Delete all chats" sub="Removes every chat in this workspace. Can't be undone.">
      <Button size="small" variant="outlined" color="error" onClick={() => void onDeleteAllChats()}>Delete all chats</Button>
    </SetRow>
  </Section>
);

export default SettingsPrivacy;
