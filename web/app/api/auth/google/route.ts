import { NextRequest, NextResponse } from "next/server";
import { getAuthUrl } from "@/lib/gsc";

export function GET(req: NextRequest) {
  return NextResponse.redirect(getAuthUrl(req.nextUrl.origin));
}
