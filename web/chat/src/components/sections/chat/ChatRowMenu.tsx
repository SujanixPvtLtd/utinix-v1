import ThreeDotMenu, { type MenuItemSpec } from "components/common/ThreeDotMenu";

export interface ChatRowMenuProps {
  starred?: boolean | undefined;
  archived?: boolean;
  onStar: () => void;
  onRename: () => void;
  onMove: () => void;
  onShare: () => void;
  onExport: () => void;
  onArchive: () => void;
  onRestore?: () => void;
  onDelete: () => void;
  icon?: string;
}

const ChatRowMenu = (props: ChatRowMenuProps): JSX.Element => {
  const items: MenuItemSpec[] = [
    {
      key: "star",
      label: props.starred ? "Unstar" : "Star",
      icon: props.starred ? "material-symbols:star-rounded" : "material-symbols:star-outline-rounded",
      onClick: props.onStar,
    },
    { key: "rename", label: "Rename", icon: "material-symbols:edit-outline-rounded", onClick: props.onRename },
    { key: "move", label: "Move to project", icon: "material-symbols:folder-outline-rounded", onClick: props.onMove },
    { key: "share", label: "Share", icon: "material-symbols:share-outline-rounded", onClick: props.onShare },
    {
      key: "export",
      label: "Export as Markdown",
      icon: "material-symbols:download-rounded",
      onClick: props.onExport,
    },
    props.archived && props.onRestore
      ? {
          key: "restore",
          label: "Restore",
          icon: "material-symbols:restore-rounded",
          onClick: props.onRestore,
          divider: true,
        }
      : {
          key: "archive",
          label: "Archive",
          icon: "material-symbols:archive-outline-rounded",
          onClick: props.onArchive,
          divider: true,
        },
    { key: "delete", label: "Delete", icon: "material-symbols:delete-outline-rounded", onClick: props.onDelete, danger: true },
  ];
  return <ThreeDotMenu items={items} {...(props.icon !== undefined ? { icon: props.icon } : {})} />;
};

export default ChatRowMenu;
