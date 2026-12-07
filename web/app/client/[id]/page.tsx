"use client";
import { useState, useEffect, use } from "react";
import Link from "next/link";
import type { Client, Recommendation } from "@/lib/db";

type AuditRow = Client["audits"][0];

function ScoreBar({ value, max = 25, label }: { value: number; max?: number; label: string }) {
  const pct = Math.round((value / max) * 100);
  const color = pct >= 70 ? "bg-emerald-500" : pct >= 40 ? "bg-amber-400" : "bg-red-400";
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="w-28 text-slate-500 shrink-0">{label}</span>
      <div className="flex-1 bg-slate-100 rounded h-2">
        <div className={`${color} h-2 rounded transition-all`} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-10 text-right font-mono text-slate-700 text-xs">{value}/{max}</span>
    </div>
  );
}

function PrioColor(p: 1 | 2 | 3) {
  return p === 1 ? "text-red-600" : p === 2 ? "text-amber-600" : "text-slate-400";
}

function ActionBtn({
  label, loading, onClick, variant = "default",
}: {
  label: string; loading: boolean; onClick: () => void; variant?: "default" | "primary" | "success";
}) {
  const base = "rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50";
  const styles = {
    default: "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 shadow-sm",
    primary: "bg-indigo-600 text-white hover:bg-indigo-700",
    success: "bg-emerald-600 text-white hover:bg-emerald-700",
  };
  return (
    <button onClick={onClick} disabled={loading} className={`${base} ${styles[variant]}`}>
      {loading ? "Arbejder…" : label}
    </button>
  );
}

