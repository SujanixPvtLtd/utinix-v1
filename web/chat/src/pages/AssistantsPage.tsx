import { useParams } from "react-router";
import useSWR from "swr";
import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";
import PageHeader from "components/common/PageHeader";
import Tabs from "components/common/Tabs";
import AssistantCard, {
  type AssistantCardData,
} from "components/sections/assistants/AssistantCard";
import { useState } from "react";

const AssistantsPage = (): JSX.Element => {
  const { dept } = useParams<{ dept?: string }>();
  const [tab, setTab] = useState<string>(dept ?? "all");
  const qs = tab === "mine" ? "?scope=mine" : tab === "owned" ? "?scope=owned" : tab === "all" ? "" : `?dept=${tab}`;
  const { data, isLoading } = useSWR<{ items: AssistantCardData[] }>(`/assistants${qs}`);

  const items = data?.items ?? [];

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 1280, mx: "auto" }}>
      <PageHeader
        title="Assistants"
        description="Ready-made assistants that know their department's rules and documents."
      />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: "all", label: "All" },
          { value: "mine", label: "Used by me" },
          { value: "owned", label: "Owned by me" },
          { value: "billing", label: "Billing" },
          { value: "hr", label: "HR" },
          { value: "it", label: "IT" },
          { value: "legal", label: "Legal" },
        ]}
      />
      <Box
        sx={{
          mt: 3,
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", md: "repeat(3, 1fr)" },
        }}
      >
        {isLoading && Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} variant="rounded" height={180} />
        ))}
        {!isLoading && items.map((a) => <AssistantCard key={a.id} a={a} />)}
      </Box>
    </Box>
  );
};

export default AssistantsPage;
