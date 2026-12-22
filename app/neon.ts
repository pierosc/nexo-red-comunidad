import { fetchWithToken, NeonPostgrestClient } from "@neon/postgrest-js";

export function createNexoClient(dataApiUrl: string, getToken: () => Promise<string | null>) {
  return new NeonPostgrestClient({
    dataApiUrl,
    options: { global: { fetch: fetchWithToken(getToken) } },
  });
}

export type NexoClient = ReturnType<typeof createNexoClient>;
export type CommunityChannelType = "cohort" | "hobby";

export type CommunityMessage = {
  id: string;
  channel_type: CommunityChannelType;
  channel_key: string;
  author_profile_id: string;
  body: string;
  created_at: string;
};

const messageLimit = 600;

export function loadMessages(client: NexoClient, signal: AbortSignal, since?: string) {
  const query = client
    .from("community_messages")
    .select("id, channel_type, channel_key, author_profile_id, body, created_at")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(messageLimit)
    .abortSignal(signal);
  // Incluye el último instante para recibir mensajes que compartan fecha.
  return since ? query.gte("created_at", since) : query;
}

export function mergeMessages(current: CommunityMessage[], incoming: CommunityMessage[]) {
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) byId.set(message.id, message);
  if (byId.size === current.length) return current;
  return [...byId.values()]
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))
    .slice(-messageLimit);
}
