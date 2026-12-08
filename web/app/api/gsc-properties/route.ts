import { NextResponse } from "next/server";
import { listGSCProperties } from "@/lib/gsc";
import { getTokens } from "@/lib/db";

export async function GET() {
  try {
    const tokens = await getTokens();
    if (!tokens) return NextResponse.json({ connected: false, properties: [] });
    const properties = await listGSCProperties();
    return NextResponse.json({ connected: true, properties, email: tokens.email });
  } catch (e) {
    console.error("gsc-properties fejl:", e);
    return NextResponse.json({ connected: false, error: (e as Error).message, properties: [] });
  }
}
