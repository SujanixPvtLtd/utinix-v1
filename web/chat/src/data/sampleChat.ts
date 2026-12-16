export interface SampleChatPayload {
  id: string;
  title: string;
  when: string;
  messages: unknown[];
}

export const sampleChatPayload: SampleChatPayload = {
  id: "c_feeder",
  title: "Urban feeder complaints — Ward 12",
  when: "today",
  messages: [],
};
