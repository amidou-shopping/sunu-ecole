"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const api = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

type Grade = { subject: string; evaluation: string; score: string; max_score: string; period: string };
type Absence = { date: string; reason: string; is_justified: boolean };
type Receipt = { id: string; number: string; amount: string; payment_date: string };
type Child = {
  id: string;
  registration_number: string;
  first_name: string;
  last_name: string;
  school: string;
  relationship: string;
  grades_count: number;
  absences_count: number;
  fees_due: number | string;
  paid: number | string;
  recent_grades: Grade[];
  recent_absences: Absence[];
  receipts: Receipt[];
};

export default function ParentPage() {
  const [children, setChildren] = useState<Child[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("samaecole_access");
    if (!token) {
      window.location.href = "/connexion";
      return;
    }
    fetch(`${api}/parent/dashboard/`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data?.detail || "Acc?s refus?.");
        return data;
      })
      .then((data) => setChildren(data.children ?? []))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  function logout() {
    localStorage.removeItem("samaecole_access");
    localStorage.removeItem("samaecole_refresh");
    localStorage.removeItem("samaecole_role");
    window.location.href = "/connexion";
  }

  async function download(path: string, filename: string) {
    const token = localStorage.getItem("samaecole_access");
    if (!token) return;
    const r = await fetch(`${api}${path}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) {
      setError("T?l?chargement impossible.");
      return;
    }
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="min-h-screen bg-[#f5f7fb]">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-3 text-lg font-bold"><span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-700 text-white">S</span>Sama?cole</Link>
          <button onClick={logout} className="rounded-lg border px-4 py-2 text-sm font-medium text-slate-600">D?connexion</button>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-6 py-8">
        <h1 className="text-3xl font-bold">Espace parent</h1>
        <p className="mt-2 text-slate-500">Suivi scolaire et financier de vos enfants.</p>

        {error && <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
        {loading && <p className="mt-8 text-slate-500">Chargement...</p>}

        {!loading && !error && children.length === 0 && (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500">
            Aucun enfant rattach? ? ce compte pour le moment. Contactez l'?tablissement pour v?rifi??er le rattachement.
          </div>
        )}

        <div className="mt-8 grid gap-6">
          {children.map((child) => {
            const due = Number(child.fees_due || 0);
            const paid = Number(child.paid || 0);
            const balance = due - paid;
            return (
              <article key={child.id} className="rounded-2xl border border-slate-200 bg-white p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">{child.school}</p>
                    <h2 className="mt-1 text-xl font-bold">{child.first_name} {child.last_name}</h2>
                    <p className="text-sm text-slate-500">Matricule : {child.registration_number} ? Lien : {child.relationship}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${balance <= 0 ? "bg-emerald-50 text-emerald-700" : "bg-orange-50 text-orange-700"}`}>
                      {balance <= 0 ? "? jour" : `Reste : ${balance.toLocaleString("fr-FR")} FCFA`}
                    </span>
                    <button onClick={() => download(`/parent/students/${child.id}/report-card/pdf/`, `bulletin-${child.registration_number}.pdf`)} className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white">Bulletin PDF</button>
                  </div>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-4">
                  <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Notes saisies</p><p className="mt-1 text-2xl font-bold">{child.grades_count}</p></div>
                  <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Absences non justifi?es</p><p className="mt-1 text-2xl font-bold">{child.absences_count}</p></div>
                  <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Total d?</p><p className="mt-1 text-lg font-bold">{due.toLocaleString("fr-FR")} <span className="text-xs font-normal text-slate-500">FCFA</span></p></div>
                  <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Total pay?</p><p className="mt-1 text-lg font-bold text-emerald-700">{paid.toLocaleString("fr-FR")} <span className="text-xs font-normal text-slate-500">FCFA</span></p></div>
                </div>

                <div className="mt-6 grid gap-5 lg:grid-cols-3">
                  <section className="rounded-xl border border-slate-100 p-4">
                    <h3 className="font-semibold">Derni?res notes</h3>
                    <div className="mt-3 space-y-2 text-sm">
                      {child.recent_grades.length === 0 && <p className="text-slate-500">Aucune note disponible.</p>}
                      {child.recent_grades.map((g, i) => (
                        <div key={i} className="flex items-center justify-between gap-3 border-b border-slate-50 pb-2 last:border-0">
                          <div><p className="font-medium text-slate-800">{g.subject}</p><p className="text-xs text-slate-500">{g.evaluation} ? {g.period}</p></div>
                          <span className="rounded-md bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">{g.score}/{g.max_score}</span>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="rounded-xl border border-slate-100 p-4">
                    <h3 className="font-semibold">Absences r?centes</h3>
                    <div className="mt-3 space-y-2 text-sm">
                      {child.recent_absences.length === 0 && <p className="text-slate-500">Aucune absence enregistr?e.</p>}
                      {child.recent_absences.map((a, i) => (
                        <div key={i} className="flex items-center justify-between gap-3 border-b border-slate-50 pb-2 last:border-0">
                          <div><p className="font-medium text-slate-800">{a.date}</p><p className="text-xs text-slate-500">{a.reason || "Motif non renseign?"}</p></div>
                          <span className={`rounded-md px-2 py-1 text-xs font-semibold ${a.is_justified ? "bg-emerald-50 text-emerald-700" : "bg-orange-50 text-orange-700"}`}>{a.is_justified ? "Justifi?e" : "Non justifi?e"}</span>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="rounded-xl border border-slate-100 p-4">
                    <h3 className="font-semibold">Re?us</h3>
                    <div className="mt-3 space-y-2 text-sm">
                      {child.receipts.length === 0 && <p className="text-slate-500">Aucun re?u disponible.</p>}
                      {child.receipts.map((r) => (
                        <div key={r.id} className="flex items-center justify-between gap-3 border-b border-slate-50 pb-2 last:border-0">
                          <div><p className="font-medium text-slate-800">{r.number}</p><p className="text-xs text-slate-500">{r.payment_date} ? {Number(r.amount).toLocaleString("fr-FR")} FCFA</p></div>
                          <button onClick={() => download(`/parent/receipts/${r.id}/pdf/`, `${r.number}.pdf`)} className="rounded-md border px-2 py-1 text-xs font-semibold text-slate-700">PDF</button>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </main>
  );
}
