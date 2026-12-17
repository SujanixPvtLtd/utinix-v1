// Re-export shim for modules written against the earlier name.
export { consumeEventStream, consumeEventStream as openSse } from "./consume";
export type { SseEnvelope, SseEnvelope as SseMessage } from "./consume";
