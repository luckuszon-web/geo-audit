"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

type ClientRow = {
  id: string;
  name: string;
  url: string;
  gscProperty: string | null;
  latestScore: number | null;
  latestAuditDate: string | null;
  pendingRecs: number;
};

function ScoreChip({ score }: { score: number | null }) {
  if (score === null) return <span className="text-slate-400 text-sm">—</span>;
  const color = score >= 70 ? "bg-emerald-100 text-emerald-700" : score >= 40 ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700";
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-semibold ${color}`}>{score}/100</span>;
}

function GSCBanner() {
  const params = useSearchParams();
  const gsc = params.get("gsc");
  if (!gsc) return null;
  if (gsc === "ok") return (
    <div className="mb-4 rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
      ✓ Google Search Console forbundet
    </div>
  );
  return (
    <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
      GSC-forbindelsen fejlede. Prøv igen.
    </div>
  );
}

export default function Home() {
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [gscConnected, setGscConnected] = useState(false);
  const [gscEmail, setGscEmail] = useState("");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [bulkRunning, setBulkRunning] = useState(false);
  const [bulkProgress, setBulkProgress] = useState("");

  async function load() {
    const [cRes, gRes] = await Promise.all([
      fetch("/api/clients").then(r => r.json()),
      fetch("/api/gsc-properties").then(r => r.json()),
    ]);
    setClients(cRes);
    setGscConnected(gRes.connected);
    setGscEmail(gRes.email ?? "");
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function addClient(e: React.FormEvent) {
    e.preventDefault();
    if (!name || !url) return;
    setAdding(true);
    await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, url }),
    });
    setName(""); setUrl("");
    await load();
    setAdding(false);
  }

  async function deleteClient(id: string) {
    if (!confirm("Slet denne klient?")) return;
    await fetch(`/api/clients/${id}`, { method: "DELETE" });
    await load();
  }

  async function bulkAudit() {
    if (!confirm(`Kør GEO audit på alle ${clients.length} klienter?`)) return;
    setBulkRunning(true);
    for (let i = 0; i < clients.length; i++) {
      const c = clients[i];
      setBulkProgress(`${c.name} (${i + 1}/${clients.length})…`);
      await fetch(`/api/clients/${c.id}/audit`, { method: "POST" });
    }
    setBulkProgress("");
    setBulkRunning(false);
    await load();
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto px-4 py-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">GEO Bureau</h1>
            <p className="text-slate-500 text-sm mt-0.5">AI-søgningsoptimering for dine klienter</p>
          </div>
          {gscConnected ? (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm">
              <span className="text-emerald-600 font-medium">✓ GSC forbundet</span>
              {gscEmail && <span className="text-slate-400">{gscEmail}</span>}
            </div>
          ) : (
            <a
              href="/api/auth/google"
              className="rounded-lg bg-white border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 shadow-sm transition-colors flex items-center gap-2"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              Forbind Google Search Console
            </a>
          )}
        </div>

        <Suspense><GSCBanner /></Suspense>

        {/* Klienttabel */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm mb-6 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-semibold text-slate-800">Klienter</h2>
            <div className="flex items-center gap-3">
              {bulkProgress && <span className="text-xs text-slate-400">{bulkProgress}</span>}
              {clients.length > 0 && (
                <button
                  onClick={bulkAudit}
                  disabled={bulkRunning}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 shadow-sm transition-colors disabled:opacity-50"
                >
                  {bulkRunning ? "Opdaterer…" : "Opdater alle"}
                </button>
              )}
              <span className="text-sm text-slate-400">{clients.length} klienter</span>
            </div>
          </div>

          {loading ? (
            <div className="px-5 py-10 text-center text-slate-400 text-sm">Indlæser…</div>
          ) : clients.length === 0 ? (
            <div className="px-5 py-10 text-center text-slate-400 text-sm">Ingen klienter endnu — tilføj én nedenfor</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="text-left px-5 py-3 font-medium text-slate-500">Klient</th>
                  <th className="text-left px-3 py-3 font-medium text-slate-500">URL</th>
                  <th className="text-center px-3 py-3 font-medium text-slate-500">Score</th>
                  <th className="text-center px-3 py-3 font-medium text-slate-500">Anbefalinger</th>
                  <th className="text-left px-3 py-3 font-medium text-slate-500">Sidst analyseret</th>
                  <th className="px-3 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {clients.map(c => (
                  <tr key={c.id} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                    <td className="px-5 py-3.5 font-medium text-slate-800">
                      <Link href={`/client/${c.id}`} className="hover:text-indigo-600 transition-colors">
                        {c.name}
                      </Link>
                    </td>
                    <td className="px-3 py-3.5 text-slate-400 max-w-[180px] truncate">
                      <a href={c.url} target="_blank" rel="noopener" className="hover:text-slate-600 transition-colors">
                        {c.url.replace(/^https?:\/\/(www\.)?/, "")}
                      </a>
                    </td>
                    <td className="px-3 py-3.5 text-center">
                      <ScoreChip score={c.latestScore} />
                    </td>
                    <td className="px-3 py-3.5 text-center">
                      {c.pendingRecs > 0
                        ? <span className="inline-flex items-center rounded-full bg-indigo-100 text-indigo-700 px-2 py-0.5 text-xs font-semibold">{c.pendingRecs} afventer</span>
                        : <span className="text-slate-400 text-xs">—</span>
                      }
                    </td>
                    <td className="px-3 py-3.5 text-slate-400 text-xs">
                      {c.latestAuditDate ? new Date(c.latestAuditDate).toLocaleDateString("da-DK") : "—"}
                    </td>
                    <td className="px-3 py-3.5 text-right">
                      <button
                        onClick={() => deleteClient(c.id)}
                        className="text-slate-300 hover:text-red-400 transition-colors text-xs"
                      >
                        Slet
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Tilføj klient */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5">
          <h2 className="font-semibold text-slate-800 mb-4">Tilføj klient</h2>
          <form onSubmit={addClient} className="flex gap-3">
            <input
              type="text"
              placeholder="Firmanavn"
              value={name}
              onChange={e => setName(e.target.value)}
              className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <input
              type="text"
              placeholder="https://eksempel.dk"
              value={url}
              onChange={e => setUrl(e.target.value)}
              className="flex-[2] border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <button
              type="submit"
              disabled={adding || !name || !url}
              className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white font-medium rounded-lg px-4 py-2 text-sm transition-colors"
            >
              {adding ? "Tilføjer…" : "Tilføj"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
