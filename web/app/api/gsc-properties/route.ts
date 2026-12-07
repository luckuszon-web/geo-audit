import { NextResponse } from "next/server";
import { listGSCProperties } from "@/lib/gsc";
import { getTokens } from "@/lib/db";

export async function GET() {
  const tokens = await getTokens();
  if (!tokens) return NextResponse.json({ connected: false, properties: [] });
  try {
    const properties = await listGSCProperties();
    return NextResponse.json({ connected: true, properties, email: tokens.email });
  } catch (e) {
    return NextResponse.json({ connected: false, error: (e as Error).message, properties: [] });
  }
}