function RecCard({ rec, clientId, onUpdate }: { rec: Recommendation; clientId: string; onUpdate: () => void }) {
  const [updating, setUpdating] = useState(false);
  const [copied, setCopied] = useState(false);

  async function update(status: "approved" | "dismissed") {
    setUpdating(true);
    await fetch(`/api/clients/${clientId}/recommendations/${rec.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    onUpdate();
    setUpdating(false);
  }

  function copyFAQ() {
    const text = `**${rec.faqQuestion}**\n\n${rec.faqAnswer}`;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  const borderColor = rec.status === "approved"
    ? "border-emerald-200 bg-emerald-50"
    : rec.status === "dismissed"
    ? "border-slate-100 bg-slate-50 opacity-60"
    : "border-slate-200 bg-white";

  return (
    <div className={`rounded-xl border p-4 ${borderColor}`}>
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-mono text-slate-400">"{rec.query}"</span>
            <span className="text-xs text-slate-400">{rec.impressions} visn/md</span>
            <span className="text-xs text-slate-400">pos. {Math.round(rec.position)}</span>
          </div>
          <p className="font-semibold text-slate-800 text-sm">{rec.faqQuestion}</p>
        </div>
        {rec.status === "pending" && (
          <div className="flex gap-2 shrink-0">
            <button
              onClick={() => update("approved")}
              disabled={updating}
              className="rounded-lg bg-emerald-600 text-white px-3 py-1.5 text-xs font-medium hover:bg-emerald-700 transition-colors disabled:opacity-50"
            >
              Godkend
            </button>
            <button
              onClick={() => update("dismissed")}
              disabled={updating}
              className="rounded-lg border border-slate-200 text-slate-500 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 transition-colors disabled:opacity-50"
            >
              Afvis
            </button>
          </div>
        )}
        {rec.status === "approved" && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={copyFAQ}
              className="rounded-lg border border-slate-200 text-slate-500 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 transition-colors"
            >
              {copied ? "Kopieret ✓" : "Kopier"}
            </button>
            <span className="text-xs text-emerald-600 font-medium">✓ Godkendt</span>
          </div>
        )}
        {rec.status === "dismissed" && (
          <span className="text-xs text-slate-400 shrink-0">Afvist</span>
        )}
      </div>
      <p className="text-sm text-slate-600 leading-relaxed bg-white/60 rounded-lg p-3 mt-2">
        {rec.faqAnswer}
      </p>
    </div>
  );
}

type CompetitorResult = {
  client: { name: string; url: string; total: number; adgang: number; forstaaelse: number; citerbarhed: number; dybde: number; llmsTxt: boolean };
  competitor: { url: string; total: number; adgang: number; forstaaelse: number; citerbarhed: number; dybde: number; llmsTxt: boolean; findings: [1|2|3, string][] };
};

function Sparkline({ scores }: { scores: number[] }) {
  if (scores.length < 2) return null;
  const w = 120, h = 32, pad = 4;
  const min = Math.min(...scores), max = Math.max(...scores);
  const range = max - min || 1;
  const pts = scores.map((s, i) => {
    const x = pad + (i / (scores.length - 1)) * (w - pad * 2);
    const y = h - pad - ((s - min) / range) * (h - pad * 2);
    return `${x},${y}`;
  }).join(" ");
  const last = scores.at(-1)!;
  const color = last >= 70 ? "#10b981" : last >= 40 ? "#f59e0b" : "#ef4444";
  return (
    <svg width={w} height={h} className="overflow-visible">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {scores.map((s, i) => {
        const x = pad + (i / (scores.length - 1)) * (w - pad * 2);
        const y = h - pad - ((s - min) / range) * (h - pad * 2);
        return <circle key={i} cx={x} cy={y} r="2.5" fill={color} />;
      })}
    </svg>
  );
}

export default function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [client, setClient] = useState<Client | null>(null);
  const [loading, setLoading] = useState(true);
  const [auditRunning, setAuditRunning] = useState(false);
  const [gscRunning, setGscRunning] = useState(false);
  const [genRunning, setGenRunning] = useState(false);
  const [llmsRunning, setLlmsRunning] = useState(false);
  const [llmsTxt, setLlmsTxt] = useState<string | null>(null);
  const [llmsCopied, setLlmsCopied] = useState(false);
  const [competitorUrl, setCompetitorUrl] = useState("");
  const [compRunning, setCompRunning] = useState(false);
  const [compResult, setCompResult] = useState<CompetitorResult | null>(null);
  const [planRunning, setPlanRunning] = useState(false);
  const [actionPlan, setActionPlan] = useState<string | null>(null);
  const [schemaRunning, setSchemaRunning] = useState(false);
  const [schemaHtml, setSchemaHtml] = useState<string | null>(null);
  const [schemaCopied, setSchemaCopied] = useState(false);
  const [notes, setNotes] = useState("");
  const [notesSaving, setNotesSaving] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function load() {
    const r = await fetch(`/api/clients/${id}`);
    if (!r.ok) return;
    const data = await r.json();
    setClient(data);
    setNotes(data.notes ?? "");
    setLoading(false);
  }

  useEffect(() => { load(); }, [id]);

  function flash(type: "ok" | "err", text: string) {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 4000);
  }

  async function runAudit() {
    setAuditRunning(true);
    const r = await fetch(`/api/clients/${id}/audit`, { method: "POST" });
    const data = await r.json();
    if (data.ok) { flash("ok", "Audit gennemført — score: " + data.audit.total + "/100"); await load(); }
    else flash("err", data.error ?? "Audit fejlede");
    setAuditRunning(false);
  }

  async function fetchGSC() {
    setGscRunning(true);
    const r = await fetch(`/api/clients/${id}/gsc`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    const data = await r.json();
    if (data.ok) { flash("ok", data.queries + " søgetermer hentet fra GSC"); await load(); }
    else flash("err", data.error ?? "GSC-hentning fejlede");
    setGscRunning(false);
  }

  async function generateFAQs() {
    setGenRunning(true);
    const r = await fetch(`/api/clients/${id}/generate`, { method: "POST" });
    const data = await r.json();
    if (data.ok) { flash("ok", data.message ?? data.generated + " FAQ-forslag genereret"); await load(); }
    else flash("err", data.error ?? "Generering fejlede");
    setGenRunning(false);
  }

  async function generateActionPlan() {
    setPlanRunning(true);
    setActionPlan(null);
    const r = await fetch(`/api/clients/${id}/action-plan`, { method: "POST" });
    const data = await r.json();
    if (data.ok) setActionPlan(data.plan);
    else flash("err", data.error ?? "Handlingsplan fejlede");
    setPlanRunning(false);
  }

  async function generateSchema() {
    setSchemaRunning(true);
    setSchemaHtml(null);
    const r = await fetch(`/api/clients/${id}/schema`, { method: "POST" });
    const data = await r.json();
    if (data.ok) setSchemaHtml(data.html);
    else flash("err", data.error ?? "Schema generering fejlede");
    setSchemaRunning(false);
  }

  async function saveNotes() {
    setNotesSaving(true);
    await fetch(`/api/clients/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notes }),
    });
    setNotesSaving(false);
    setNotesSaved(true);
    setTimeout(() => setNotesSaved(false), 2000);
  }

  async function generateLlmsTxt() {
    setLlmsRunning(true);
    setLlmsTxt(null);
    const r = await fetch(`/api/clients/${id}/llms-txt`, { method: "POST" });
    const data = await r.json();
    if (data.ok) setLlmsTxt(data.content);
    else flash("err", data.error ?? "llms.txt generering fejlede");
    setLlmsRunning(false);
  }

  async function runCompetitor(e: React.FormEvent) {
    e.preventDefault();
    if (!competitorUrl) return;
    setCompRunning(true);
    setCompResult(null);
    const r = await fetch(`/api/clients/${id}/competitor`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ competitorUrl }),
    });
    const data = await r.json();
    if (data.ok) setCompResult(data);
    else flash("err", data.error ?? "Konkurrentanalyse fejlede");
    setCompRunning(false);
  }

  async function updateRec() { await load(); }

  if (loading) return <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-400">Indlæser…</div>;
  if (!client) return <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-400">Klient ikke fundet</div>;

  const latestAudit: AuditRow | undefined = client.audits.at(-1);
  const pendingRecs = client.recommendations.filter(r => r.status === "pending");
  const approvedRecs = client.recommendations.filter(r => r.status === "approved");
  const dismissedRecs = client.recommendations.filter(r => r.status === "dismissed");

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto px-4 py-10">
        {/* Header */}
        <div className="flex items-start justify-between mb-6">
          <div>
            <Link href="/" className="text-sm text-slate-400 hover:text-slate-600 transition-colors mb-1 inline-block">← Klienter</Link>
            <h1 className="text-2xl font-bold text-slate-900">{client.name}</h1>
            <a href={client.url} target="_blank" rel="noopener" className="text-sm text-slate-400 hover:text-indigo-600 transition-colors">
              {client.url}
            </a>
          </div>
          <div className="flex gap-2 flex-wrap justify-end">
            <ActionBtn label="Kør GEO audit" loading={auditRunning} onClick={runAudit} />
            <ActionBtn label="Hent GSC-data" loading={gscRunning} onClick={fetchGSC} />
            <ActionBtn
              label={`Generer FAQ-forslag${client.gscData ? " (" + client.gscData.length + " søgetermer)" : ""}`}
              loading={genRunning}
              onClick={generateFAQs}
              variant="primary"
            />
            <ActionBtn label="Generer llms.txt" loading={llmsRunning} onClick={generateLlmsTxt} variant="success" />
            <ActionBtn label="Handlingsplan" loading={planRunning} onClick={generateActionPlan} />
            <ActionBtn label="Schema markup" loading={schemaRunning} onClick={generateSchema} />
          </div>
        </div>

        {/* Flash message */}
        {msg && (
          <div className={`mb-4 rounded-lg px-4 py-3 text-sm ${msg.type === "ok" ? "bg-emerald-50 border border-emerald-200 text-emerald-700" : "bg-red-50 border border-red-200 text-red-700"}`}>
            {msg.text}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Seneste audit */}
          <div className="lg:col-span-1 space-y-5">
            {latestAudit ? (
              <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-semibold text-slate-800">GEO Score</h2>
                  <span className="text-xs text-slate-400">{new Date(latestAudit.date).toLocaleDateString("da-DK")}</span>
                </div>
                <div className={`text-5xl font-bold mb-4 tabular-nums ${latestAudit.total >= 70 ? "text-emerald-600" : latestAudit.total >= 40 ? "text-amber-600" : "text-red-600"}`}>
                  {latestAudit.total}<span className="text-lg font-normal text-slate-400">/100</span>
                </div>
                <div className="space-y-2">
                  <ScoreBar value={latestAudit.adgang} label="Adgang" />
                  <ScoreBar value={latestAudit.forstaaelse} label="Forståelse" />
                  <ScoreBar value={latestAudit.citerbarhed} label="Citerbarhed" />
                  <ScoreBar value={latestAudit.dybde} label="Dybde" />
                </div>
                {latestAudit.llmsTxt && <p className="text-xs text-emerald-600 mt-3">✓ llms.txt fundet</p>}

                {latestAudit.findings.length > 0 && (
                  <div className="mt-4 border-t border-slate-100 pt-4">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">Fund</p>
                    <ul className="space-y-2">
                      {latestAudit.findings.map((f, i) => (
                        <li key={i} className="flex gap-2 text-xs">
                          <span className={`font-bold shrink-0 ${PrioColor(f[0] as 1|2|3)}`}>P{f[0]}</span>
                          <span className="text-slate-600">{f[1]}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 text-center text-slate-400 text-sm">
                Ingen audit endnu — klik "Kør GEO audit"
              </div>
            )}

            {/* Score-historik */}
            {client.audits.length > 1 && (
              <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-semibold text-slate-800">Historik</h2>
                  <Sparkline scores={client.audits.map(a => a.total)} />
                </div>
                <div className="space-y-1">
                  {[...client.audits].reverse().map((a, i, arr) => {
                    const prev = arr[i + 1];
                    const delta = prev ? a.total - prev.total : null;
                    return (
                      <div key={i} className="flex items-center justify-between text-sm">
                        <span className="text-slate-400 text-xs">{new Date(a.date).toLocaleDateString("da-DK")}</span>
                        <div className="flex items-center gap-2">
                          {delta !== null && (
                            <span className={`text-xs font-mono ${delta > 0 ? "text-emerald-500" : delta < 0 ? "text-red-400" : "text-slate-300"}`}>
                              {delta > 0 ? `+${delta}` : delta}
                            </span>
                          )}
                          <span className={`font-semibold ${a.total >= 70 ? "text-emerald-600" : a.total >= 40 ? "text-amber-600" : "text-red-600"}`}>{a.total}/100</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

            {/* Bureau-noter */}
            <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5">
              <div className="flex items-center justify-between mb-2">
                <h2 className="font-semibold text-slate-800 text-sm">Bureau-noter</h2>
                <button
                  onClick={saveNotes}
                  disabled={notesSaving}
                  className="text-xs text-slate-400 hover:text-indigo-600 transition-colors disabled:opacity-50"
                >
                  {notesSaved ? "Gemt ✓" : notesSaving ? "Gemmer…" : "Gem"}
                </button>
              </div>
              <textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                onBlur={saveNotes}
                placeholder="Interne noter om klienten…"
                rows={4}
                className="w-full text-xs text-slate-600 border border-slate-100 rounded-lg p-3 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-300 bg-slate-50"
              />
            </div>

          {/* Højre kolonne */}
          <div className="lg:col-span-2 space-y-5">
            {/* GSC søgetermer */}
            {client.gscData && client.gscData.length > 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                  <h2 className="font-semibold text-slate-800">Top GSC-søgetermer</h2>
                  <div className="flex items-center gap-3">
                    {client.gscProperty && <span className="text-xs text-slate-400 truncate max-w-[200px]">{client.gscProperty}</span>}
                    <span className="text-xs text-slate-400">{client.gscFetchedAt ? new Date(client.gscFetchedAt).toLocaleDateString("da-DK") : ""}</span>
                  </div>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-50">
                      <th className="text-left px-5 py-2.5 text-xs font-medium text-slate-400">Søgeterm</th>
                      <th className="text-right px-3 py-2.5 text-xs font-medium text-slate-400">Visn.</th>
                      <th className="text-right px-3 py-2.5 text-xs font-medium text-slate-400">Kliks</th>
                      <th className="text-right px-4 py-2.5 text-xs font-medium text-slate-400">Pos.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {client.gscData.slice(0, 15).map((q, i) => (
                      <tr key={i} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                        <td className="px-5 py-2.5 text-slate-700">{q.query}</td>
                        <td className="px-3 py-2.5 text-right text-slate-500 font-mono text-xs">{q.impressions}</td>
                        <td className="px-3 py-2.5 text-right text-slate-500 font-mono text-xs">{q.clicks}</td>
                        <td className="px-4 py-2.5 text-right">
                          <span className={`text-xs font-mono ${q.position <= 5 ? "text-emerald-600" : q.position <= 15 ? "text-amber-600" : "text-red-500"}`}>
                            {q.position.toFixed(1)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 text-center text-slate-400 text-sm">
                Ingen GSC-data — forbind Google Search Console og klik "Hent GSC-data"
              </div>
            )}

            {/* FAQ-anbefalinger */}
            <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-slate-800">FAQ-anbefalinger</h2>
                <div className="flex items-center gap-2">
                  {pendingRecs.length > 0 && (
                    <span className="bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-full px-2.5 py-0.5">{pendingRecs.length} afventer</span>
                  )}
                </div>
              </div>

              {client.recommendations.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-4">
                  Ingen anbefalinger endnu — hent GSC-data og klik "Generer FAQ-forslag"
                </p>
              ) : (
                <div className="space-y-3">
                  {pendingRecs.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">Afventer godkendelse</p>
                      <div className="space-y-3">
                        {pendingRecs.map(r => (
                          <RecCard key={r.id} rec={{ ...r }} clientId={id} onUpdate={updateRec} />
                        ))}
                      </div>
                    </div>
                  )}
                  {approvedRecs.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2 mt-4">Godkendt</p>
                      <div className="space-y-3">
                        {approvedRecs.map(r => (
                          <RecCard key={r.id} rec={{ ...r }} clientId={id} onUpdate={updateRec} />
                        ))}
                      </div>
                    </div>
                  )}
                  {dismissedRecs.length > 0 && (
                    <details className="mt-4">
                      <summary className="text-xs font-semibold text-slate-400 uppercase tracking-wide cursor-pointer mb-2">
                        Afviste ({dismissedRecs.length})
                      </summary>
                      <div className="space-y-3 mt-2">
                        {dismissedRecs.map(r => (
                          <RecCard key={r.id} rec={{ ...r }} clientId={id} onUpdate={updateRec} />
                        ))}
                      </div>
                    </details>
                  )}
                </div>
              )}
            </div>
            {/* Handlingsplan */}
            {actionPlan && (
              <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5">
                <h2 className="font-semibold text-slate-800 mb-3">Handlingsplan</h2>
                <div className="prose prose-sm max-w-none text-slate-600 space-y-3">
                  {actionPlan.split(/\n(?=##)/).map((section, i) => {
                    const lines = section.trim().split("\n");
                    const heading = lines[0].replace(/^##\s*/, "");
                    const body = lines.slice(1).join("\n").trim();
                    const color = i === 0 ? "border-red-200 bg-red-50" : i === 1 ? "border-amber-200 bg-amber-50" : "border-slate-200 bg-slate-50";
                    return (
                      <div key={i} className={`rounded-lg border p-4 ${color}`}>
                        <p className="font-semibold text-slate-800 mb-2 text-sm">{heading}</p>
                        <div className="text-xs text-slate-600 whitespace-pre-wrap leading-relaxed">{body}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Schema markup */}
            {schemaHtml && (
              <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-semibold text-slate-800">Schema markup (JSON-LD)</h2>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(schemaHtml);
                      setSchemaCopied(true);
                      setTimeout(() => setSchemaCopied(false), 2000);
                    }}
                    className="rounded-lg border border-slate-200 text-slate-500 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 transition-colors"
                  >
                    {schemaCopied ? "Kopieret ✓" : "Kopier"}
                  </button>
                </div>
                <pre className="text-xs text-slate-600 bg-slate-50 rounded-lg p-4 whitespace-pre-wrap font-mono leading-relaxed overflow-auto max-h-80">
                  {schemaHtml}
                </pre>
                <p className="text-xs text-slate-400 mt-2">Indsæt i {"<head>"} på alle sider. Udfyld felter markeret med INDSÆT.</p>
              </div>
            )}

            {/* llms.txt generator */}
            {llmsTxt && (
              <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-semibold text-slate-800">llms.txt udkast</h2>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(llmsTxt);
                      setLlmsCopied(true);
                      setTimeout(() => setLlmsCopied(false), 2000);
                    }}
                    className="rounded-lg border border-slate-200 text-slate-500 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 transition-colors"
                  >
                    {llmsCopied ? "Kopieret ✓" : "Kopier"}
                  </button>
                </div>
                <pre className="text-xs text-slate-600 bg-slate-50 rounded-lg p-4 whitespace-pre-wrap font-mono leading-relaxed overflow-auto max-h-80">
                  {llmsTxt}
                </pre>
                <p className="text-xs text-slate-400 mt-2">Upload til <span className="font-mono">{client.url}/llms.txt</span></p>
              </div>
            )}

            {/* Konkurrent-analyse */}
            <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5">
              <h2 className="font-semibold text-slate-800 mb-3">Sammenlign med konkurrent</h2>
              <form onSubmit={runCompetitor} className="flex gap-2 mb-4">
                <input
                  type="text"
                  placeholder="https://konkurrent.dk"
                  value={competitorUrl}
                  onChange={e => setCompetitorUrl(e.target.value)}
                  className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
                <button
                  type="submit"
                  disabled={compRunning || !competitorUrl || !client.audits.length}
                  className="bg-slate-800 hover:bg-slate-900 disabled:bg-slate-300 text-white font-medium rounded-lg px-4 py-2 text-sm transition-colors whitespace-nowrap"
                >
                  {compRunning ? "Analyserer…" : "Analyser"}
                </button>
              </form>

              {compResult && (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-100">
                        <th className="text-left py-2 text-xs font-medium text-slate-400">Kategori</th>
                        <th className="text-center py-2 text-xs font-medium text-indigo-600">{compResult.client.name}</th>
                        <th className="text-center py-2 text-xs font-medium text-slate-500 max-w-[120px] truncate">{compResult.competitor.url.replace(/^https?:\/\/(www\.)?/, "")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        ["Total GEO score", compResult.client.total, compResult.competitor.total, 100],
                        ["Adgang", compResult.client.adgang, compResult.competitor.adgang, 25],
                        ["Forståelse", compResult.client.forstaaelse, compResult.competitor.forstaaelse, 25],
                        ["Citerbarhed", compResult.client.citerbarhed, compResult.competitor.citerbarhed, 25],
                        ["Dybde", compResult.client.dybde, compResult.competitor.dybde, 25],
                      ].map(([label, cv, compv, max]) => (
                        <tr key={label as string} className="border-b border-slate-50">
                          <td className="py-2.5 text-slate-500 text-xs">{label as string}</td>
                          <td className="py-2.5 text-center">
                            <span className={`font-semibold ${(cv as number) > (compv as number) ? "text-emerald-600" : (cv as number) < (compv as number) ? "text-red-500" : "text-slate-600"}`}>
                              {cv as number}/{max as number}
                            </span>
                          </td>
                          <td className="py-2.5 text-center">
                            <span className={`font-semibold ${(compv as number) > (cv as number) ? "text-emerald-600" : (compv as number) < (cv as number) ? "text-red-500" : "text-slate-600"}`}>
                              {compv as number}/{max as number}
                            </span>
                          </td>
                        </tr>
                      ))}
                      <tr className="border-b border-slate-50">
                        <td className="py-2.5 text-slate-500 text-xs">llms.txt</td>
                        <td className="py-2.5 text-center text-xs">{compResult.client.llmsTxt ? "✓" : "—"}</td>
                        <td className="py-2.5 text-center text-xs">{compResult.competitor.llmsTxt ? "✓" : "—"}</td>
                      </tr>
                    </tbody>
                  </table>
                  {compResult.competitor.findings.length > 0 && (
                    <details className="mt-3">
                      <summary className="text-xs text-slate-400 cursor-pointer">Konkurrentens svagheder ({compResult.competitor.findings.length})</summary>
                      <ul className="mt-2 space-y-1">
                        {compResult.competitor.findings.slice(0, 5).map((f, i) => (
                          <li key={i} className="text-xs text-slate-500 flex gap-2">
                            <span className={`font-bold shrink-0 ${f[0] === 1 ? "text-red-500" : f[0] === 2 ? "text-amber-500" : "text-slate-400"}`}>P{f[0]}</span>
                            {f[1]}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              )}
              {!client.audits.length && (
                <p className="text-xs text-slate-400">Kør en GEO audit på klienten først</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
