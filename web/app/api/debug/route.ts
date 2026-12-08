import { NextResponse } from "next/server";
import { getClients } from "@/lib/db";

export async function GET() {
  const redisUrl = process.env.REDIS_URL ?? "(not set)";
  const redisUrlMasked = redisUrl.length > 10 ? redisUrl.slice(0, 15) + "***" : redisUrl;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI ?? "(not set)";
  const clientId = process.env.GOOGLE_CLIENT_ID ? process.env.GOOGLE_CLIENT_ID.slice(0, 12) + "***" : "(not set)";

  let redis = "untested";
  let redisError = "";
  try {
    await getClients();
    redis = "ok";
  } catch (e) {
    redis = "error";
    redisError = (e as Error).message;
  }

  return NextResponse.json({ redis, redisUrl: redisUrlMasked, redisError, redirectUri, clientId });
}
