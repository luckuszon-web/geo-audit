import { NextRequest, NextResponse } from "next/server";
import { exchangeCode } from "@/lib/gsc";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const error = req.nextUrl.searchParams.get("error");

  if (error) {
    return NextResponse.redirect(new URL("/?gsc=error", req.url));
  }
  if (!code) {
    return NextResponse.redirect(new URL("/?gsc=missing", req.url));
  }

  try {
    const redirectUri = `${req.nextUrl.origin}/api/auth/callback`;
    await exchangeCode(code, redirectUri);
    return NextResponse.redirect(new URL("/?gsc=ok", req.url));
  } catch (e) {
    const msg = encodeURIComponent((e as Error).message ?? "unknown");
    console.error("OAuth callback fejl:", e);
    return NextResponse.redirect(new URL(`/?gsc=error&detail=${msg}`, req.url));
  }
}
