import { Redis } from "@upstash/redis";

const kv = new Redis({
  url: (process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL)!,
  token: (process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN)!,
});

export type AuditResult = {
  date: string;
  total: number;
  adgang: number;
  forstaaelse: number;
  citerbarhed: number;
  dybde: number;
  findings: [1 | 2 | 3, string][];
  llmsTxt: boolean;
  analyzedUrls?: string[];
  headings?: string[];
};

export type GSCQuery = {
  query: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

export type Recommendation = {
  id: string;
  query: string;
  impressions: number;
  clicks: number;
  position: number;
  faqQuestion: string;
  faqAnswer: string;
  status: "pending" | "approved" | "dismissed";
  createdAt: string;
};

export type Client = {
  id: string;
  name: string;
  url: string;
  gscProperty: string | null;
  createdAt: string;
  audits: AuditResult[];
  gscData: GSCQuery[] | null;
  gscFetchedAt: string | null;
  recommendations: Recommendation[];
  notes?: string;
};

export type GoogleTokens = {
  access_token: string;
  refresh_token: string;
  expiry: number;
  email?: string;
};

// KV keys
const CLIENTS_KEY = "geo:clients";
const TOKENS_KEY = "geo:tokens";

export async function getClients(): Promise<Client[]> {
  return (await kv.get<Client[]>(CLIENTS_KEY)) ?? [];
}

export async function getClient(id: string): Promise<Client | null> {
  const clients = await getClients();
  return clients.find(c => c.id === id) ?? null;
}

export async function saveClient(client: Client): Promise<void> {
  const clients = await getClients();
  const idx = clients.findIndex(c => c.id === client.id);
  if (idx === -1) clients.push(client);
  else clients[idx] = client;
  await kv.set(CLIENTS_KEY, clients);
}

export async function deleteClient(id: string): Promise<void> {
  const clients = await getClients();
  await kv.set(CLIENTS_KEY, clients.filter(c => c.id !== id));
}

export async function getTokens(): Promise<GoogleTokens | null> {
  return kv.get<GoogleTokens>(TOKENS_KEY);
}

export async function saveTokens(tokens: GoogleTokens): Promise<void> {
  await kv.set(TOKENS_KEY, tokens);
}
