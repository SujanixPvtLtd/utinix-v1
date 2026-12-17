import FollowupsRow from "components/sections/chat/FollowupsRow";
import type { FollowupsBlockData } from "./types";

const FollowupsBlock = ({ block }: { block: FollowupsBlockData }): JSX.Element => (
  <FollowupsRow items={block.items} />
);

export default FollowupsBlock;
