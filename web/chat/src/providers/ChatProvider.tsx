import { createContext, useCallback, useContext, useReducer, type ReactNode } from "react";
import { log } from "lib/log";
import {
  sendMessage as apiSendMessage,
  stopMessage as apiStopMessage,
  retryMessage as apiRetryMessage,
  type SendMessageHandle,
} from "services/api/chats";
import type { SseEnvelope } from "services/sse/consume";
import type {
  Block,
  Message,
  MessageOutcome,
  SendMessageBody,
  Source,
  ToolCall,
} from "services/api/types";

interface ChatState {
  chatId: string | null;
  messages: Message[];
  streamingMessageId: string | null;
  draftText: string;
  modelId: string;
  styleId: string;
  assistantId: string | null;
  connectors: string[];
  research: boolean;
  openSourceId: string | null;
  openArtifactId: string | null;
  feedbackMessageId: string | null;
  openFeedback: { mid: string; thumb: "up" | "down" } | null;
  sources: Record<string, Source>;
  lastSeq: number;
  error: { code: string; retryAfterS?: number } | null;
}

const initial: ChatState = {
  chatId: null,
  messages: [],
  streamingMessageId: null,
  draftText: "",
  modelId: "reason",
  styleId: "normal",
  assistantId: null,
  connectors: [],
  research: false,
  openSourceId: null,
  openArtifactId: null,
  feedbackMessageId: null,
  openFeedback: null,
  sources: {},
  lastSeq: 0,
  error: null,
};

type Action =
  | { type: "openChat"; chatId: string; messages: Message[] }
  | { type: "closeChat" }
  | { type: "setDraft"; text: string }
  | { type: "addMessage"; message: Message }
  | { type: "patchMessage"; id: string; patch: Partial<Message> }
  | { type: "appendText"; id: string; delta: string }
  | { type: "appendThinking"; id: string; delta: string }
  | { type: "addBlock"; id: string; block: Block }
  | { type: "addToolCall"; id: string; tool: ToolCall }
  | { type: "patchToolCall"; id: string; callId: string; patch: Partial<ToolCall> }
  | { type: "addSource"; source: Source }
  | { type: "complete"; id: string; outcome: MessageOutcome }
  | { type: "stop"; id: string }
  | { type: "fail"; code: string; retryAfterS?: number }
  | { type: "setModel"; id: string }
  | { type: "setStyle"; id: string }
  | { type: "setAssistant"; id: string | null }
  | { type: "toggleConnector"; id: string }
  | { type: "toggleResearch" }
  | { type: "openSource"; id: string }
  | { type: "closeSource" }
  | { type: "openArtifact"; id: string }
  | { type: "closeArtifact" }
  | { type: "openFeedback"; id: string; thumb?: "up" | "down" }
  | { type: "closeFeedback" }
  | { type: "setSeq"; seq: number };

