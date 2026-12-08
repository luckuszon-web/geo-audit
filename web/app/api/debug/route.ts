import { NextResponse } from "next/server";
import { getClients } from "@/lib/db";

export async function GET() {
  const url = process.env.REDIS_URL ?? "(not set)";
  const urlMasked = url.length > 10 ? url.slice(0, 15) + "***" : url;

  try {
    await getClients();
    return NextResponse.json({ redis: "ok", url: urlMasked });
  } catch (e) {
    return NextResponse.json({ redis: "error", url: urlMasked, error: (e as Error).message }, { status: 500 });
  }
}
