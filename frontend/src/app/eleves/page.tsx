"use client";

import Link from "next/link";
import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from "react";

type Student = { id: string; registration_number: string; first_name: string; last_name: string; birth_date: string | null; };
type Guardian = { id: string; first_name: string; last_name: string; phone: string; email: string; };
type LinkRow = { id: string; student: string; guardian: string; relationship: string; is_primary: boolean; guardian_name?: string; guardian_phone?: string; parent_account_verified?: boolean; };

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

async function apiFetch(path: string, options: RequestInit = {}) {
  const token = localStorage.getItem("samaecole_access");
  const r = await fetch(`${apiUrl}${path}`, { ...options, headers: { Authorization: `Bearer ${token}`, ...(options.headers || {}) } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof data?.detail === "string" ? data.detail : JSON.stringify(data));
  return data;
}

export default function ElevesPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [guardians, setGuardians] = useState<Guardian[]>([]);
  const [links, setLinks] = useState<LinkRow[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadStudents = useCallback(async () => {
    const token = localStorage.getItem("samaecole_access");
    if (!token) { setLoading(false); setError("Connectez-vous pour consulter les élèves de votre établissement."); return; }
    try {
      const data = await apiFetch(`/students/?search=${encodeURIComponent(search)}`);
      setStudents(data.results ?? data);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Erreur de chargement.");
    } finally { setLoading(false); }
  }, [search]);

  const loadGuardians = useCallback(async () => {
    const token = localStorage.getItem("samaecole_access");
    if (!token) return;
    try {
      const [g, l] = await Promise.all([apiFetch("/guardians/"), apiFetch("/student-guardians/")]);
      setGuardians(g.results ?? g);
      setLinks(l.results ?? l);
    } catch { /* non-blocking */ }
  }, []);

  useEffect(() => { void loadStudents(); }, [loadStudents]);
  useEffect(() => { void loadGuardians(); }, [loadGuardians]);

  async function createStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const values = Object.fromEntries(Array.from(new FormData(formElement).entries()).filter(([, v]) => v !== ""));
    try {
      await apiFetch("/students/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) });
      setMessage("Dossier élève créé.");
      setShowForm(false);
      formElement.reset();
      await loadStudents();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "La création a échoué."); }
  }

  async function importStudents(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    const token = localStorage.getItem("samaecole_access");
    if (!file || !token) return;
    const formData = new FormData();
    formData.append("file", file);
    try {
      const response = await fetch(`${apiUrl}/students/import_students/`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: formData });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail ?? "Import impossible.");
      setMessage(`${data.created} élève(s) importé(s), ${data.duplicates.length} doublon(s).`);
      setError(data.errors.length ? `${data.errors.length} ligne(s) doivent être corrigées.` : "");
      await loadStudents();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "L'import a échoué."); }
    finally { event.target.value = ""; }
  }

  async function exportStudents() {
    const token = localStorage.getItem("samaecole_access");
    if (!token) return setError("Connectez-vous avant d'exporter les élèves.");
    try {
      const response = await fetch(`${apiUrl}/students/export/`, { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) throw new Error("L'export a échoué.");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url; link.download = "eleves.xlsx"; link.click();
      URL.revokeObjectURL(url);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "L'export a échoué."); }
  }

  async function createAndLinkGuardian(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedId) return;
    const form = event.currentTarget;
    const fd = new FormData(form);
    try {
      const guardian = await apiFetch("/guardians/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ first_name: fd.get("first_name"), last_name: fd.get("last_name"), phone: fd.get("phone"), email: fd.get("email") || "" }) });
      await apiFetch("/student-guardians/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ student: selectedId, guardian: guardian.id, relationship: fd.get("relationship") || "Tuteur", is_primary: fd.get("is_primary") === "on" }) });
      setMessage("Responsable créé et rattaché à l'élève.");
      form.reset();
      await loadGuardians();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Rattachement impossible."); }
  }

  async function linkExistingGuardian(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedId) return;
    const form = event.currentTarget;
    const fd = new FormData(form);
    try {
      await apiFetch("/student-guardians/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ student: selectedId, guardian: fd.get("guardian"), relationship: fd.get("relationship") || "Tuteur", is_primary: fd.get("is_primary") === "on" }) });
      setMessage("Responsable rattaché à l'élève.");
      form.reset();
      await loadGuardians();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Rattachement impossible."); }
  }

  const selected = students.find(s => s.id === selectedId);
  const selectedLinks = links.filter(l => l.student === selectedId);
  const guardianById = (id: string) => guardians.find(g => g.id === id);

  return (
    <main className="min-h-screen bg-[#f5f7fb] p-6 md:ml-64 md:p-8">
      <aside className="fixed left-0 top-0 hidden h-screen w-64 border-r border-slate-200 bg-white p-5 md:block">
        <div className="flex items-center gap-3 text-lg font-bold"><span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-700 text-white">S</span>SamaÉcole</div>
        <nav className="mt-10 space-y-2 text-sm">
          {[["Tableau de bord","/tableau-de-bord"],["Élèves","/eleves"],["Classes","/classes"],["Notes","/notes"],["Absences","/absences"],["Paiements","/paiements"],["Personnel","/personnel"],["Utilisateurs","/utilisateurs"],["Notifications","/notifications"]].map(([item,href]) => (
            <Link key={item} href={href} className={`block rounded-xl px-4 py-3 ${href==="/eleves"?"bg-blue-50 font-bold text-blue-700":"text-slate-600 hover:bg-slate-50"}`}>{item}</Link>
          ))}
        </nav>
      </aside>

      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-sm text-slate-500"><Link href="/tableau-de-bord">Tableau de bord</Link> / Élèves</p><h1 className="mt-2 text-3xl font-bold">Gestion des élèves</h1></div>
        <div className="flex flex-wrap gap-2">
          <label className="cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold">Importer CSV/XLSX<input type="file" accept=".csv,.xlsx" onChange={importStudents} className="hidden" /></label>
          <button onClick={exportStudents} className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold">Exporter</button>
          <button onClick={()=>setShowForm(!showForm)} className="rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white">Nouvel élève</button>
        </div>
      </div>
      {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">{message}</p>}

      {showForm && <form onSubmit={createStudent} className="mb-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 md:grid-cols-2">
        <input required name="registration_number" placeholder="Matricule" className="h-11 rounded-xl border px-3" />
        <input required name="first_name" placeholder="Prénom" className="h-11 rounded-xl border px-3" />
        <input required name="last_name" placeholder="Nom" className="h-11 rounded-xl border px-3" />
        <input name="birth_date" type="date" className="h-11 rounded-xl border px-3" />
        <input name="birth_place" placeholder="Lieu de naissance" className="h-11 rounded-xl border px-3" />
        <div className="flex gap-2"><button className="rounded-xl bg-blue-700 px-5 py-2 font-semibold text-white">Enregistrer</button><button type="button" onClick={()=>setShowForm(false)} className="rounded-xl border px-5">Annuler</button></div>
      </form>}

      <div className="grid gap-6 xl:grid-cols-[1.4fr_.9fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <input value={search} onChange={(e)=>setSearch(e.target.value)} className="mb-5 h-11 w-full rounded-xl border border-slate-200 px-4 md:w-96" placeholder="Rechercher par matricule ou nom" />
          {loading ? <p className="py-10 text-center text-slate-500">Chargement...</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b text-slate-500"><tr><th className="py-3">Matricule</th><th>Nom</th><th>Prénom</th><th>Naissance</th><th></th></tr></thead>
                <tbody>{students.map((s) => (
                  <tr key={s.id} className={`border-b border-slate-100 ${selectedId===s.id?"bg-blue-50/40":""}`}>
                    <td className="py-4 font-semibold">{s.registration_number}</td>
                    <td>{s.last_name}</td><td>{s.first_name}</td><td>{s.birth_date || "—"}</td>
                    <td><button onClick={()=>setSelectedId(s.id)} className="text-sm font-semibold text-blue-700">Responsables</button></td>
                  </tr>
                ))}</tbody>
              </table>
              {!students.length && <p className="py-8 text-center text-slate-500">Aucun élève trouvé.</p>}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-bold">Responsables / Portail parent</h2>
          {!selected && <p className="mt-3 text-sm text-slate-500">Sélectionnez un élève pour gérer ses responsables et le rattachement portail parent.</p>}
          {selected && <>
            <p className="mt-2 text-sm text-slate-600">Élève : <span className="font-semibold">{selected.first_name} {selected.last_name}</span> ({selected.registration_number})</p>
            <div className="mt-4 space-y-2">
              {selectedLinks.map(l => { const g = guardianById(l.guardian); const name = g ? `${g.first_name} ${g.last_name}` : (l.guardian_name || "Responsable"); const phone = g?.phone || l.guardian_phone || "Sans t?l?phone"; return (
                <div key={l.id} className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-medium">{name} <span className="text-slate-500">({l.relationship})</span></div>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${l.parent_account_verified ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                      {l.parent_account_verified ? "Compte parent vérifié" : "Pas de compte parent vérifié"}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">{phone}{l.is_primary ? " ? Contact principal" : ""}</div>
                </div>
              ); })}
              {!selectedLinks.length && <p className="text-sm text-slate-500">Aucun responsable rattaché.</p>}
            </div>

            <details className="mt-5 rounded-xl border border-slate-200 p-4" open>
              <summary className="cursor-pointer text-sm font-semibold">Rattacher un responsable existant</summary>
              <form onSubmit={linkExistingGuardian} className="mt-3 grid gap-2">
                <select name="guardian" required defaultValue="" className="h-10 rounded-xl border px-3 text-sm">
                  <option value="" disabled>Choisir un responsable</option>
                  {guardians.map(g => <option key={g.id} value={g.id}>{g.first_name} {g.last_name} ({g.phone})</option>)}
                </select>
                <input name="relationship" placeholder="Lien (Père, Mère, Tuteur...)" className="h-10 rounded-xl border px-3 text-sm" />
                <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" name="is_primary" /> Contact principal</label>
                <button className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white">Rattacher</button>
              </form>
            </details>

            <details className="mt-3 rounded-xl border border-slate-200 p-4">
              <summary className="cursor-pointer text-sm font-semibold">Créer et rattacher un nouveau responsable</summary>
              <form onSubmit={createAndLinkGuardian} className="mt-3 grid gap-2">
                <input name="first_name" required placeholder="Prénom" className="h-10 rounded-xl border px-3 text-sm" />
                <input name="last_name" required placeholder="Nom" className="h-10 rounded-xl border px-3 text-sm" />
                <input name="phone" required placeholder="Téléphone (+221...)" className="h-10 rounded-xl border px-3 text-sm" />
                <input name="email" type="email" placeholder="E-mail (optionnel)" className="h-10 rounded-xl border px-3 text-sm" />
                <input name="relationship" placeholder="Lien (Père, Mère, Tuteur...)" className="h-10 rounded-xl border px-3 text-sm" />
                <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" name="is_primary" /> Contact principal</label>
                <button className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white">Créer et rattacher</button>
              </form>
            </details>

            <p className="mt-4 text-xs text-slate-500">Pour l&apos;accès portail parent : le compte utilisateur Parent doit avoir le <strong>même numéro</strong> que le responsable (vérifié).</p>
          </>}
        </section>
      </div>
    </main>
  );
}
