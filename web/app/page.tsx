"use client";
import { useState } from "react";

type Finding = [1 | 2 | 3, string];
type Result = {
  url: string; site?: string; total?: number;
  adgang?: number; forstaaelse?: number; citerbarhed?: number; dybde?: number;
  findings?: Finding[]; llmsTxt?: boolean; error?: string;
};

const PRIO_COLOR = ["", "text-red-600", "text-amber-600", "text-slate-500"];
const PRIO_LABEL = ["", "P1", "P2", "P3"];

function ScoreBar({ value, max = 25, label }: { value: number; max?: number; label: string }) {
  const pct = Math.round((value / max) * 100);
  const color = pct >= 70 ? "bg-emerald-500" : pct >= 40 ? "bg-amber-400" : "bg-red-400";
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="w-28 text-slate-600 shrink-0">{label}</span>
      <div className="flex-1 bg-slate-100 rounded h-2.5">
        <div className={`${color} h-2.5 rounded`} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-10 text-right font-mono text-slate-700">{value}/{max}</span>
    </div>
  );
}

function ResultCard({ r }: { r: Result }) {
  if (r.error) return (
    <div className="border border-red-200 rounded-xl p-4 bg-red-50">
      <p className="font-medium text-red-700">{r.url}</p>
      <p className="text-sm text-red-500 mt-1">{r.error}</p>
    </div>
  );
  const pct = r.total!;
  const totalColor = pct >= 70 ? "text-emerald-600" : pct >= 40 ? "text-amber-600" : "text-red-600";
  return (
    <div className="border border-slate-200 rounded-xl p-5 bg-white shadow-sm">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <p className="font-semibold text-slate-800">{r.site}</p>
          <p className="text-xs text-slate-400 truncate max-w-xs">{r.url}</p>
        </div>
        <span className={`text-3xl font-bold tabular-nums ${totalColor}`}>{r.total}<span className="text-base font-normal text-slate-400">/100</span></span>
      </div>
      <div className="space-y-1.5 mb-4">
        <ScoreBar value={r.adgang!} label="Adgang" />
        <ScoreBar value={r.forstaaelse!} label="Forståelse" />
        <ScoreBar value={r.citerbarhed!} label="Citerbarhed" />
        <ScoreBar value={r.dybde!} label="Dybde" />
      </div>
      {r.llmsTxt && <p className="text-xs text-emerald-600 mb-2">✓ llms.txt fundet</p>}
      {!!r.findings?.length && (
        <ul className="space-y-1">
          {r.findings.map(([p, t], i) => (
            <li key={i} className="text-sm flex gap-2">
              <span className={`font-mono font-bold shrink-0 ${PRIO_COLOR[p]}`}>{PRIO_LABEL[p]}</span>
              <span className="text-slate-700">{t}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Home() {
  const [input, setInput] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    const urls = input.split(/\n|,/).map(u => u.trim()).filter(u => /^https?:\/\//.test(u));
    if (!urls.length) { setError("Indtast mindst én URL (starter med https://)"); return; }
    setError(""); setLoading(true); setResults([]);
    try {
      const res = await fetch("/api/audit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ urls }) });
      setResults(await res.json());
    } catch {
      setError("Noget gik galt – prøv igen");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 py-12 px-4">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-2xl font-bold text-slate-900 mb-1">GEO Audit</h1>
        <p className="text-slate-500 text-sm mb-6">Analysér AI-crawler-synlighed for én eller flere websites</p>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm mb-6">
          <label className="block text-sm font-medium text-slate-700 mb-2">URL'er (én per linje)</label>
          <textarea
            className="w-full border border-slate-200 rounded-lg p-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-400 resize-none"
            rows={5}
            placeholder={"https://eksempel.dk\nhttps://andenside.dk"}
            value={input}
            onChange={e => setInput(e.target.value)}
          />
          {error && <p className="text-red-500 text-sm mt-1">{error}</p>}
          <button
            onClick={run}
            disabled={loading}
            className="mt-3 w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white font-medium rounded-lg py-2.5 text-sm transition-colors"
          >
            {loading ? "Analyserer…" : "Kør audit"}
          </button>
        </div>

        {!!results.length && (
          <div className="space-y-4">
            {results.map((r, i) => <ResultCard key={i} r={r} />)}
          </div>
        )}
      </div>
    </main>
  );
}