const reducer = (state: ChatState, a: Action): ChatState => {
  switch (a.type) {
    case "openChat":
      return { ...state, chatId: a.chatId, messages: a.messages, draftText: "", error: null };
    case "closeChat":
      return { ...initial };
    case "setDraft":
      return { ...state, draftText: a.text };
    case "addMessage":
      return {
        ...state,
        messages: [...state.messages, a.message],
        streamingMessageId: a.message.role === "assistant" && a.message.streaming ? a.message.id : state.streamingMessageId,
      };
    case "patchMessage":
      return {
        ...state,
        messages: state.messages.map((m) => (m.id === a.id ? { ...m, ...a.patch } : m)),
      };
    case "appendText":
      return {
        ...state,
        messages: state.messages.map((m) =>
          m.id === a.id ? { ...m, text: (m.text ?? "") + a.delta } : m,
        ),
      };
    case "appendThinking":
      return {
        ...state,
        messages: state.messages.map((m) =>
          m.id === a.id ? { ...m, thinkingSummary: (m.thinkingSummary ?? "") + a.delta } : m,
        ),
      };
    case "addBlock":
      return {
        ...state,
        messages: state.messages.map((m) =>
          m.id === a.id ? { ...m, blocks: [...(m.blocks ?? []), a.block] } : m,
        ),
      };
    case "addToolCall":
      return {
        ...state,
        messages: state.messages.map((m) =>
          m.id === a.id ? { ...m, toolCalls: [...(m.toolCalls ?? []), a.tool] } : m,
        ),
      };
    case "patchToolCall":
      return {
        ...state,
        messages: state.messages.map((m) => {
          if (m.id !== a.id) return m;
          const tc = (m.toolCalls ?? []).map((t) =>
            t.callId === a.callId ? { ...t, ...a.patch } : t,
          );
          return { ...m, toolCalls: tc };
        }),
      };
    case "addSource":
      return { ...state, sources: { ...state.sources, [a.source.id]: a.source } };
    case "complete":
      return {
        ...state,
        streamingMessageId: null,
        messages: state.messages.map((m) =>
          m.id === a.id ? { ...m, streaming: false, outcome: a.outcome } : m,
        ),
      };
    case "stop":
      return {
        ...state,
        streamingMessageId: null,
        messages: state.messages.map((m) =>
          m.id === a.id ? { ...m, streaming: false, outcome: "stopped" } : m,
        ),
      };
    case "fail":
      return {
        ...state,
        streamingMessageId: null,
        error: { code: a.code, ...(a.retryAfterS !== undefined && { retryAfterS: a.retryAfterS }) },
      };
    case "setModel":
      return { ...state, modelId: a.id };
    case "setStyle":
      return { ...state, styleId: a.id };
    case "setAssistant":
      return { ...state, assistantId: a.id };
    case "toggleConnector":
      return {
        ...state,
        connectors: state.connectors.includes(a.id)
          ? state.connectors.filter((x) => x !== a.id)
          : [...state.connectors, a.id],
      };
    case "toggleResearch":
      return { ...state, research: !state.research };
    case "openSource":
      return { ...state, openSourceId: a.id };
    case "closeSource":
      return { ...state, openSourceId: null };
    case "openArtifact":
      return { ...state, openArtifactId: a.id };
    case "closeArtifact":
      return { ...state, openArtifactId: null };
    case "openFeedback":
      return {
        ...state,
        feedbackMessageId: a.id,
        openFeedback: { mid: a.id, thumb: a.thumb ?? "down" },
      };
    case "closeFeedback":
      return { ...state, feedbackMessageId: null, openFeedback: null };
    case "setSeq":
      return { ...state, lastSeq: a.seq };
  }
};

interface ChatCtx extends ChatState {
  openChat: (id: string, messages: Message[]) => void;
  closeChat: () => void;
  setDraft: (t: string) => void;
  setModel: (id: string) => void;
  setStyle: (id: string) => void;
  setAssistant: (id: string | null) => void;
  toggleConnector: (id: string) => void;
  toggleResearch: () => void;
  sendMessage: (body: string | SendMessageBody) => void;
  stopMessage: () => void;
  retryMessage: (mid: string) => void;
  openSource: (id: string) => void;
  closeSource: () => void;
  openArtifact: (id: string) => void;
  closeArtifact: () => void;
  closeFeedback: () => void;
  appendSSEEvent: (evt: SseEnvelope) => void;
  approveAction: (actionId: string, index?: number) => void;
  cancelAction: (actionId: string, index?: number) => void;
  isStreaming: boolean;
  attachments: Array<{ fileId: string; name: string; size: number; type: string }>;
  removeAttachment: (fileId: string) => void;
  attachLocalFiles: (files: FileList | File[]) => void;
  openFeedbackModal: (mid: string, thumb: "up" | "down") => void;
  closeFeedbackModal: () => void;
  submitFeedback: (
    mid: string,
    payload: { thumb: "up" | "down"; note?: string; reasons?: string[] },
  ) => void | Promise<void>;
  editMessage: (mid: string, text: string) => void;
  loadChat: (id: string, chat?: unknown) => void;
  startNewChat: (prompt: string) => Promise<string | null>;
  citationsById: Record<string, Source>;
}

