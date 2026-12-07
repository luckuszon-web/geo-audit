import { getDB, saveTokens } from "./db";
import type { GSCQuery } from "./db";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const GSC_API = "https://www.googleapis.com/webmasters/v3/sites";

async function refreshAccessToken(refreshToken: string): Promise<string> {
  const r = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  });
  if (!r.ok) throw new Error("Token-fornyelse fejlede: " + r.status);
  const data = await r.json();
  const tokens = getDB().googleTokens!;
  saveTokens({
    ...tokens,
    access_token: data.access_token,
    expiry: Date.now() + data.expires_in * 1000,
  });
  return data.access_token;
}

async function getAccessToken(): Promise<string> {
  const tokens = getDB().googleTokens;
  if (!tokens) throw new Error("Google Search Console ikke forbundet");
  if (Date.now() < tokens.expiry - 60_000) return tokens.access_token;
  return refreshAccessToken(tokens.refresh_token);
}

export async function listGSCProperties(): Promise<string[]> {
  const token = await getAccessToken();
  const r = await fetch("https://www.googleapis.com/webmasters/v3/sites", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!r.ok) throw new Error("GSC sites-liste fejlede: " + r.status);
  const data = await r.json();
  return (data.siteEntry ?? []).map((s: { siteUrl: string }) => s.siteUrl);
}

export async function fetchGSCQueries(property: string, days = 90): Promise<GSCQuery[]> {
  const token = await getAccessToken();
  const endDate = new Date().toISOString().slice(0, 10);
  const startDate = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

  const r = await fetch(
    `${GSC_API}/${encodeURIComponent(property)}/searchAnalytics/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        startDate,
        endDate,
        dimensions: ["query"],
        rowLimit: 100,
        dataState: "final",
      }),
    }
  );
  if (!r.ok) {
    const err = await r.text();
    throw new Error(`GSC-forespørgsel fejlede (${r.status}): ${err}`);
  }
  const data = await r.json();
  return (data.rows ?? []).map((row: { keys: string[]; clicks: number; impressions: number; ctr: number; position: number }) => ({
    query: row.keys[0],
    clicks: row.clicks,
    impressions: row.impressions,
    ctr: row.ctr,
    position: row.position,
  }));
}

export function detectGSCProperty(url: string, properties: string[]): string | null {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return (
      properties.find(p => p.includes(host)) ??
      properties.find(p => p.replace(/^(https?:\/\/)?(www\.)?/, "").startsWith(host)) ??
      null
    );
  } catch {
    return null;
  }
}

export function getAuthUrl(): string {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: process.env.GOOGLE_REDIRECT_URI!,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/webmasters.readonly https://www.googleapis.com/auth/userinfo.email",
    access_type: "offline",
    prompt: "consent",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

export async function exchangeCode(code: string): Promise<void> {
  const r = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: process.env.GOOGLE_REDIRECT_URI!,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  });
  if (!r.ok) throw new Error("OAuth-udveksling fejlede: " + r.status);
  const data = await r.json();

  let email: string | undefined;
  try {
    const me = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${data.access_token}` },
    });
    if (me.ok) email = (await me.json()).email;
  } catch {}

  saveTokens({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expiry: Date.now() + data.expires_in * 1000,
    email,
  });
}
