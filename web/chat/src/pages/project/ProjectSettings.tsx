import { useState } from "react";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import Typography from "@mui/material/Typography";
import { btnNeutralSx, cardTitleSx, fieldLabelSx, inputSx } from "components/sections/projects/refStyles";
import ConfirmDialog from "components/sections/projects/ConfirmDialog";

export interface ProjectSettingsValues {
  name: string;
  desc: string;
  defaultModelId: string;
  allowMemberPublish: boolean;
}

export interface ProjectSettingsProps {
  initial: ProjectSettingsValues;
  models: { id: string; name: string }[];
  onSave: (values: ProjectSettingsValues) => Promise<void> | void;
  onArchive: () => Promise<void> | void;
  onDelete: () => Promise<void> | void;
}

const ProjectSettings = ({
  initial,
  models,
  onSave,
  onArchive,
  onDelete,
}: ProjectSettingsProps): JSX.Element => {
  const [values, setValues] = useState(initial);
  const [confirm, setConfirm] = useState<"archive" | "delete" | null>(null);
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(values) !== JSON.stringify(initial);

  const field = (id: string, label: string, control: JSX.Element): JSX.Element => (
    <Stack spacing={0.75}>
      <Box component="label" htmlFor={id} sx={fieldLabelSx}>{label}</Box>
      {control}
    </Stack>
  );

  return (
    <Stack spacing={2.5} sx={{ maxWidth: 640 }}>
      {field("ps-name", "Project name", (
        <Box
          component="input"
          id="ps-name"
          value={values.name}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => { setValues((v) => ({ ...v, name: e.target.value })); }}
          sx={{ ...inputSx, resize: "none" }}
        />
      ))}
      {field("ps-desc", "Description", (
        <Box
          component="textarea"
          id="ps-desc"
          rows={3}
          value={values.desc}
          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => { setValues((v) => ({ ...v, desc: e.target.value })); }}
          sx={inputSx}
        />
      ))}
      {field("ps-model", "Default model", (
        <Box
          component="select"
          id="ps-model"
          value={values.defaultModelId}
          onChange={(e: React.ChangeEvent<HTMLSelectElement>) => { setValues((v) => ({ ...v, defaultModelId: e.target.value })); }}
          sx={{
            ...inputSx, height: 40, py: 0, appearance: "none", pr: "30px", cursor: "pointer",
            backgroundImage: "linear-gradient(45deg,transparent 50%,var(--color-text2) 50%),linear-gradient(135deg,var(--color-text2) 50%,transparent 50%)",
            backgroundPosition: "calc(100% - 17px) 17px,calc(100% - 12px) 17px", backgroundSize: "5px 5px", backgroundRepeat: "no-repeat",
          }}
        >
          {models.map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </Box>
      ))}
      <Stack direction="row" sx={{ alignItems: "center", gap: 1.25 }}>
        <Box component="span" sx={{ flex: 1 }}>
          <Box component="b" sx={{ display: "block", fontSize: 13 }} id="ps-publish-label">Allow members to publish artifacts</Box>
          <Box component="span" sx={{ display: "block", fontSize: 12, color: "var(--color-text2)" }}>
            Published artifacts can be opened by the whole workspace.
          </Box>
        </Box>
        <Switch
          checked={values.allowMemberPublish}
          onChange={(_, v) => { setValues((st) => ({ ...st, allowMemberPublish: v })); }}
          slotProps={{ input: { "aria-labelledby": "ps-publish-label" } }}
        />
      </Stack>
      <Stack direction="row" sx={{ justifyContent: "flex-end", gap: 1.25 }}>
        <Button variant="outlined" sx={btnNeutralSx} disabled={!dirty} onClick={() => { setValues(initial); }}>
          Discard
        </Button>
        <Button
          variant="contained"
          disabled={!dirty || saving || values.name.trim() === ""}
          onClick={() => {
            setSaving(true);
            void Promise.resolve(onSave(values)).finally(() => { setSaving(false); });
          }}
        >
          Save changes
        </Button>
      </Stack>
      <Box sx={{ height: "1px", bgcolor: "var(--color-line)" }} />
      <Stack spacing={1.25} sx={{ bgcolor: "var(--color-surface)", border: "1px solid var(--color-err-l)", borderRadius: "14px", p: 2.25 }}>
        <Typography component="h3" sx={{ ...cardTitleSx, color: "var(--color-err-t)" }}>Danger zone</Typography>
        <Stack direction="row" sx={{ flexWrap: "wrap", alignItems: "center", gap: 1.25 }}>
          <Box component="span" sx={{ flex: "1 1 240px", fontSize: 13, color: "var(--color-text2)" }}>
            Archive hides the project but keeps its chats. Delete removes the project and its knowledge files.
          </Box>
          <Button variant="outlined" sx={btnNeutralSx} startIcon={<Icon icon="material-symbols:archive-outline-rounded" width={16} />} onClick={() => { setConfirm("archive"); }}>Archive</Button>
          <Button
            variant="outlined"
            startIcon={<Icon icon="material-symbols:delete-outline-rounded" width={16} />}
            onClick={() => { setConfirm("delete"); }}
            sx={{ color: "var(--color-err-t)", borderColor: "var(--color-err-l)", "&:hover": { bgcolor: "var(--color-err-l)", borderColor: "var(--color-err-l)" } }}
          >
            Delete
          </Button>
        </Stack>
      </Stack>

      <ConfirmDialog
        open={confirm === "archive"}
        title="Archive project?"
        body="Members keep read access to its chats. You can restore it from Archived."
        confirmLabel="Archive"
        danger={false}
        onClose={() => { setConfirm(null); }}
        onConfirm={onArchive}
      />
      <ConfirmDialog
        open={confirm === "delete"}
        title="Delete project?"
        body="This removes the project, its instructions and knowledge files for everyone. Chats move to No project."
        confirmLabel="Delete project"
        onClose={() => { setConfirm(null); }}
        onConfirm={onDelete}
      />
    </Stack>
  );
};

export default ProjectSettings;
