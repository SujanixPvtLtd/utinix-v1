import useSWR from "swr";
import { useNavigate } from "react-router";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Callout, IconBox, RefDrawer } from "components/sections/assistants/ui";
import { paths } from "routes/paths";
import { getAssistant, type AssistantDetail } from "services/api/assistants";

const AssistantDrawer = ({
  id,
  onClose,
  onChat,
  onSuggest,
}: {
  id: string | null;
  onClose: () => void;
  onChat: (id: string) => void;
  onSuggest: (d: AssistantDetail) => void;
}): JSX.Element => {
  const navigate = useNavigate();
  const { data: detail } = useSWR<AssistantDetail>(id === null ? null : `/assistants/${id}`, () => getAssistant(id ?? ""));
  return (
      <RefDrawer
        open={id !== null}
        onClose={onClose}
        title={detail?.name ?? "Assistant"}
        sub={detail === undefined ? undefined : `${detail.dept}${detail.staffBuilt === true ? ` · built by ${detail.ownerName}` : ""}`}
        icon={detail === undefined ? undefined : <IconBox icon={detail.icon} size={44} tone={detail.staffBuilt === true ? "sec" : "pri"} />}
        footer={
          <>
            {detail?.canEdit === true ? (
              <Button variant="outlined" startIcon={<Icon icon="material-symbols:tune-rounded" width={16} />} onClick={() => void navigate(paths.assistant(detail.id))}>
                Manage
              </Button>
            ) : (
              <Button variant="outlined" onClick={() => { if (detail !== undefined) onSuggest(detail); }}>
                Suggest a change
              </Button>
            )}
            <Button variant="contained" startIcon={<Icon icon="material-symbols:chat-bubble-outline-rounded" width={16} />} onClick={() => { onChat(id ?? ""); }}>
              Start a chat
            </Button>
          </>
        }
      >
        {detail !== undefined && (
          <>
            <Typography sx={{ m: 0 }}>{detail.desc}</Typography>
            <Stack spacing={1} sx={{ fontSize: 13 }}>
              {(
                [
                  ["Answers from", detail.know],
                  ["Can use", detail.toolsText],
                  ["Languages", detail.languages.map((l) => ({ en: "English", hi: "Hindi", bn: "Bengali", or: "Odia" })[l] ?? l).join(", ")],
                ] as const
              ).map(([k, v]) => (
                <Stack key={k} direction="row" sx={{ alignItems: "center" }}>
                  <Box sx={{ width: 110, color: "text.secondary" }}>{k}</Box>
                  <span>{v}</span>
                </Stack>
              ))}
              <Stack direction="row" sx={{ alignItems: "center" }}>
                <Box sx={{ width: 110, color: "text.secondary" }}>Owner</Box>
                <span>{detail.ownerName}</span>
                {detail.ownedByMe === true && <Box component="span" sx={{ fontSize: 12, color: "text.secondary", ml: 0.5 }}>(you)</Box>}
              </Stack>
            </Stack>
            {detail.starters.length > 0 && (
              <Stack spacing={1}>
                <Typography sx={{ fontSize: 13, fontWeight: 600 }}>Try asking</Typography>
                {detail.starters.map((s) => (
                  <Button
                    key={s}
                    variant="outlined"
                    color="inherit"
                    onClick={() => { onChat(detail.id); }}
                    sx={{ justifyContent: "flex-start", textAlign: "left", borderRadius: "18px", height: "auto", py: 1, px: 1.75, fontWeight: 400, whiteSpace: "normal", borderColor: "var(--color-line)" }}
                  >
                    {s}
                  </Button>
                ))}
              </Stack>
            )}
            <Callout icon="material-symbols:shield-outline-rounded">
              You only see passages you are allowed to open. Anything it writes to another system waits for your approval.
            </Callout>
          </>
        )}
      </RefDrawer>
  );
};

export default AssistantDrawer;
