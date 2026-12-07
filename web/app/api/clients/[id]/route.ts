import { NextRequest, NextResponse } from "next/server";
import { getClient, deleteClient, saveClient } from "@/lib/db";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const client = await getClient(id);
  if (!client) return NextResponse.json({ error: "ikke fundet" }, { status: 404 });
  return NextResponse.json(client);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await deleteClient(id);
  return NextResponse.json({ ok: true });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const client = await getClient(id);
  if (!client) return NextResponse.json({ error: "ikke fundet" }, { status: 404 });
  const body = await req.json();
  if (body.gscProperty !== undefined) client.gscProperty = body.gscProperty;
  if (body.notes !== undefined) client.notes = body.notes;
  await saveClient(client);
  return NextResponse.json(client);
}
