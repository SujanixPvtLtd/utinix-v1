// Interactive controls. Settings controls PATCH their field on change; action buttons POST.
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import Link from "@mui/material/Link";
import MenuItem from "@mui/material/MenuItem";
import Slider from "@mui/material/Slider";
import Switch from "@mui/material/Switch";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Link as RouterLink, useLocation } from "react-router";
import { apiFetch, buildPath, PreconditionFailedError } from "../api/client";
import type { EndpointMeta } from "../api/endpoint";
import type { ActionResult } from "../api/types/common";
import { hasCapability, type Capability } from "../capabilities";
import { StatusChip } from "./data";
import { useNotify } from "./notify";

type Variant = "primary" | "default" | "danger";
type Params = Record<string, string>;

function useSend<R, B = Record<string, unknown>>(ep: EndpointMeta, params?: Params) {
  const client = useQueryClient();
  const notify = useNotify();
  const section = ep.id.split(".")[0] ?? "";
  return useMutation({
    mutationFn: (body: B) => apiFetch<R>(ep.method, buildPath(ep.path, params ?? {}), { body, useEtag: true }),
    onSuccess: () => client.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith(`${section}.`) }),
    onError: (e) => {
      if (e instanceof PreconditionFailedError) {
        notify("This item was changed by someone else. Reload the page and try again.", "error");
      } else {
        notify(e.message, "error");
      }
    },
  });
}

const muiVariant = (v: Variant) => (v === "primary" ? "contained" : "outlined");
const muiColor = (v: Variant) => (v === "danger" ? "error" : "primary");

/** Button that POSTs an action endpoint and shows the API's confirmation. */
export function ActionButton({ ep, params, label, variant = "default", body, disabled }: { ep: EndpointMeta; params?: Params; label: string; variant?: Variant; body?: Record<string, unknown>; disabled?: boolean }) {
  const notify = useNotify();
  const send = useSend<ActionResult>(ep, params);
  return (
    <Button
      variant={muiVariant(variant)}
      color={muiColor(variant)}
      loading={send.isPending}
      disabled={disabled || send.isPending}
      onClick={() => { if (!disabled) send.mutate(body ?? {}, { onSuccess: (r) => { notify(r.message); } }); }}
    >
      {label}
    </Button>
  );
}

export function NavButton({ to, label, variant = "default" }: { to: string; label: string; variant?: Variant }) {
  return <Button component={RouterLink} to={to} variant={muiVariant(variant)} color={muiColor(variant)}>{label}</Button>;
}

export function NavLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link component={RouterLink} to={to} underline="hover">{children}</Link>;
}

interface SettingProps<V> {
  /** PATCH endpoint that accepts `{ [field]: value }`. */
  ep: EndpointMeta;
  params?: Params;
  field: string;
  value: V | undefined;
  label: string;
  disabled?: boolean;
}

export function SettingSwitch({ ep, params, field, value, label }: SettingProps<boolean>) {
  const send = useSend(ep, params);
  return <Switch size="small" checked={value ?? false} disabled={send.isPending} onChange={(_, on) => { send.mutate({ [field]: on }); }} slotProps={{ input: { "aria-label": label } }} />;
}

export function SettingCheck({ ep, params, field, value, label }: SettingProps<boolean>) {
  const send = useSend(ep, params);
  return <Checkbox size="small" checked={value ?? false} disabled={send.isPending} onChange={(_, on) => { send.mutate({ [field]: on }); }} slotProps={{ input: { "aria-label": label } }} />;
}

export function SettingSelect({ ep, params, field, value, label, options, disabled }: SettingProps<string> & { options: string[]; disabled?: boolean }) {
  const send = useSend(ep, params);
  const isPending = send.isPending;
  const all = value && !options.includes(value) ? [value, ...options] : options;
  return (
    <TextField
      select
      size="small"
      value={value ?? ""}
      disabled={disabled || isPending}
      onChange={(e) => { if (!disabled && !isPending) send.mutate({ [field]: e.target.value }); }}
      slotProps={{ htmlInput: { "aria-label": label } }}
      sx={{ minWidth: 150 }}
    >
      {all.map((o) => <MenuItem key={o} value={o} disabled={disabled || isPending}>{o}</MenuItem>)}
    </TextField>
  );
}

/** Text setting: edited locally, saved on blur. */
export function SettingInput({ ep, params, field, value, label, placeholder, multiline = false, disabled }: SettingProps<string> & { placeholder?: string; multiline?: boolean; disabled?: boolean }) {
  const send = useSend(ep, params);
  const [draft, setDraft] = useState<string | null>(null);
  const isPending = send.isPending;
  return (
    <TextField
      size="small"
      fullWidth
      multiline={multiline}
      minRows={multiline ? 3 : undefined}
      value={draft ?? value ?? ""}
      placeholder={placeholder}
      disabled={disabled || isPending}
      onChange={(e) => { if (!disabled) setDraft(e.target.value); }}
      onBlur={() => {
        if (draft !== null && draft !== value && !disabled) {
          // Only drop the draft once the save succeeds; a failed save keeps the typed text.
          send.mutate({ [field]: draft }, {
            onSuccess: () => { setDraft(null); },
            onError: () => { /* keep draft so nothing is lost */ },
          });
        }
      }}
      slotProps={{ htmlInput: { "aria-label": label } }}
    />
  );
}

