import type { SavedPrompt } from "services/api/types";

export const savedPrompts: SavedPrompt[] = [
  {
    id: "sp1",
    name: "Summarise for the DGM",
    body: "Summarise this in five bullets for the DGM (Commercial), with one-line takeaway at the top and figures in lakh.",
  },
  {
    id: "sp2",
    name: "Bengali version",
    body: "Make a Bengali version of the text above, in simple language for consumers.",
  },
  {
    id: "sp3",
    name: "Check against SOP",
    body: "Check the steps above against the Meter Reading SOP and list anything that differs, with the clause number.",
  },
  {
    id: "sp4",
    name: "Table it",
    body: "Put the key figures above in a table with a total row.",
  },
];
