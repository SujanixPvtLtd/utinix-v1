import type { SyntheticEvent } from "react";
import MuiTabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";

export interface TabItem {
  value: string;
  label: string;
}

export interface TabsProps {
  value: string;
  items: TabItem[];
  onChange: (value: string) => void;
}

const Tabs = ({ value, items, onChange }: TabsProps): JSX.Element => {
  const handleChange = (_: SyntheticEvent, next: string): void => {
    onChange(next);
  };
  return (
    <MuiTabs
      value={value}
      onChange={handleChange}
      slotProps={{ indicator: { style: { background: "var(--color-primary)", height: 2 } } }}
      sx={{
        borderBottom: "1px solid var(--color-line)",
        minHeight: 37,
        "& .MuiTab-root": {
          textTransform: "none",
          fontSize: 15,
          color: "var(--color-text2)",
          minHeight: 37,
          lineHeight: 1.5,
          padding: "0 0 12px",
          marginRight: 3,
          minWidth: 0,
          "&.Mui-selected": { color: "var(--color-primary)", fontWeight: 600 },
        },
      }}
    >
      {items.map((it) => (
        <Tab key={it.value} value={it.value} label={it.label} />
      ))}
    </MuiTabs>
  );
};

export default Tabs;
