import { NextRequest, NextResponse } from "next/server";
import { getClient, deleteClient, saveClient } from "@/lib/db";

export function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return params.then(({ id }) => {
    const client = getClient(id);
    if (!client) return NextResponse.json({ error: "ikke fundet" }, { status: 404 });
    return NextResponse.json(client);
  });
}

export function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return params.then(({ id }) => {
    deleteClient(id);
    return NextResponse.json({ ok: true });
  });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const client = getClient(id);
  if (!client) return NextResponse.json({ error: "ikke fundet" }, { status: 404 });
  const body = await req.json();
  if (body.gscProperty !== undefined) client.gscProperty = body.gscProperty;
  saveClient(client);
  return NextResponse.json(client);
}
