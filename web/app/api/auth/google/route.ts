import { NextResponse } from "next/server";
import { getAuthUrl } from "@/lib/gsc";

export function GET() {
  return NextResponse.redirect(getAuthUrl());
}
