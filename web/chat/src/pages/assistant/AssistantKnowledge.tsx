import { useState, type DragEvent } from "react";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import CircularProgress from "@mui/material/CircularProgress";
import FormControlLabel from "@mui/material/FormControlLabel";
import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import AvatarBubble from "components/common/AvatarBubble";
import type { IngestionStage } from "components/sections/assistants/IngestionStageChip";
import {
  Bdg, Callout, Fld, FormDlg, Lst, RefCard, RefTable, SecHead, SmBtn, Split, Sr, Sw, ibSx, lrSx, personColor, type BdgTone,
} from "components/sections/assistants/ui";

export interface AsstDoc {
  id: string;
  name: string;
  size: string;
  pages: number;
  by: string;
  effective: string;
  stage: IngestionStage;
  note?: string;
}
export interface AsstQa {
  id: string;
  q: string;
  a: string;
}
export interface AsstCollection {
  id: string;
  name: string;
  on: boolean;
  docs?: number;
  locked?: string;
}

export interface AssistantKnowledgeProps {
  docs: AsstDoc[];
  qa: AsstQa[];
  collections: AsstCollection[];
  /** question from Overview's "Questions it couldn't answer" */
  forQuestion: string | null;
  openQa: boolean;
  onClearFor: () => void;
  onUpload: (files: File[]) => void;
  onDeleteDoc: (id: string) => void;
  onMaskDoc: (id: string) => void;
  onSupersede: (id: string, superseded: boolean) => void;
  onSaveQa: (id: string | null, q: string, a: string) => Promise<void> | void;
  onDeleteQa: (id: string) => void;
  onToggleCollection: (id: string, on: boolean) => void;
  onRequestCollection: (name: string, reason: string) => Promise<void> | void;
}

const ftype = (d: AsstDoc): string => {
  if (d.size === "Web page") return "WEB";
  const e = (d.name.split(".").pop() ?? "").toLowerCase();
  return e === "pdf" ? "PDF" : /^docx?$/.test(e) ? "DOC" : /^(xlsx?|csv)$/.test(e) ? "XLS" : /^pptx?$/.test(e) ? "PPT" : "TXT";
};
const ftone: Record<string, [string, string]> = {
  PDF: ["var(--color-primary-l)", "var(--color-primary-t)"],
  XLS: ["var(--color-ok-l)", "var(--color-ok-t)"],
  DOC: ["var(--color-secondary-l)", "var(--color-secondary-t)"],
};
const FBox = ({ t, size = 34 }: { t: string; size?: number }): JSX.Element => {
  const c = ftone[t] ?? ["var(--color-bg3)", "var(--color-text2)"];
  return (
    <Box sx={{ width: size, height: size, borderRadius: "10px", flex: "none", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700, bgcolor: c[0], color: c[1] }}>
      {t}
    </Box>
  );
};

const PROC: Partial<Record<IngestionStage, string>> = { uploading: "Uploading", reading: "Reading pages", checkingPii: "Checking for personal data", indexing: "Indexing" };
const pill: Partial<Record<IngestionStage, [BdgTone, string]>> = {
  live: ["ok", "Live"],
  superseded: ["neutral", "Superseded"],
  draft: ["pri", "Ready · in draft"],
  held: ["err", "Held for review"],
  rejected: ["err", "Rejected"],
};
const DocPill = ({ stage }: { stage: IngestionStage }): JSX.Element => {
  const p = pill[stage];
  if (p !== undefined) return <Bdg tone={p[0]}>{p[1]}</Bdg>;
  return (
    <Bdg tone="warn">
      <CircularProgress size={10} thickness={6} color="inherit" />
      {PROC[stage] ?? "Processing"}
    </Bdg>
  );
};