export function SettingSlider({ ep, params, field, value, label, min = 0, max = 100 }: SettingProps<number> & { min?: number; max?: number }) {
  const send = useSend(ep, params);
  return <Slider size="small" value={value ?? min} min={min} max={max} valueLabelDisplay="auto" onChangeCommitted={(_, v) => { send.mutate({ [field]: v }); }} aria-label={label} sx={{ maxWidth: 360 }} />;
}

/** A labelled setting: title, optional note, and its control. */
export function SettingRow({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <Box sx={{ display: "flex", gap: 2, alignItems: "center", flexWrap: "wrap", py: 1.25, borderBottom: 1, borderColor: "divider" }}>
      <Box sx={{ flex: "1 1 260px" }}>
        <Typography variant="body2" sx={{ fontWeight: 700 }}>{label}</Typography>
        {note ? <Typography variant="caption" color="text.secondary">{note}</Typography> : null}
      </Box>
      {children}
    </Box>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <Box>
      <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>{label}</Typography>
      {children}
      {hint ? <Typography variant="caption" color="text.secondary">{hint}</Typography> : null}
    </Box>
  );
}

/** A view filter that only changes what this page shows (no request).
 *  `onChange` lets a parent page react to the selection and filter displayed data. */
export function FilterSelect({ label, options, value, onChange }: { label: string; options: string[]; value?: string; onChange?: (value: string) => void }) {
  const [internal, setInternal] = useState(value ?? options[0] ?? "");
  const current = value ?? internal;
  return (
    <TextField
      select
      size="small"
      value={current}
      onChange={(e) => { const next = e.target.value; setInternal(next); onChange?.(next); }}
      slotProps={{ htmlInput: { "aria-label": label } }}
      sx={{ minWidth: 150 }}
    >
      {options.map((o) => <MenuItem key={o} value={o}>{o}</MenuItem>)}
    </TextField>
  );
}

export function SegmentFilter({ options, label = "Filter", value, onChange }: { options: string[]; label?: string; value?: string; onChange?: (value: string) => void }) {
  const [internal, setInternal] = useState(value ?? options[0] ?? "");
  const current = value ?? internal;
  return (
    <ToggleButtonGroup
      size="small"
      exclusive
      value={current}
      aria-label={label}
      onChange={(_, v: string | null) => { if (v) { setInternal(v); onChange?.(v); } }}
    >
      {options.map((o) => <ToggleButton key={o} value={o} sx={{ textTransform: "none", px: 1.5 }}>{o}</ToggleButton>)}
    </ToggleButtonGroup>
  );
}

export function PageTabs({ tabs }: { tabs: { label: string; to: string; badge?: string }[] }) {
  const { pathname } = useLocation();
  const active = tabs.findIndex((t) => t.to === pathname);
  return (
    <Tabs value={active === -1 ? 0 : active} variant="scrollable" sx={{ borderBottom: 1, borderColor: "divider" }} aria-label="Views">
      {tabs.map((t) => (
        <Tab key={t.to} component={RouterLink} to={t.to} sx={{ textTransform: "none" }} label={<Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>{t.label}{t.badge ? <StatusChip label={t.badge} tone="pri" /> : null}</Box>} />
      ))}
    </Tabs>
  );
}

/** Search box that filters this view only (no request).
 *  `onSearch` lets a parent page react to the search text and filter displayed data. */
export function SearchBox({ placeholder, value, onSearch }: { placeholder: string; value?: string; onSearch?: (text: string) => void }) {
  const [internal, setInternal] = useState(value ?? "");
  const current = value ?? internal;
  return (
    <TextField
      size="small"
      value={current}
      placeholder={placeholder}
      onChange={(e) => { const next = e.target.value; setInternal(next); onSearch?.(next); }}
      slotProps={{ htmlInput: { "aria-label": placeholder } }}
      sx={{ flex: "1 1 260px" }}
    />
  );
}

/** Renders children only when the named capability is enabled; otherwise renders nothing.
 *  Defense in depth: unfinished action endpoints stay hidden and unreachable. */
export function CapabilityGate({
  capability,
  children,
}: {
  capability: Capability;
  children: ReactNode;
}) {
  if (!hasCapability(capability)) return null;
  return <>{children}</>;
}

/** A button that asks for confirmation before firing a dangerous action. */
export function ConfirmButton({
  ep,
  params,
  label,
  variant = "default",
  confirm = "Are you sure?",
  body,
}: {
  ep: EndpointMeta;
  params?: Record<string, string>;
  label: string;
  variant?: "primary" | "default" | "danger";
  confirm?: string;
  body?: Record<string, unknown>;
}) {
  const notify = useNotify();
  const send = useSend<ActionResult>(ep, params);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant={muiVariant(variant)}
        color={muiColor(variant)}
        loading={send.isPending}
        onClick={() => { setOpen(true); }}
      >
        {label}
      </Button>
      <Dialog
        open={open}
        onClose={() => { setOpen(false); }}
        maxWidth="sm"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-desc"
      >
        <DialogTitle id="confirm-title">{variant === "danger" ? "Confirm" : "Confirm action"}</DialogTitle>
        <DialogContent>
          <DialogContentText id="confirm-desc">{confirm}</DialogContentText>
        </DialogContent>
        <DialogActions sx={{ justifyContent: "flex-end" }}>
          <Button onClick={() => { setOpen(false); }}>Cancel</Button>
          <Button
            variant="contained"
            color={variant === "danger" ? "error" : "primary"}
            disabled={send.isPending}
            onClick={() => {
              setOpen(false);
              send.mutate(body ?? {}, { onSuccess: (r) => { notify(r.message); } });
            }}
          >
            {variant === "danger" ? "Yes, suspend" : "Confirm"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
