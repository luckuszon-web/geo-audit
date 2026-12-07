import { NextRequest, NextResponse } from "next/server";
import { getClient, saveClient } from "@/lib/db";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; recId: string }> }
) {
  const { id, recId } = await params;
  const client = await getClient(id);
  if (!client) return NextResponse.json({ error: "ikke fundet" }, { status: 404 });

  const { status } = await req.json();
  if (!["approved", "dismissed", "pending"].includes(status)) {
    return NextResponse.json({ error: "ugyldig status" }, { status: 400 });
  }

  const rec = client.recommendations.find(r => r.id === recId);
  if (!rec) return NextResponse.json({ error: "anbefaling ikke fundet" }, { status: 404 });

  rec.status = status;
  await saveClient(client);
  return NextResponse.json({ ok: true });
}