const Ctx = createContext<ChatCtx | null>(null);

const ChatProvider = ({ children }: { children: ReactNode }): JSX.Element => {
  const [state, dispatch] = useReducer(reducer, initial);
  let handle: SendMessageHandle | null = null;

  const appendSSEEvent = useCallback((evt: SseEnvelope) => {
    const d = evt.data as { seq?: number; message_id?: string } | undefined;
    if (d?.seq !== undefined) dispatch({ type: "setSeq", seq: d.seq });
    const mid = d?.message_id ?? "";
    switch (evt.type) {
      case "message.started": {
        const payload = evt.data as { model_alias: string; assistant_id?: string; message_id: string };
        const message: Message = {
          id: payload.message_id,
          role: "assistant",
          createdAt: new Date().toISOString(),
          text: "",
          blocks: [],
          streaming: true,
          ...(payload.assistant_id !== undefined && { assistantId: payload.assistant_id }),
          modelId: payload.model_alias,
        };
        dispatch({ type: "addMessage", message });
        break;
      }
      case "text.delta": {
        const payload = evt.data as { delta?: string; text?: string; message_id: string };
        dispatch({ type: "appendText", id: payload.message_id, delta: payload.text ?? payload.delta ?? "" });
        break;
      }
      case "thinking.delta": {
        const payload = evt.data as { summary: string; message_id: string };
        dispatch({ type: "appendThinking", id: payload.message_id, delta: payload.summary });
        break;
      }
      case "block": {
        const payload = evt.data as { message_id: string; block: Block };
        dispatch({ type: "addBlock", id: payload.message_id, block: payload.block });
        break;
      }
      case "tool.started": {
        const payload = evt.data as { message_id: string; call_id: string; tool: string; label: string };
        dispatch({
          type: "addToolCall",
          id: payload.message_id,
          tool: { callId: payload.call_id, tool: payload.tool, label: payload.label },
        });
        break;
      }
      case "tool.finished": {
        const payload = evt.data as { message_id: string; call_id: string; status: "ok" | "denied" | "failed" };
        dispatch({
          type: "patchToolCall",
          id: payload.message_id,
          callId: payload.call_id,
          patch: { status: payload.status },
        });
        break;
      }
      case "citation": {
        const payload = evt.data as {
          ref: number;
          document_version_id: string;
          clause_id: string;
          title: string;
          page?: number;
          quote: string;
        };
        const source: Source = {
          id: `src-${String(payload.ref)}-${payload.document_version_id}`,
          title: payload.title,
          kind: "knowledge-article",
          via: payload.document_version_id,
          excerpt: payload.quote,
          accessOk: true,
          retrievedAt: new Date().toISOString(),
        };
        dispatch({ type: "addSource", source });
        break;
      }
      case "message.completed": {
        const payload = evt.data as { message_id: string; outcome: MessageOutcome };
        dispatch({ type: "complete", id: payload.message_id, outcome: payload.outcome });
        break;
      }
      case "message.stopped": {
        dispatch({ type: "stop", id: mid });
        break;
      }
      case "error": {
        const payload = evt.data as { code: string; retry_after_s?: number };
        dispatch({
          type: "fail",
          code: payload.code,
          ...(payload.retry_after_s !== undefined && { retryAfterS: payload.retry_after_s }),
        });
        break;
      }
      case "research.step":
      case "heartbeat":
      default:
        break;
    }
  }, []);

  const sendMessage = useCallback(
    (input: string | SendMessageBody) => {
      if (!state.chatId) {
        log.warn("sendMessage: no chat open");
        return;
      }
      const body: SendMessageBody =
        typeof input === "string"
          ? { text: input, modelId: state.modelId }
          : input;
      const userMessage: Message = {
        id: `local-${String(Date.now())}`,
        role: "user",
        createdAt: new Date().toISOString(),
        text: body.text,
        ...(body.files && { files: body.files }),
      };
      dispatch({ type: "addMessage", message: userMessage });
      dispatch({ type: "setDraft", text: "" });
      handle = apiSendMessage(state.chatId, body, appendSSEEvent, state.lastSeq || undefined);
    },
    [state.chatId, state.lastSeq, state.modelId, appendSSEEvent],
  );

  const stopMessage = useCallback(() => {
    handle?.abort();
    if (state.streamingMessageId) {
      void apiStopMessage(state.streamingMessageId).catch((e: unknown) => log.warn("stop failed", e));
      dispatch({ type: "stop", id: state.streamingMessageId });
    }
  }, [state.streamingMessageId]);

  const retryMessage = useCallback(
    (mid: string) => {
      void apiRetryMessage(mid).catch((e: unknown) => log.warn("retry failed", e));
    },
    [],
  );

  const value: ChatCtx = {
    ...state,
    openChat: (id, messages) => dispatch({ type: "openChat", chatId: id, messages }),
    closeChat: () => dispatch({ type: "closeChat" }),
    setDraft: (t) => dispatch({ type: "setDraft", text: t }),
    setModel: (id) => dispatch({ type: "setModel", id }),
    setStyle: (id) => dispatch({ type: "setStyle", id }),
    setAssistant: (id) => dispatch({ type: "setAssistant", id }),
    toggleConnector: (id) => dispatch({ type: "toggleConnector", id }),
    toggleResearch: () => dispatch({ type: "toggleResearch" }),
    sendMessage,
    stopMessage,
    retryMessage,
    openSource: (id) => dispatch({ type: "openSource", id }),
    closeSource: () => dispatch({ type: "closeSource" }),
    openArtifact: (id) => dispatch({ type: "openArtifact", id }),
    closeArtifact: () => dispatch({ type: "closeArtifact" }),
    closeFeedback: () => dispatch({ type: "closeFeedback" }),
    appendSSEEvent,
    approveAction: (actionId: string, index?: number) => {
      log.info("action.approve", { actionId, index });
    },
    cancelAction: (actionId: string, index?: number) => {
      log.info("action.cancel", { actionId, index });
    },
    isStreaming: state.streamingMessageId !== null,
    attachments: [],
    removeAttachment: (id: string) => {
      log.info("attachment.remove", { id });
    },
    attachLocalFiles: (files: FileList | File[]) => {
      const list = files instanceof FileList ? Array.from(files) : files;
      log.info("attachment.add", { count: list.length });
    },
    openFeedbackModal: (mid: string, thumb: "up" | "down") => {
      log.info("feedback.open", { mid, thumb });
      dispatch({ type: "openFeedback", id: mid, thumb });
    },
    closeFeedbackModal: () => dispatch({ type: "closeFeedback" }),
    submitFeedback: (
      mid: string,
      payload: { thumb: "up" | "down"; note?: string; reasons?: string[] },
    ) => {
      log.info("feedback.submit", { mid, ...payload });
      dispatch({ type: "closeFeedback" });
    },
    editMessage: (mid: string, text: string) => {
      log.info("message.edit", { mid, textLen: text.length });
    },
    loadChat: (id: string, chat?: unknown) => {
      log.info("chat.load", { id, hasPayload: chat !== undefined });
      dispatch({ type: "openChat", chatId: id, messages: [] });
    },
    startNewChat: async (prompt: string): Promise<string | null> => {
      log.info("chat.start", { promptLen: prompt.length });
      return null;
    },
    citationsById: state.sources,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export default ChatProvider;

export const useChat = (): ChatCtx => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useChat must be used within ChatProvider");
  return v;
};
