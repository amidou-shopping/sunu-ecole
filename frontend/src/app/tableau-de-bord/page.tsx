"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const nav = [
  ["Tableau de bord", "/tableau-de-bord"],
  ["?l?ves", "/eleves"],
  ["Classes", "/classes"],
  ["Notes", "/notes"],
  ["Absences", "/absences"],
  ["Paiements", "/paiements"],
  ["Personnel", "/personnel"],
  ["Utilisateurs", "/utilisateurs"],
  ["Notifications", "/notifications"],
];

export default function Dashboard() {
  const [summary, setSummary] = useState({
    students: 0,
    classes: 0,
    active_enrollments: 0,
    attendance_today: 0,
    confirmed_payments: 0,
  });
  useEffect(() => {
    const token = localStorage.getItem("samaecole_access");
    if (!token) {
      window.location.href = "/connexion";
      return;
    }
    fetch(`${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api"}/schools/summary/`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then(setSummary)
      .catch(() => undefined);
  }, []);
  const stats = [
    ["?l?ves inscrits", summary.students.toLocaleString("fr-FR"), "text-blue-700", "bg-blue-50"],
    ["Pr?sences aujourd'hui", summary.attendance_today.toLocaleString("fr-FR"), "text-emerald-700", "bg-emerald-50"],
    ["Paiements encaiss?s", `${Math.round(summary.confirmed_payments).toLocaleString("fr-FR")} FCFA`, "text-violet-700", "bg-violet-50"],
    ["Inscriptions actives", summary.active_enrollments.toLocaleString("fr-FR"), "text-orange-700", "bg-orange-50"],
  ];
  return (
    <main className="min-h-screen bg-[#f5f7fb]">
      <aside className="fixed left-0 top-0 h-screen w-64 border-r border-slate-200 bg-white p-5">
        <div className="flex items-center gap-3 text-lg font-bold"><span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-700 text-white">S</span>Sama?cole</div>
        <nav className="mt-10 space-y-2 text-sm">
          {nav.map(([item, href], i) => (
            <Link key={item} href={href} className={`block rounded-xl px-4 py-3 ${i === 0 ? "bg-blue-50 font-bold text-blue-700" : "text-slate-600 hover:bg-slate-50"}`}>{item}</Link>
          ))}
        </nav>
      </aside>
      <section className="ml-64 p-8">
        <header className="flex items-center justify-between">
          <div><p className="text-sm text-slate-500">Bienvenue,</p><h1 className="text-2xl font-bold">Direction</h1></div>
          <div className="h-11 w-11 rounded-full bg-slate-900" />
        </header>
        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {stats.map(([label, value, color, bg]) => (
            <article key={label} className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-sm text-slate-500">{label}</p>
              <div className="mt-3 flex items-end justify-between"><p className="text-2xl font-bold">{value}</p><span className={`rounded-full px-2 py-1 text-xs font-bold ${color} ${bg}`}>Live</span></div>
            </article>
          ))}
        </div>
        <div className="mt-5 grid gap-5 xl:grid-cols-[1.5fr_.7fr]">
          <article className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="font-bold">Aper?u</h2>
            <p className="mt-3 text-sm text-slate-500">Les indicateurs ci-dessus proviennent de l'API de l'?tablissement connect?.</p>
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Classes</p><p className="mt-1 text-2xl font-bold">{summary.classes}</p></div>
              <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">?l?ves</p><p className="mt-1 text-2xl font-bold">{summary.students}</p></div>
            </div>
          </article>
          <article className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="font-bold">Actions rapides</h2>
            <div className="mt-6 space-y-3 text-sm">
              <Link href="/eleves" className="block rounded-xl border px-4 py-3 hover:bg-slate-50">G?rer les ?l?ves</Link>
              <Link href="/paiements" className="block rounded-xl border px-4 py-3 hover:bg-slate-50">Enregistrer un paiement</Link>
              <Link href="/personnel" className="block rounded-xl border px-4 py-3 hover:bg-slate-50">G?rer le personnel</Link>
              <Link href="/utilisateurs" className="block rounded-xl border px-4 py-3 hover:bg-slate-50">G?rer les utilisateurs</Link>
            </div>
          </article>
        </div>
      </section>
    </main>
  );
}
