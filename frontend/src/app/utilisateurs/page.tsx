"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

type User = { id: string; username: string; first_name: string; last_name: string; email: string; phone: string; phone_verified: boolean; role: string; is_active: boolean; };
type Student = { id: string; registration_number: string; first_name: string; last_name: string; };
type Guardian = { id: string; first_name: string; last_name: string; phone: string; };
type LinkRow = { id: string; student: string; guardian: string; relationship: string; is_primary: boolean; parent_account_verified?: boolean; guardian_name?: string; guardian_phone?: string; };

const api = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";
const roles = [["director","Direction"],["secretary","Secrétaire"],["accountant","Comptable"],["teacher","Enseignant"],["supervisor","Surveillant"],["parent","Parent"]];

async function apiFetch(path: string, options: RequestInit = {}) {
  const token = localStorage.getItem("samaecole_access");
  const r = await fetch(`${api}${path}`, { ...options, headers: { Authorization: `Bearer ${token}`, ...(options.headers || {}) } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof data?.detail === "string" ? data.detail : JSON.stringify(data));
  return data;
}

function normPhone(phone: string) {
  let p = (phone || "").trim().replace(/[\s\-.]/g, "");
  if (p.startsWith("00")) p = "+" + p.slice(2);
  if (p.startsWith("221") && p.length === 12) p = "+" + p;
  if (p.startsWith("7") && p.length === 9) p = "+221" + p;
  return p;
}

export default function UtilisateursPage() {
  const [items, setItems] = useState<User[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [guardians, setGuardians] = useState<Guardian[]>([]);
  const [links, setLinks] = useState<LinkRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [showForm, setShowForm] = useState(false);

  async function load() {
    const token = localStorage.getItem("samaecole_access");
    if (!token) { window.location.href = "/connexion"; return; }
    try {
      const [users, studs, guards, lks] = await Promise.all([
        apiFetch("/users/"),
        apiFetch("/students/"),
        apiFetch("/guardians/"),
        apiFetch("/student-guardians/"),
      ]);
      setItems(users.results ?? users);
      setStudents(studs.results ?? studs);
      setGuardians(guards.results ?? guards);
      setLinks(lks.results ?? lks);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur de chargement.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function createUser(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const payload = Object.fromEntries(new FormData(formEl).entries());
    try {
      await apiFetch("/users/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      setMessage("Utilisateur créé.");
      setShowForm(false);
      formEl.reset();
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Création impossible."); }
  }

  async function createGuardian(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const payload = Object.fromEntries(new FormData(formEl).entries());
    try {
      await apiFetch("/guardians/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      setMessage("Tuteur créé.");
      formEl.reset();
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Création impossible."); }
  }

  async function createLink(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const fd = new FormData(formEl);
    const payload = { student: fd.get("student"), guardian: fd.get("guardian"), relationship: fd.get("relationship") || "Tuteur", is_primary: fd.get("is_primary") === "on" };
    try {
      await apiFetch("/student-guardians/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      setMessage("Rattachement enregistré.");
      formEl.reset();
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Rattachement impossible."); }
  }

  const studentName = (id: string) => { const s = students.find(x => x.id === id); return s ? `${s.registration_number} ? ${s.first_name} ${s.last_name}` : id; };
  const guardianName = (id: string) => { const g = guardians.find(x => x.id === id); return g ? `${g.first_name} ${g.last_name} (${g.phone})` : id; };
  const guardianHasVerifiedParent = (g: Guardian) => {
    const gp = normPhone(g.phone);
    return items.some(u => u.role === "parent" && u.phone_verified && (u.phone === g.phone || normPhone(u.phone) === gp));
  };

  return (
    <main className="min-h-screen bg-[#f5f7fb] p-6 md:ml-64 md:p-8">
      <aside className="fixed left-0 top-0 hidden h-screen w-64 border-r border-slate-200 bg-white p-5 md:block">
        <div className="flex items-center gap-3 text-lg font-bold"><span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-700 text-white">S</span>SamaÉcole</div>
        <nav className="mt-10 space-y-2 text-sm">
          {[["Tableau de bord","/tableau-de-bord"],["Élèves","/eleves"],["Classes","/classes"],["Notes","/notes"],["Absences","/absences"],["Paiements","/paiements"],["Personnel","/personnel"],["Utilisateurs","/utilisateurs"],["Notifications","/notifications"]].map(([item,href]) => (
            <Link key={item} href={href} className={`block rounded-xl px-4 py-3 ${href==="/utilisateurs"?"bg-blue-50 font-bold text-blue-700":"text-slate-600 hover:bg-slate-50"}`}>{item}</Link>
          ))}
        </nav>
      </aside>

      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500"><Link href="/tableau-de-bord">Tableau de bord</Link> / Utilisateurs</p>
          <h1 className="mt-2 text-3xl font-bold">Utilisateurs &amp; accès</h1>
          <p className="mt-1 text-sm text-slate-500">Comptes utilisateurs, tuteurs et rattachement parent-élève pour le portail parent.</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white">Nouvel utilisateur</button>
      </div>

      {error && <p className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {message && <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">{message}</p>}

      {showForm && (
        <form onSubmit={createUser} className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 md:grid-cols-2">
          <h2 className="font-bold md:col-span-2">Créer un compte utilisateur</h2>
          <input name="username" required placeholder="Identifiant" className="h-11 rounded-xl border px-3" />
          <input name="password" required type="password" placeholder="Mot de passe temporaire" className="h-11 rounded-xl border px-3" />
          <input name="first_name" placeholder="Prénom" className="h-11 rounded-xl border px-3" />
          <input name="last_name" placeholder="Nom" className="h-11 rounded-xl border px-3" />
          <input name="phone" placeholder="Téléphone (+221...)" className="h-11 rounded-xl border px-3" />
          <select name="role" defaultValue="teacher" className="h-11 rounded-xl border px-3">{roles.map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select>
          <div className="md:col-span-2 flex gap-2"><button className="rounded-xl bg-blue-700 px-5 py-2 font-semibold text-white">Créer</button><button type="button" onClick={()=>setShowForm(false)} className="rounded-xl border px-5">Annuler</button></div>
        </form>
      )}

      <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="mb-4 font-bold">Comptes utilisateurs</h2>
        {loading ? <p className="py-8 text-center text-slate-500">Chargement...</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-slate-500"><tr><th className="py-3">Nom</th><th>Identifiant</th><th>Rôle</th><th>Téléphone</th><th>Statut</th></tr></thead>
              <tbody>
                {items.map((u) => (
                  <tr key={u.id} className="border-b border-slate-100">
                    <td className="py-3 font-medium">{u.first_name} {u.last_name}</td>
                    <td>{u.username}</td>
                    <td>{roles.find(r=>r[0]===u.role)?.[1] ?? u.role}</td>
                    <td>{u.phone || "?"}</td>
                    <td>
                      {u.role === "parent" ? (
                        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${u.phone_verified ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                          {u.phone_verified ? "Téléphone vérifié" : "Téléphone non vérifié"}
                        </span>
                      ) : (
                        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${u.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{u.is_active ? "Actif" : "Inactif"}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 font-bold">Tuteurs / responsables</h2>
          <form onSubmit={createGuardian} className="mb-4 grid gap-2 md:grid-cols-2">
            <input name="first_name" required placeholder="Prénom" className="h-10 rounded-xl border px-3 text-sm" />
            <input name="last_name" required placeholder="Nom" className="h-10 rounded-xl border px-3 text-sm" />
            <input name="phone" required placeholder="Téléphone (+221...)" className="h-10 rounded-xl border px-3 text-sm" />
            <input name="email" type="email" placeholder="E-mail (optionnel)" className="h-10 rounded-xl border px-3 text-sm" />
            <div className="md:col-span-2"><button className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Ajouter un tuteur</button></div>
          </form>
          <div className="max-h-72 overflow-auto text-sm">
            {guardians.map(g => (
              <div key={g.id} className="flex items-center justify-between gap-2 border-b border-slate-100 py-2">
                <div>
                  <div>{g.first_name} {g.last_name}</div>
                  <div className="text-xs text-slate-500">{g.phone}</div>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${guardianHasVerifiedParent(g) ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                  {guardianHasVerifiedParent(g) ? "Compte parent vérifié" : "Pas de compte parent vérifié"}
                </span>
              </div>
            ))}
            {!guardians.length && <p className="py-4 text-center text-slate-500">Aucun tuteur.</p>}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 font-bold">Rattacher parent / tuteur ? un élève</h2>
          <p className="mb-3 text-xs text-slate-500">Pour le portail parent, le numéro du tuteur doit correspondre au numéro d&apos;un compte utilisateur Parent vérifié.</p>
          <form onSubmit={createLink} className="grid gap-2">
            <select name="student" required defaultValue="" className="h-10 rounded-xl border px-3 text-sm"><option value="" disabled>élève</option>{students.map(s => <option key={s.id} value={s.id}>{s.registration_number} ? {s.first_name} {s.last_name}</option>)}</select>
            <select name="guardian" required defaultValue="" className="h-10 rounded-xl border px-3 text-sm"><option value="" disabled>Tuteur / responsable</option>{guardians.map(g => <option key={g.id} value={g.id}>{g.first_name} {g.last_name} ({g.phone})</option>)}</select>
            <input name="relationship" placeholder="Lien (P?re, M?re, Tuteur...)" className="h-10 rounded-xl border px-3 text-sm" />
            <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" name="is_primary" /> Contact principal</label>
            <div><button className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white">Rattacher</button></div>
          </form>
          <div className="mt-4 max-h-52 overflow-auto text-sm">
            {links.map(l => (
              <div key={l.id} className="border-b border-slate-100 py-2">
                <div className="flex items-center justify-between gap-2">
                  <div>{studentName(l.student)} <span className="text-slate-400">?</span> {guardianName(l.guardian)} <span className="text-slate-500">({l.relationship})</span></div>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${l.parent_account_verified ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                    {l.parent_account_verified ? "V?rifi?" : "Non li?"}
                  </span>
                </div>
              </div>
            ))}
            {!links.length && <p className="py-4 text-center text-slate-500">Aucun rattachement.</p>}
          </div>
        </section>
      </div>
    </main>
  );
}
