// Chat attachments (ADR 0023). Loads the chat's attachment list, polls while any row is
// pending or ingesting, and exposes an `upload` action for the composer. The server does
// the work; this hook is just the rendering surface.

import { useCallback, useEffect, useRef, useState } from "react";
import useSWR from "swr";
import {
  type Attachment,
  listChatAttachments,
  uploadChatAttachment,
} from "services/api/attachments";

const BUSY: ReadonlySet<Attachment["status"]> = new Set(["pending", "ingesting"]);
const POLL_INTERVAL_MS = 2000;

export interface UseChatAttachments {
  attachments: Attachment[];
  loading: boolean;
  uploading: boolean;
  error: unknown;
  upload: (file: File) => Promise<Attachment>;
  refresh: () => Promise<void>;
}

export const useChatAttachments = (chatId: string | null): UseChatAttachments => {
  const key = chatId ? `/api/v1/chats/${chatId}/attachments` : null;
  const fetcher = chatId
    ? async (): Promise<Attachment[]> => listChatAttachments(chatId)
    : null;
  const { data, error, isLoading, mutate } = useSWR<Attachment[], Error>(
    key,
    fetcher,
  );
  const [uploading, setUploading] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const anyBusy = (data ?? []).some((row) => BUSY.has(row.status));
    if (!anyBusy) {
      if (pollRef.current !== null) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
      return;
    }
    if (pollRef.current !== null) return;
    pollRef.current = setInterval(() => {
      void mutate();
    }, POLL_INTERVAL_MS);
    return () => {
      if (pollRef.current !== null) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [data, mutate]);

  const upload = useCallback(
    async (file: File): Promise<Attachment> => {
      if (!chatId) throw new Error("A chat is needed before uploading");
      setUploading(true);
      try {
        const row = await uploadChatAttachment(chatId, file);
        await mutate();
        return row;
      } finally {
        setUploading(false);
      }
    },
    [chatId, mutate],
  );

  const refresh = useCallback(async (): Promise<void> => {
    await mutate();
  }, [mutate]);

  return {
    attachments: data ?? [],
    loading: isLoading,
    uploading,
    error,
    upload,
    refresh,
  };
};
