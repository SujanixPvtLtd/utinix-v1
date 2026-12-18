import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import Dialog from "components/common/Dialog";
import StatusChip from "components/common/StatusChip";
import { Section, fieldLabelSx, inputSx } from "components/sections/settings/settingsUi";

export interface StyleItem { id: string; name: string; desc?: string; builtin?: boolean; defaultStyle?: boolean }

const SettingsStyles = ({
  styles,
  onAdd,
  onDelete,
  onSetDefault,
}: {
  styles: StyleItem[];
  onAdd: (name: string, sample: string) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
  onSetDefault: (id: string) => Promise<void> | void;
}): JSX.Element => {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [sample, setSample] = useState("");
  const close = (): void => { setOpen(false); setName(""); setSample(""); };
  const create = async (): Promise<void> => {
    if (name.trim() === "") return;
    await onAdd(name.trim(), sample.trim());
    close();
  };
  return (
    <Section title="Styles" sub="Pick how Utinix AI writes. Choose one in the tools menu of any chat.">
      <Box sx={{ display: "grid", gap: "16px", mt: "6px", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" } }}>
        {styles.map((s) => (
          <Stack key={s.id} spacing="8px" sx={{ p: s.defaultStyle === true ? "17px" : "18px", borderRadius: "14px", bgcolor: "var(--color-surface)", border: s.defaultStyle === true ? "2px solid var(--color-primary)" : "1px solid var(--color-line)" }}>
            <Stack direction="row" sx={{ alignItems: "center" }}>
              <Typography component="b" sx={{ flex: 1, fontWeight: 700 }}>{s.name}</Typography>
              <StatusChip tone={s.builtin === true ? "neutral" : "review"} label={s.builtin === true ? "Built-in" : "Custom"} />
            </Stack>
            <Typography sx={{ flex: 1, fontSize: 13, color: "text.secondary" }}>{s.desc ?? ""}</Typography>
            <Stack direction="row" spacing="10px">
              <Button
                size="small"
                variant={s.defaultStyle === true ? "contained" : "outlined"}
                color={s.defaultStyle === true ? "primary" : "inherit"}
                sx={s.defaultStyle === true ? undefined : { borderColor: "var(--color-line)", fontWeight: 500 }}
                {...(s.defaultStyle === true && { startIcon: <Icon icon="material-symbols:check-rounded" width={16} /> })}
                onClick={() => void onSetDefault(s.id)}
              >
                {s.defaultStyle === true ? "Default" : "Set as default"}
              </Button>
              {s.builtin !== true && (
                <Button size="small" color="inherit" startIcon={<Icon icon="material-symbols:delete-outline-rounded" width={16} />} onClick={() => void onDelete(s.id)}>
                  Delete
                </Button>
              )}
            </Stack>
          </Stack>
        ))}
        <Box
          component="button"
          type="button"
          onClick={() => { setOpen(true); }}
          sx={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "10px", minHeight: 130, p: "18px", borderRadius: "14px", border: "1.5px dashed var(--color-line2)", bgcolor: "transparent", color: "var(--color-text2)", cursor: "pointer", font: "inherit" }}
        >
          <Icon icon="material-symbols:add-rounded" width={24} />
          <Typography component="b" sx={{ fontWeight: 700 }}>Create a style</Typography>
          <Typography component="span" sx={{ fontSize: 12 }}>From a sample of your writing</Typography>
        </Box>
      </Box>
      <Dialog
        open={open}
        onClose={close}
        title="Create a style"
        actions={
          <>
            <Button color="inherit" onClick={close}>Cancel</Button>
            <Button variant="contained" onClick={() => void create()}>Create style</Button>
          </>
        }
      >
        <Stack spacing="12px">
          <Box>
            <Typography component="label" htmlFor="st-name" sx={fieldLabelSx}>Name</Typography>
            <TextField id="st-name" fullWidth placeholder="e.g. Board note" value={name} onChange={(e) => { setName(e.target.value); }} sx={inputSx} />
          </Box>
          <Box>
            <Typography component="label" htmlFor="st-sample" sx={fieldLabelSx}>Paste a sample of the writing you want</Typography>
            <TextField id="st-sample" fullWidth multiline minRows={5} placeholder="Utinix AI studies tone, structure and vocabulary" value={sample} onChange={(e) => { setSample(e.target.value); }} sx={inputSx} />
          </Box>
        </Stack>
      </Dialog>
    </Section>
  );
};

export default SettingsStyles;
