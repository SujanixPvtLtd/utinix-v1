import StatusChip, { type StatusTone } from "components/common/StatusChip";

export type IngestionStage =
  | "uploading"
  | "reading"
  | "checkingPii"
  | "indexing"
  | "live"
  | "held"
  | "rejected"
  | "superseded"
  | "draft";

const toneMap: Record<IngestionStage, StatusTone> = {
  uploading: "processing",
  reading: "processing",
  checkingPii: "processing",
  indexing: "processing",
  live: "live",
  held: "held",
  rejected: "rejected",
  superseded: "superseded",
  draft: "draft",
};

const labelMap: Record<IngestionStage, string> = {
  uploading: "Uploading",
  reading: "Reading pages",
  checkingPii: "Checking for personal data",
  indexing: "Indexing",
  live: "Live",
  held: "Held",
  rejected: "Rejected",
  superseded: "Superseded",
  draft: "Ready, unpublished",
};

const IngestionStageChip = ({ stage }: { stage: IngestionStage }): JSX.Element => (
  <StatusChip tone={toneMap[stage]} label={labelMap[stage]} />
);

export default IngestionStageChip;