const AssistantKnowledge = (p: AssistantKnowledgeProps): JSX.Element => {
  const [showOld, setShowOld] = useState(false);
  const [addMenu, setAddMenu] = useState<HTMLElement | null>(null);
  const [docMenu, setDocMenu] = useState<{ el: HTMLElement; d: AsstDoc } | null>(null);
  const [removing, setRemoving] = useState<AsstDoc | null>(null);
  const [qaEdit, setQaEdit] = useState<{ id: string | null; q: string; a: string } | null>(
    p.openQa && p.forQuestion !== null ? { id: null, q: p.forQuestion, a: "" } : null,
  );
  const [colReq, setColReq] = useState<{ name: string; reason: string } | null>(null);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ qa: AsstQa | undefined; docs: AsstDoc[] } | null>(null);
  const [over, setOver] = useState(false);
  const docs = p.docs.filter((d) => showOld || d.stage !== "superseded");

  const files = (list: FileList | null): void => {
    if (list !== null && list.length > 0) p.onUpload([...list]);
  };
  const drop = (e: DragEvent): void => {
    e.preventDefault();
    setOver(false);
    files(e.dataTransfer.files);
  };
  const find = (): void => {
    const words = query.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
    if (words.length === 0) return;
    const score = (d: AsstDoc): number => words.filter((w) => d.name.toLowerCase().includes(w)).length + (d.pages % 7) / 20;
    setFound({
      qa: p.qa.find((x) => words.some((w) => x.q.toLowerCase().includes(w))),
      docs: p.docs.filter((d) => d.stage === "live" || d.stage === "draft").sort((x, y) => score(y) - score(x)).slice(0, 3),
    });
  };
  const saveQa = async (): Promise<void> => {
    if (qaEdit === null || qaEdit.q.trim() === "" || qaEdit.a.trim() === "") return;
    await p.onSaveQa(qaEdit.id, qaEdit.q.trim(), qaEdit.a.trim());
    setQaEdit(null);
    if (qaEdit.q === p.forQuestion) p.onClearFor();
  };

  return (
    <>
      {p.forQuestion !== null && (
        <Callout
          icon="material-symbols:search-rounded"
          action={
            <IconButton aria-label="Dismiss" sx={ibSx} onClick={p.onClearFor}>
              <Icon icon="material-symbols:close-rounded" width={18} />
            </IconButton>
          }
        >
          Adding knowledge to answer: <b>“{p.forQuestion}”</b>
        </Callout>
      )}
      <SecHead title="Documents for this assistant" sub="Added by you or your editors. New documents go live when you publish.">
        <FormControlLabel
          label="Show superseded"
          sx={{ "& .MuiFormControlLabel-label": { fontSize: 13 } }}
          control={<Checkbox size="small" checked={showOld} onChange={(e) => { setShowOld(e.target.checked); }} />}
        />
        <Button
          variant="contained"
          aria-haspopup="menu"
          startIcon={<Icon icon="material-symbols:add-rounded" width={16} />}
          onClick={(e) => { setAddMenu(e.currentTarget); }}
        >
          Add knowledge
        </Button>
      </SecHead>
      <Menu
        anchorEl={addMenu}
        open={addMenu !== null}
        onClose={() => { setAddMenu(null); }}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { width: 330 } } }}
      >
        {[
          ["upload", "material-symbols:upload-rounded", "Upload files", "PDF, Word, Excel, scanned pages"],
          ["qa", "material-symbols:chat-bubble-outline-rounded", "Write a curated answer", "Short approved answer to a common question"],
        ].map(([k, ic, t, sub]) => (
          <MenuItem
            key={k}
            component={k === "upload" ? "label" : "li"}
            sx={{ gap: "10px", alignItems: "flex-start", fontSize: 14 }}
            onClick={() => {
              if (k === "qa") { setAddMenu(null); setQaEdit({ id: null, q: p.forQuestion ?? "", a: "" }); }
            }}
          >
            <Icon icon={ic ?? ""} width={18} style={{ marginTop: 2 }} />
            <span>
              {t}
              <Box component="span" sx={{ display: "block", fontSize: 12, color: "text.secondary" }}>{sub}</Box>
            </span>
            {k === "upload" && <input type="file" multiple hidden onChange={(e) => { setAddMenu(null); files(e.target.files); e.target.value = ""; }} />}
          </MenuItem>
        ))}
      </Menu>

      <Box
        component="label"
        onDragOver={(e: DragEvent) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => { setOver(false); }}
        onDrop={drop}
        sx={{
          display: "flex", alignItems: "center", gap: "14px", p: "16px 18px", borderRadius: "14px", cursor: "pointer",
          border: `1.5px dashed ${over ? "var(--color-primary)" : "var(--color-line2)"}`,
          bgcolor: over ? "var(--color-primary-l)" : "var(--color-surface)",
          "&:hover": { borderColor: "var(--color-primary)", bgcolor: "var(--color-primary-l)" },
        }}
      >
        <input type="file" multiple hidden accept=".pdf,.docx,.doc,.xlsx,.xls,.pptx,.txt,.md,.csv,.html" onChange={(e) => { files(e.target.files); e.target.value = ""; }} />
        <Box sx={{ width: 40, height: 40, borderRadius: "10px", flex: "none", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: "var(--color-primary-l)", color: "var(--color-primary-t)" }}>
          <Icon icon="material-symbols:upload-rounded" width={20} />
        </Box>
        <span>
          <b>Drop files here or choose files</b>
          <Box component="span" sx={{ display: "block", fontSize: 12, color: "text.secondary" }}>
            PDF, Word, Excel, PowerPoint, scanned documents · up to 200 MB each. Each file is read, checked for personal data and indexed.
          </Box>
        </span>
      </Box>

      <RefTable label="Documents">
        <thead>
          <tr>
            <th scope="col" style={{ width: "38%" }}>Document</th>
            <th scope="col" className="r" style={{ width: "9%" }}>Pages</th>
            <th scope="col" style={{ width: "17%" }}>Added by</th>
            <th scope="col" style={{ width: "14%" }}>Effective from</th>
            <th scope="col" style={{ width: "16%" }}>Status</th>
            <th scope="col" style={{ width: "6%" }}><Sr>Actions</Sr></th>
          </tr>
        </thead>
        <tbody>
          {docs.map((d) => {
            const old = d.stage === "superseded";
            const c = personColor(d.by);
            return (
              <tr key={d.id} style={old ? { opacity: 0.6 } : undefined}>
                <th scope="row">
                  <Stack direction="row" sx={{ gap: "8px", alignItems: "center" }}>
                    <FBox t={ftype(d)} />
                    <Box sx={{ minWidth: 0 }}>
                      <Box sx={{ textDecoration: old ? "line-through" : "none" }}>{d.name}</Box>
                      <Box sx={{ fontSize: 12, color: "text.secondary" }}>
                        {d.size}
                        {d.note !== undefined && ` · ${d.note}`}
                      </Box>
                    </Box>
                  </Stack>
                </th>
                <td className="r">{d.pages || "—"}</td>
                <td>
                  <Stack direction="row" sx={{ gap: "8px", alignItems: "center", fontSize: 13 }}>
                    <AvatarBubble name={d.by} size={24} bg={c.bg} fg={c.fg} />
                    {d.by.split(" ")[0]}
                  </Stack>
                </td>
                <td style={{ fontSize: 13 }}>{d.effective}</td>
                <td>
                  <DocPill stage={d.stage} />
                  {d.stage === "held" && (
                    <SmBtn variant="outlined" sx={{ display: "flex", mt: "6px" }} onClick={() => { p.onMaskDoc(d.id); }}>Mask and add</SmBtn>
                  )}
                </td>
                <td className="r">
                  <IconButton sx={ibSx} aria-label={`Actions for ${d.name}`} aria-haspopup="menu" onClick={(e) => { setDocMenu({ el: e.currentTarget, d }); }}>
                    <Icon icon="material-symbols:more-horiz" width={18} />
                  </IconButton>
                </td>
              </tr>
            );
          })}
        </tbody>
      </RefTable>
      <Menu
        anchorEl={docMenu?.el}
        open={docMenu !== null}
        onClose={() => { setDocMenu(null); }}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        <MenuItem
          sx={{ gap: "10px", fontSize: 14 }}
          onClick={() => {
            if (docMenu !== null) p.onSupersede(docMenu.d.id, docMenu.d.stage !== "superseded");
            setDocMenu(null);
          }}
        >
          <Icon icon={docMenu?.d.stage === "superseded" ? "material-symbols:refresh-rounded" : "material-symbols:archive-outline-rounded"} width={18} />
          {docMenu?.d.stage === "superseded" ? "Use again" : "Mark as superseded"}
        </MenuItem>
        <MenuItem
          sx={{ gap: "10px", fontSize: 14, color: "var(--color-err-t)" }}
          onClick={() => { setRemoving(docMenu?.d ?? null); setDocMenu(null); }}
        >
          <Icon icon="material-symbols:delete-outline-rounded" width={18} />
          Remove from this assistant
        </MenuItem>
      </Menu>

      <Split
        a={
          <Stack sx={{ gap: "12px" }}>
            <SecHead title={<>Curated answers <Box component="span" sx={{ color: "var(--color-text3)", fontWeight: 500 }}>{p.qa.length}</Box></>}>
              <SmBtn variant="outlined" startIcon={<Icon icon="material-symbols:add-rounded" width={14} />} onClick={() => { setQaEdit({ id: null, q: "", a: "" }); }}>
                Write an answer
              </SmBtn>
            </SecHead>
            <Typography sx={{ fontSize: 13, color: "text.secondary", mt: "-6px" }}>
              Short, approved answers for common questions. They are used before searching documents.
            </Typography>
            {p.qa.length > 0 ? (
              <Lst>
                {p.qa.map((x) => (
                  <Box key={x.id} sx={{ ...lrSx, alignItems: "flex-start" }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontSize: 13, fontWeight: 700 }}>{x.q}</Typography>
                      <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{x.a}</Typography>
                    </Box>
                    <IconButton sx={ibSx} aria-label="Edit answer" onClick={() => { setQaEdit({ ...x }); }}>
                      <Icon icon="material-symbols:edit-outline-rounded" width={18} />
                    </IconButton>
                    <IconButton sx={ibSx} aria-label="Remove answer" onClick={() => { p.onDeleteQa(x.id); }}>
                      <Icon icon="material-symbols:delete-outline-rounded" width={18} />
                    </IconButton>
                  </Box>
                ))}
              </Lst>
            ) : (
              <RefCard outlined={false} sx={{ p: "24px", textAlign: "center", color: "text.secondary" }}>No curated answers yet.</RefCard>
            )}

            <SecHead title="Collections it searches" />
            <Typography sx={{ fontSize: 13, color: "text.secondary", mt: "-6px" }}>
              Shared libraries kept up to date by their knowledge owners. You can only add collections you can open.
            </Typography>
            <Lst>
              {p.collections.map((c) => (
                <Box key={c.id} sx={lrSx}>
                  <Icon icon="material-symbols:menu-book-outline-rounded" width={18} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: 13, fontWeight: 700 }}>{c.name}</Typography>
                    {c.docs !== undefined && (
                      <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                        {c.docs.toLocaleString("en-IN")} documents{c.locked !== undefined && ` · ${c.locked}`}
                      </Typography>
                    )}
                  </Box>
                  {c.locked !== undefined ? (
                    <SmBtn variant="outlined" startIcon={<Icon icon="material-symbols:lock-outline" width={14} />} onClick={() => { setColReq({ name: c.name, reason: "" }); }}>
                      Request
                    </SmBtn>
                  ) : (
                    <Sw on={c.on} label={`Search ${c.name}`} onChange={(v) => { p.onToggleCollection(c.id, v); }} />
                  )}
                </Box>
              ))}
            </Lst>
            <SmBtn color="inherit" startIcon={<Icon icon="material-symbols:add-rounded" width={14} />} sx={{ alignSelf: "flex-start" }} onClick={() => { setColReq({ name: "", reason: "" }); }}>
              Ask for another collection
            </SmBtn>
          </Stack>
        }
        b={
          <RefCard outlined={false}>
            <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600 }}>Check what it finds</Typography>
            <Typography sx={{ fontSize: 13, color: "text.secondary" }}>Ask a question to see which passages the draft would use.</Typography>
            <Stack direction="row" sx={{ gap: "8px" }}>
              <TextField
                value={query}
                placeholder="e.g. meter rent for three-phase"
                slotProps={{ htmlInput: { "aria-label": "Question to check" } }}
                onChange={(e) => { setQuery(e.target.value); }}
                onKeyDown={(e) => { if (e.key === "Enter") find(); }}
              />
              <Button variant="contained" sx={{ flex: "none" }} onClick={find}>Find</Button>
            </Stack>
            {found !== null && (
              <Stack sx={{ gap: "8px" }} aria-live="polite">
                {found.qa !== undefined && (
                  <RefCard sx={{ gap: "4px", p: "10px 12px" }}>
                    <Stack direction="row" sx={{ gap: "8px", alignItems: "center", fontSize: 12 }}>
                      <Bdg tone="sec">Curated answer</Bdg>
                      <Box component="span" sx={{ color: "text.secondary" }}>used first</Box>
                    </Stack>
                    <Typography sx={{ fontSize: 13 }}>{found.qa.a}</Typography>
                  </RefCard>
                )}
                {found.docs.map((d, i) => (
                  <RefCard key={d.id} sx={{ gap: "4px", p: "10px 12px" }}>
                    <Stack direction="row" sx={{ gap: "8px", alignItems: "center", fontSize: 12 }}>
                      <FBox t={ftype(d)} size={22} />
                      <b style={{ flex: 1 }}>{d.name}</b>
                      <Box component="span" sx={{ color: "text.secondary" }}>p. {1 + ((d.pages * (i + 3)) % Math.max(d.pages, 1))}</Box>
                    </Stack>
                    <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                      {d.stage === "draft" && <><Bdg tone="pri">In draft</Bdg> </>}Match {92 - i * 9}%
                    </Typography>
                  </RefCard>
                ))}
                {found.qa === undefined && found.docs.length === 0 && (
                  <Typography sx={{ fontSize: 13 }}>Nothing found. This is a gap: add a document or write an answer.</Typography>
                )}
              </Stack>
            )}
          </RefCard>
        }
      />

      <FormDlg
        open={qaEdit !== null}
        title={qaEdit?.id != null ? "Edit curated answer" : "Write a curated answer"}
        ok="Save to draft"
        onClose={() => { setQaEdit(null); }}
        onOk={() => void saveQa()}
      >
        <Fld label="Question" htmlFor="qa1">
          <TextField id="qa1" value={qaEdit?.q ?? ""} placeholder="How people usually ask it" onChange={(e) => { setQaEdit((s) => s && { ...s, q: e.target.value }); }} />
        </Fld>
        <Fld label="Answer" htmlFor="qa2">
          <TextField
            id="qa2"
            multiline
            minRows={4}
            value={qaEdit?.a ?? ""}
            placeholder="Keep it short. Include the source, e.g. (Supply Code Cl. 6.11)."
            onChange={(e) => { setQaEdit((s) => s && { ...s, a: e.target.value }); }}
          />
        </Fld>
      </FormDlg>
      <FormDlg
        open={removing !== null}
        title="Remove this document?"
        ok="Remove"
        onClose={() => { setRemoving(null); }}
        onOk={() => { if (removing !== null) p.onDeleteDoc(removing.id); setRemoving(null); }}
      >
        <Typography sx={{ color: "text.secondary" }}>
          “{removing?.name}” will no longer be used by this assistant after you publish. The file stays wherever it came from.
        </Typography>
      </FormDlg>
      <FormDlg
        open={colReq !== null}
        title="Ask for a collection"
        ok="Send request"
        onClose={() => { setColReq(null); }}
        onOk={() => {
          if (colReq !== null && colReq.name.trim() !== "") void p.onRequestCollection(colReq.name.trim(), colReq.reason.trim());
          setColReq(null);
        }}
      >
        <Typography sx={{ color: "text.secondary" }}>
          The collection’s knowledge owner and IT decide. People will still only see passages they’re allowed to open.
        </Typography>
        <Fld label="Collection" htmlFor="cr1">
          <TextField id="cr1" value={colReq?.name ?? ""} placeholder="e.g. Commission orders 2020–2026" onChange={(e) => { setColReq((s) => s && { ...s, name: e.target.value }); }} />
        </Fld>
        <Fld label="Why does this assistant need it?" htmlFor="cr2">
          <TextField id="cr2" multiline minRows={3} value={colReq?.reason ?? ""} onChange={(e) => { setColReq((s) => s && { ...s, reason: e.target.value }); }} />
        </Fld>
      </FormDlg>
    </>
  );
};

export default AssistantKnowledge;
