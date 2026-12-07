import { NextResponse } from "next/server";
import { listGSCProperties } from "@/lib/gsc";
import { getDB } from "@/lib/db";

export async function GET() {
  if (!getDB().googleTokens) {
    return NextResponse.json({ connected: false, properties: [] });
  }
  try {
    const properties = await listGSCProperties();
    return NextResponse.json({ connected: true, properties });
  } catch (e) {
    return NextResponse.json({ connected: false, error: (e as Error).message, properties: [] });
  }
}
