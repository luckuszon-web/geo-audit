import { NextRequest } from "next/server";
import { collect } from "@/lib/collect";
import { score } from "@/lib/score";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const { urls }: { urls: string[] } = await req.json();
  if (!Array.isArray(urls) || !urls.length) {
    return Response.json({ error: "urls mangler" }, { status: 400 });
  }

  const valid = urls
    .map(u => u.trim())
    .filter(u => /^https?:\/\//.test(u))
    .slice(0, 10); // maks 10 ad gangen

  const results = await Promise.allSettled(
    valid.map(async (url) => {
      const data = await collect(url);
      return { url, ...score(url, data) };
    })
  );

  const out = results.map((r, i) =>
    r.status === "fulfilled"
      ? r.value
      : { url: valid[i], error: (r.reason as Error).message }
  );

  return Response.json(out);
}
