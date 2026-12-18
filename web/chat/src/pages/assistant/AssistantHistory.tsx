import { useState } from "react";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AvatarBubble from "components/common/AvatarBubble";
import PublishAssistantDialog, { type ReleaseGate } from "components/sections/assistants/PublishAssistantDialog";
import { Bdg, FormDlg, RefTable, SmBtn, Sr, personColor } from "components/sections/assistants/ui";

export interface AssistantVersion {
  ver: number;
  at: string;
  by: string;
  summary: string;
  status: "draft" | "live" | "superseded" | "pendingApproval";
}

export interface AssistantHistoryProps {
  versions: AssistantVersion[];
  draftChanges: string[];
  testCount: number;
  meName: string;
  onCheck: () => Promise<ReleaseGate>;
  onPublish: () => Promise<string>;
  onRestore: (ver: number) => void;
}

const Person = ({ name, label }: { name: string; label?: string }): JSX.Element => {
  const c = personColor(name);
  return (
    <Stack direction="row" sx={{ gap: "8px", alignItems: "center", fontSize: 13 }}>
      <AvatarBubble name={name} size={24} bg={c.bg} fg={c.fg} />
      {label ?? name.split(" ")[0]}
    </Stack>
  );
};

const AssistantHistory = ({ versions, draftChanges, testCount, meName, onCheck, onPublish, onRestore }: AssistantHistoryProps): JSX.Element => {
  // frozen when the dialog opens, so the list stays put after the publish clears the draft
  const [publishing, setPublishing] = useState<{ ver: number; changes: string[] } | null>(null);
  const [restore, setRestore] = useState<number | null>(null);
  const draft = versions.find((v) => v.status === "draft");
  const published = versions.filter((v) => v.status !== "draft");

  return (
    <>
      <Typography sx={{ color: "text.secondary", m: 0 }}>
        Every publish is a version. You can see what changed and go back to an earlier one.
      </Typography>
      <RefTable label="Versions">
        <thead>
          <tr>
            <th scope="col" style={{ width: "10%" }}>Version</th>
            <th scope="col" style={{ width: "46%" }}>What changed</th>
            <th scope="col" style={{ width: "18%" }}>By</th>
            <th scope="col" style={{ width: "12%" }}>Date</th>
            <th scope="col" style={{ width: "14%" }}><Sr>Actions</Sr></th>
          </tr>
        </thead>
        <tbody>
          {draft !== undefined && (
            <tr>
              <th scope="row"><Bdg tone="pri">Draft</Bdg></th>
              <td style={{ fontSize: 13 }}>{draftChanges.join("; ")}</td>
              <td><Person name={meName} label="You" /></td>
              <td style={{ color: "var(--color-text2)" }}>Now</td>
              <td className="r">
                <SmBtn variant="contained" onClick={() => { setPublishing({ ver: draft.ver, changes: draftChanges }); }}>Publish</SmBtn>
              </td>
            </tr>
          )}
          {published.map((v, i) => (
            <tr key={v.ver}>
              <th scope="row">
                <b>v{v.ver}</b>
                {v.status === "live" && <> <Bdg tone="ok">Live</Bdg></>}
                {v.status === "pendingApproval" && <> <Bdg tone="warn">Waiting for IT</Bdg></>}
              </th>
              <td style={{ fontSize: 13 }}>{v.summary}</td>
              <td><Person name={v.by} /></td>
              <td style={{ color: "var(--color-text2)" }}>{v.at}</td>
              <td className="r">
                {i > 0 && v.status === "superseded" && (
                  <SmBtn variant="outlined" onClick={() => { setRestore(v.ver); }}>Restore</SmBtn>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </RefTable>

      <PublishAssistantDialog
        open={publishing !== null}
        version={publishing?.ver ?? 0}
        changes={publishing?.changes ?? []}
        testCount={testCount}
        onClose={() => { setPublishing(null); }}
        onCheck={onCheck}
        onPublish={onPublish}
      />
      <FormDlg
        open={restore !== null}
        title={`Restore version ${String(restore ?? "")}?`}
        ok="Create draft"
        onClose={() => { setRestore(null); }}
        onOk={() => {
          if (restore !== null) onRestore(restore);
          setRestore(null);
        }}
      >
        <Typography sx={{ color: "text.secondary" }}>
          This creates a draft that matches that version. Nothing changes for people until you publish.
        </Typography>
      </FormDlg>
    </>
  );
};

export default AssistantHistory;
