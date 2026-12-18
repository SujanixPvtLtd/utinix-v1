import { useState } from "react";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Bdg, Callout, Fld, FormDlg, RefTable, SmBtn, Sw } from "components/sections/assistants/ui";

export interface AsstTool {
  key: string;
  tool: string;
  system: string;
  action: "read" | "write";
  allowedByIt: boolean;
  on: boolean;
}

export interface AssistantToolsProps {
  tools: AsstTool[];
  onToggle: (key: string, on: boolean) => void;
  /** key is null for a system that is not listed yet */
  onRequestAccess: (key: string | null, body: { system: string; purpose: string }) => Promise<void> | void;
}

const AssistantTools = ({ tools, onToggle, onRequestAccess }: AssistantToolsProps): JSX.Element => {
  const [ask, setAsk] = useState<AsstTool | "new" | null>(null);
  const [system, setSystem] = useState("");
  const [purpose, setPurpose] = useState("");
  const open = (t: AsstTool | "new"): void => {
    setAsk(t);
    setSystem(t === "new" ? "" : t.system);
    setPurpose("");
  };
  const send = async (): Promise<void> => {
    if (ask === null) return;
    await onRequestAccess(ask === "new" ? null : ask.key, { system: system.trim(), purpose: purpose.trim() });
    setAsk(null);
  };

  return (
    <>
      <Typography sx={{ color: "text.secondary", m: 0 }}>
        Tools run as the person asking, with their own permissions. Anything that writes to another system always waits for that person’s approval.
      </Typography>
      <RefTable label="Tools">
        <thead>
          <tr>
            <th scope="col" style={{ width: "34%" }}>Tool</th>
            <th scope="col" style={{ width: "24%" }}>System</th>
            <th scope="col" style={{ width: "14%" }}>Kind</th>
            <th scope="col" style={{ width: "18%" }}>Allowed by IT</th>
            <th scope="col" className="r" style={{ width: "10%" }}>On</th>
          </tr>
        </thead>
        <tbody>
          {tools.map((t) => (
            <tr key={t.key}>
              <th scope="row"><b>{t.tool}</b></th>
              <td>{t.system}</td>
              <td><Bdg tone={t.action === "write" ? "warn" : "neutral"}>{t.action === "write" ? "Write" : "Read"}</Bdg></td>
              <td>
                {t.allowedByIt ? <Bdg tone="ok" icon="material-symbols:check-rounded">Allowed</Bdg> : <Bdg>Not allowed yet</Bdg>}
              </td>
              <td className="r">
                {t.allowedByIt ? (
                  <Sw on={t.on} label={t.tool} onChange={(v) => { onToggle(t.key, v); }} />
                ) : (
                  <SmBtn variant="outlined" onClick={() => { open(t); }}>Ask IT</SmBtn>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </RefTable>
      <Callout>
        Need a system that isn’t listed?{" "}
        <Box
          component="button"
          type="button"
          onClick={() => { open("new"); }}
          sx={{ border: 0, background: "none", p: 0, color: "inherit", textDecoration: "underline", font: "inherit", cursor: "pointer" }}
        >
          Ask IT to connect it
        </Box>
        . They check the connector and its permissions first.
      </Callout>
      <FormDlg
        open={ask !== null}
        title={ask !== null && ask !== "new" ? `Ask IT to allow “${ask.tool}”` : "Ask IT to connect a system"}
        ok="Send to IT"
        onClose={() => { setAsk(null); }}
        onOk={() => void send()}
      >
        <Fld label="System" htmlFor="tr1">
          <TextField id="tr1" value={system} placeholder="e.g. GIS, asset register" onChange={(e) => { setSystem(e.target.value); }} />
        </Fld>
        <Fld label="What should the assistant do with it?" htmlFor="tr2">
          <TextField
            id="tr2"
            multiline
            minRows={3}
            value={purpose}
            placeholder="e.g. Look up the feeder for a consumer number (read only)"
            onChange={(e) => { setPurpose(e.target.value); }}
          />
        </Fld>
        <Typography sx={{ fontSize: 12, color: "text.secondary" }}>Writes always ask the person for approval first.</Typography>
      </FormDlg>
    </>
  );
};

export default AssistantTools;
