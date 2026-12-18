// Newest-first cursor paging for the admin logs (#135): one page at a time, with a way back.
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { Page } from "../api/live/admin";

export function useCursorPages<T>(key: string, fetchPage: (limit: number, cursor?: string) => Promise<Page<T>>, toRow: (item: T) => T & { id: string }, limit = 50) {
  // The cursors of the pages already passed; the last one is the page shown.
  const [trail, setTrail] = useState<string[]>([]);
  const cursor = trail.at(-1);
  const query = useQuery({
    queryKey: [key, limit, cursor ?? ""],
    queryFn: () => fetchPage(limit, cursor),
    placeholderData: keepPreviousData,
    select: (d) => ({ items: d.items.map(toRow), total: d.items.length, next: d.next_cursor }),
  });
  const next = query.data?.next ?? null;
  return {
    query,
    pager: (
      <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
        <Button size="small" disabled={trail.length === 0} onClick={() => { setTrail((t) => t.slice(0, -1)); }}>Newer</Button>
        <Button size="small" disabled={next === null} onClick={() => { if (next) setTrail((t) => [...t, next]); }}>Older</Button>
      </Stack>
    ),
  };
}
