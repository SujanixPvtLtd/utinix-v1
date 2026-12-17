import { useEffect, useRef, useState } from "react";
import { consumeEventStream, type SseEnvelope } from "services/sse/consume";

type Phase = "idle" | "streaming" | "done" | "error";

export interface UseSSEOptions {
  url: string;
  init: RequestInit;
  enabled?: boolean;
}

export const useSSE = ({
  url,
  init,
  enabled = true,
}: UseSSEOptions): { events: SseEnvelope[]; phase: Phase } => {
  const [events, setEvents] = useState<SseEnvelope[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const ctrlRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset stream state when a new stream starts
    setPhase("streaming");
    setEvents([]);
    void (async () => {
      try {
        await consumeEventStream(
          url,
          init,
          (evt) => { setEvents((prev) => [...prev, evt]); },
          ctrl.signal,
        );
        setPhase("done");
      } catch {
        if (!ctrl.signal.aborted) setPhase("error");
      }
    })();
    return () => { ctrl.abort(); };
  }, [url, enabled, init]);

  return { events, phase };
};
