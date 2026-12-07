import fs from "fs";
import path from "path";

const DB_PATH = path.join(process.cwd(), "data", "db.json");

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
};

export type DB = {
  clients: Client[];
  googleTokens: {
    access_token: string;
    refresh_token: string;
    expiry: number;
    email?: string;
  } | null;
};

function read(): DB {
  try {
    return JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
  } catch {
    return { clients: [], googleTokens: null };
  }
}

function write(db: DB) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

export function getDB(): DB { return read(); }

export function getClient(id: string): Client | null {
  return read().clients.find(c => c.id === id) ?? null;
}

export function saveClient(client: Client) {
  const db = read();
  const idx = db.clients.findIndex(c => c.id === client.id);
  if (idx === -1) db.clients.push(client);
  else db.clients[idx] = client;
  write(db);
}

export function deleteClient(id: string) {
  const db = read();
  db.clients = db.clients.filter(c => c.id !== id);
  write(db);
}

export function saveTokens(tokens: DB["googleTokens"]) {
  const db = read();
  db.googleTokens = tokens;
  write(db);
}
