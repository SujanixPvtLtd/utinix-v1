import { useState } from "react";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Section, fieldLabelSx, inputSx } from "components/sections/settings/settingsUi";
import type { UserRef } from "services/api/types";

export interface ProfileValues {
  nickname: string;
  dept: string;
  lang: string;
  context: string;
}

const DEPARTMENTS = ["Billing Operations", "Revenue", "Commercial", "Field Operations", "IT"];
const LANGUAGES: [string, string][] = [
  ["en-IN", "English (India)"],
  ["bn-IN", "বাংলা (Bengali)"],
  ["hi-IN", "हिन्दी (Hindi)"],
];

const initialsOf = (name: string): string =>
  name.split(/\s+/).filter(Boolean).map((p) => p[0] ?? "").join("").slice(0, 2).toUpperCase();

const SettingsProfile = ({
  initial,
  user,
  onSave,
}: {
  initial: ProfileValues;
  user: UserRef | null;
  onSave: (v: ProfileValues) => Promise<void> | void;
}): JSX.Element => {
  const [v, setV] = useState(initial);
  const depts = DEPARTMENTS.includes(v.dept) || v.dept === "" ? DEPARTMENTS : [v.dept, ...DEPARTMENTS];
  const name = user?.name ?? "";
  return (
    <Section title="Profile" sub="How you appear to colleagues and to Utinix AI.">
      <Stack direction="row" spacing="16px" sx={{ alignItems: "center", pt: "8px", pb: "14px" }}>
        <Avatar sx={{ width: 64, height: 64, fontSize: 22, fontWeight: 700, bgcolor: user?.colorBg ?? "var(--color-primary-l)", color: user?.colorFg ?? "var(--color-primary-t)" }}>
          {initialsOf(name)}
        </Avatar>
        <Stack spacing="6px">
          <Typography component="b" sx={{ fontWeight: 700 }}>{name}</Typography>
          <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{user?.email ?? ""} · managed by Azure AD</Typography>
        </Stack>
      </Stack>
      <Box sx={{ display: "grid", gap: "16px", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" } }}>
        <Box>
          <Typography component="label" htmlFor="pf-name" sx={fieldLabelSx}>Full name</Typography>
          <TextField id="pf-name" fullWidth value={name} disabled sx={inputSx} />
          <Typography sx={{ fontSize: 12.5, color: "var(--color-text3)", mt: "6px" }}>Synced from your directory profile</Typography>
        </Box>
        <Box>
          <Typography component="label" htmlFor="pf-nick" sx={fieldLabelSx}>What should Utinix AI call you?</Typography>
          <TextField id="pf-nick" fullWidth value={v.nickname} onChange={(e) => { setV((s) => ({ ...s, nickname: e.target.value })); }} sx={inputSx} />
        </Box>
        <Box>
          <Typography component="label" id="pf-dept-l" sx={fieldLabelSx}>Department</Typography>
          <Select fullWidth value={v.dept} sx={inputSx} slotProps={{ input: { "aria-labelledby": "pf-dept-l" } }} onChange={(e) => { setV((s) => ({ ...s, dept: e.target.value })); }}>
            {depts.map((d) => <MenuItem key={d} value={d}>{d}</MenuItem>)}
          </Select>
        </Box>
        <Box>
          <Typography component="label" id="pf-lang-l" sx={fieldLabelSx}>Language for answers</Typography>
          <Select fullWidth value={v.lang} sx={inputSx} slotProps={{ input: { "aria-labelledby": "pf-lang-l" } }} onChange={(e) => { setV((s) => ({ ...s, lang: e.target.value })); }}>
            {LANGUAGES.map(([code, label]) => <MenuItem key={code} value={code}>{label}</MenuItem>)}
          </Select>
        </Box>
      </Box>
      <Box sx={{ mt: "12px" }}>
        <Typography component="label" htmlFor="pf-ctx" sx={fieldLabelSx}>What should Utinix AI know about your work?</Typography>
        <TextField id="pf-ctx" fullWidth multiline minRows={4} value={v.context} onChange={(e) => { setV((s) => ({ ...s, context: e.target.value })); }} sx={inputSx} />
        <Typography sx={{ fontSize: 12.5, color: "var(--color-text3)", mt: "6px" }}>Used in every chat. Don&apos;t include passwords or personal data about consumers.</Typography>
      </Box>
      <Stack direction="row" sx={{ justifyContent: "flex-end", mt: "8px" }}>
        <Button variant="contained" onClick={() => void onSave(v)}>Save profile</Button>
      </Stack>
    </Section>
  );
};

export default SettingsProfile;
