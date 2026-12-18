import { useState } from "react";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import AvatarBubble from "components/common/AvatarBubble";
import { Bdg, Fld, FormDlg, RefCard, SmBtn, Split, ibSx, personColor } from "components/sections/assistants/ui";

export interface AccessUser {
  id: string;
  name: string;
  email?: string;
  dept?: string;
}

export interface AssistantAccessProps {
  name: string;
  pilot: boolean;
  isOwner: boolean;
  owner: AccessUser;
  editors: AccessUser[];
  candidates: AccessUser[];
  groups: string[];
  onAddEditor: (userId: string) => Promise<void> | void;
  onRemoveEditor: (userId: string) => Promise<void> | void;
  onRequestAudience: (body: { audience: string; reason: string }) => Promise<void> | void;
  onHandOver: (userId: string) => Promise<void> | void;
}

const AUDIENCES = ["All Commercial staff", "Customer Care agents", "Everyone in the organisation"];
const label = (p: AccessUser): string => (p.dept === undefined ? p.name : `${p.name} · ${p.dept}`);

const AssistantAccess = (p: AssistantAccessProps): JSX.Element => {
  const [pick, setPick] = useState("");
  const [dlg, setDlg] = useState<"aud" | "hand" | null>(null);
  const [aud, setAud] = useState(AUDIENCES[0] ?? "");
  const [why, setWhy] = useState("");
  const [heir, setHeir] = useState("");
  const chosen = pick !== "" && p.candidates.some((c) => c.id === pick) ? pick : (p.candidates[0]?.id ?? "");
  const people: Array<[AccessUser, "Owner" | "Editor", string]> = [
    [p.owner, "Owner", "Publishes changes, adds editors"],
    ...p.editors.map((e): [AccessUser, "Editor", string] => [e, "Editor", "Edits setup and knowledge; can’t publish"]),
  ];
  const others = [...p.editors, ...p.candidates];
  const ok = async (): Promise<void> => {
    if (dlg === "aud") await p.onRequestAudience({ audience: aud, reason: why.trim() });
    if (dlg === "hand") await p.onHandOver(heir !== "" ? heir : (others[0]?.id ?? ""));
    setDlg(null);
    setWhy("");
  };

  return (
    <>
    <Split
      a={
        <RefCard>
          <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600 }}>People who manage it</Typography>
          {people.map(([u, role, what]) => {
            const c = personColor(u.name);
            return (
              <Stack key={u.id} direction="row" sx={{ gap: "8px", alignItems: "center" }}>
                <AvatarBubble name={u.name} size={34} bg={c.bg} fg={c.fg} />
                <Box sx={{ flex: 1 }}>
                  <Typography sx={{ fontSize: 13, fontWeight: 700 }}>
                    {u.name}
                    {role === "Owner" && p.isOwner && <Box component="span" sx={{ fontSize: 12, fontWeight: 400, color: "text.secondary" }}> (you)</Box>}
                  </Typography>
                  <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{what}</Typography>
                </Box>
                <Bdg tone={role === "Owner" ? "pri" : "neutral"}>{role}</Bdg>
                {role === "Editor" && p.isOwner && (
                  <IconButton sx={ibSx} aria-label={`Remove ${u.name}`} onClick={() => void p.onRemoveEditor(u.id)}>
                    <Icon icon="material-symbols:close-rounded" width={18} />
                  </IconButton>
                )}
              </Stack>
            );
          })}
          {p.isOwner && (
            <>
              {p.candidates.length > 0 && (
                <Stack direction="row" sx={{ gap: "8px" }}>
                  <TextField
                    select
                    value={chosen}
                    onChange={(e) => { setPick(e.target.value); }}
                    slotProps={{ htmlInput: { "aria-label": "Person to add as editor" } }}
                  >
                    {p.candidates.map((c) => <MenuItem key={c.id} value={c.id}>{label(c)}</MenuItem>)}
                  </TextField>
                  <Button variant="outlined" sx={{ flex: "none" }} onClick={() => { if (chosen !== "") void p.onAddEditor(chosen); }}>
                    Add editor
                  </Button>
                </Stack>
              )}
              <SmBtn color="inherit" sx={{ alignSelf: "flex-start" }} onClick={() => { setDlg("hand"); }}>
                Hand over ownership…
              </SmBtn>
            </>
          )}
        </RefCard>
      }
      b={
        <RefCard outlined={false}>
          <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600 }}>Who can use it</Typography>
          {p.groups.map((g) => (
            <Stack key={g} direction="row" sx={{ gap: "8px", alignItems: "center", fontSize: 13 }}>
              <Icon icon="material-symbols:group-outline-rounded" width={16} />
              <span>{g}</span>
            </Stack>
          ))}
          <Typography sx={{ fontSize: 12, color: "var(--color-text3)" }}>
            Set by IT.{p.pilot ? " Pilot assistants are open to a small group first." : ""}
          </Typography>
          <SmBtn variant="outlined" sx={{ alignSelf: "flex-start" }} onClick={() => { setDlg("aud"); }}>
            Ask to open it to more people
          </SmBtn>
        </RefCard>
      }
    />
    <FormDlg
      open={dlg !== null}
      title={dlg === "hand" ? "Hand over ownership" : "Open it to more people"}
      ok="Send request"
      onClose={() => { setDlg(null); }}
      onOk={() => void ok()}
    >
      {dlg === "hand" ? (
        <>
          <Typography sx={{ color: "text.secondary" }}>
            The new owner must accept. You become an editor until they do. IT is told about the change.
          </Typography>
          <Fld label="New owner" htmlFor="ho1">
            <TextField id="ho1" select value={heir !== "" ? heir : (others[0]?.id ?? "")} onChange={(e) => { setHeir(e.target.value); }}>
              {others.map((c) => <MenuItem key={c.id} value={c.id}>{label(c)}</MenuItem>)}
            </TextField>
          </Fld>
        </>
      ) : (
        <>
          <Typography sx={{ color: "text.secondary" }}>IT checks the latest test results before widening access.</Typography>
          <Fld label={`Who else should use ${p.name}?`} htmlFor="au1">
            <TextField id="au1" select value={aud} onChange={(e) => { setAud(e.target.value); }}>
              {AUDIENCES.map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}
            </TextField>
          </Fld>
          <Fld label="Why" htmlFor="au2">
            <TextField id="au2" multiline minRows={3} value={why} onChange={(e) => { setWhy(e.target.value); }} />
          </Fld>
        </>
      )}
    </FormDlg>
    </>
  );
};

export default AssistantAccess;
