"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

type Staff = {
  id: string;
  staff_number: string;
  first_name: string;
  last_name: string;
  phone: string;
  email: string;
  role: string;
  status: string;
  qualification: string;
};

const api = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";
const roles = [
  ["teacher", "Enseignant"],
  ["secretary", "Secr?taire"],
  ["accountant", "Comptable"],
  ["supervisor", "Surveillant"],
  ["director", "Direction"],
  ["other", "Autre"],
];

export default function PersonnelPage() {
  const [items, setItems] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [showForm, setShowForm] = useState(false);

  async function load() {
    const token = localStorage.getItem("samaecole_access");
    if (!token) { window.location.href = "/connexion"; return; }
    try {
      const r = await fetch(`${api}/staff/`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await r.json();
      if (!r.ok) throw new Error(data?.detail || "Impossible de charger le personnel.");
      setItems(data.results ?? data);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur de chargement.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function createStaff(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const token = localStorage.getItem("samaecole_access");
    if (!token) return;
    const formEl = e.currentTarget;
    const payload = Object.fromEntries(new FormData(formEl).entries());
    try {
      const r = await fetch(`${api}/staff/`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(typeof data === "string" ? data : JSON.stringify(data));
      setMessage("Membre du personnel cr?.");
      setShowForm(false);
      formEl.reset();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cr?ation impossible.");
    }
  }

  return (
    <main className="min-h-screen bg-[#f5f7fb] p-6 md:ml-64 md:p-8">
      <aside className="fixed left-0 top-0 hidden h-screen w-64 border-r border-slate-200 bg-white p-5 md:block">
        <div className="flex items-center gap-3 text-lg font-bold"><span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-700 text-white">S</span>Sama?cole</div>
        <nav className="mt-10 space-y-2 text-sm">
          {[["Tableau de bord","/tableau-de-bord"],["?l?ves","/eleves"],["Classes","/classes"],["Notes","/notes"],["Absences","/absences"],["Paiements","/paiements"],["Personnel","/personnel"],["Utilisateurs","/utilisateurs"],["Notifications","/notifications"]].map(([item,href]) => (
            <Link key={item} href={href} className={`block rounded-xl px-4 py-3 ${href==="/personnel"?"bg-blue-50 font-bold text-blue-700":"text-slate-600 hover:bg-slate-50"}`}>{item}</Link>
          ))}
        </nav>
      </aside>

      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500"><Link href="/tableau-de-bord">Tableau de bord</Link> / Personnel</p>
          <h1 className="mt-2 text-3xl font-bold">Personnel & enseignants</h1>
          <p className="mt-1 text-sm text-slate-500">G?rez les dossiers du personnel et les enseignants de l'?tablissement.</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white">Nouveau membre</button>
      </div>

      {error && <p className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {message && <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">{message}</p>}

      {showForm && (
        <form onSubmit={createStaff} className="mb-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 md:grid-cols-2">
          <input name="staff_number" required placeholder="Matricule professionnel" className="h-11 rounded-xl border px-3" />
          <select name="role" className="h-11 rounded-xl border px-3" defaultValue="teacher">
            {roles.map(([v,l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <input name="first_name" required placeholder="Pr?nom" className="h-11 rounded-xl border px-3" />
          <input name="last_name" required placeholder="Nom" className="h-11 rounded-xl border px-3" />
          <input name="phone" placeholder="T?l?phone" className="h-11 rounded-xl border px-3" />
          <input name="email" type="email" placeholder="E-mail" className="h-11 rounded-xl border px-3" />
          <input name="qualification" placeholder="Qualification / mati?re principale" className="h-11 rounded-xl border px-3" />
          <select name="status" className="h-11 rounded-xl border px-3" defaultValue="active">
            <option value="active">Actif</option>
            <option value="inactive">Inactif</option>
            <option value="on_leave">En cong?</option>
          </select>
          <div className="flex gap-2 md:col-span-2">
            <button className="rounded-xl bg-blue-700 px-5 py-2 font-semibold text-white">Enregistrer</button>
            <button type="button" onClick={() => setShowForm(false)} className="rounded-xl border px-5">Annuler</button>
          </div>
        </form>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        {loading ? <p className="py-10 text-center text-slate-500">Chargement...</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-slate-500">
                <tr><th className="py-3">Matricule</th><th>Nom</th><th>R?le</th><th>T?l?phone</th><th>Statut</th></tr>
              </thead>
              <tbody>
                {items.map((s) => (
                  <tr key={s.id} className="border-b border-slate-100">
                    <td className="py-4 font-semibold">{s.staff_number}</td>
                    <td>{s.first_name} {s.last_name}</td>
                    <td>{roles.find(r => r[0] === s.role)?.[1] ?? s.role}</td>
                    <td>{s.phone || "?"}</td>
                    <td><span className={`rounded-full px-2 py-1 text-xs font-semibold ${s.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{s.status === "active" ? "Actif" : s.status === "on_leave" ? "En cong?" : "Inactif"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!items.length && <p className="py-8 text-center text-slate-500">Aucun membre du personnel pour le moment.</p>}
          </div>
        )}
      </section>
    </main>
  );
}
