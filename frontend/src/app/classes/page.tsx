"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";

type SchoolYear = {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
};

type Level = {id: string; name: string; code: string};
type ClassGroup = {id: string; name: string; school_year: string; level: string; capacity: number};
type Page<T> = {count: number; next: string | null; previous: string | null; results: T[]};
type FormMode = "year" | "level" | "class" | null;

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";
const pageSize = 25;

async function fetchAll<T>(endpoint: string, token: string): Promise<T[]> {
  const results: T[] = [];
  let page = 1;
  let hasNext = true;
  while (hasNext) {
    const response = await fetch(`${apiUrl}/${endpoint}/?page=${page}`, {
      headers: {Authorization: `Bearer ${token}`},
    });
    if (!response.ok) throw new Error("Impossible de charger les param?tres scolaires.");
    const data: Page<T> = await response.json();
    results.push(...data.results);
    hasNext = Boolean(data.next);
    page += 1;
  }
  return results;
}

async function responseError(response: Response) {
  const data = await response.json();
  if (typeof data.detail === "string") return data.detail;
  return Object.values(data).flat().join(" ");
}

export default function ClassesPage() {
  const [schoolYears, setSchoolYears] = useState<SchoolYear[]>([]);
  const [levels, setLevels] = useState<Level[]>([]);
  const [classes, setClasses] = useState<ClassGroup[]>([]);
  const [selectedYear, setSelectedYear] = useState("");
  const [formMode, setFormMode] = useState<FormMode>(null);
  const [editingClass, setEditingClass] = useState<ClassGroup | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasPrevious, setHasPrevious] = useState(false);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadMetadata = useCallback(async () => {
    const token = localStorage.getItem("samaecole_access");
    if (!token) {
      setLoading(false);
      setError("Connectez-vous pour g?rer les classes de l'?tablissement.");
      return;
    }
    try {
      const [years, levelList] = await Promise.all([
        fetchAll<SchoolYear>("school-years", token),
        fetchAll<Level>("levels", token),
      ]);
      setSchoolYears(years);
      setLevels(levelList);
      setSelectedYear((current) => current || years.find((year) => year.is_active)?.id || years[0]?.id || "");
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Erreur de chargement.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadClasses = useCallback(async (requestedPage = page) => {
    if (!selectedYear) {
      setClasses([]);
      setTotal(0);
      return;
    }
    const token = localStorage.getItem("samaecole_access");
    if (!token) {
      setError("Connectez-vous pour consulter les classes.");
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams({school_year: selectedYear, page: String(requestedPage)});
      const response = await fetch(`${apiUrl}/classes/?${params.toString()}`, {
        headers: {Authorization: `Bearer ${token}`},
      });
      if (!response.ok) throw new Error("Impossible de charger les classes.");
      const data: Page<ClassGroup> = await response.json();
      setClasses(data.results);
      setTotal(data.count);
      setHasPrevious(Boolean(data.previous));
      setHasNext(Boolean(data.next));
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Erreur de chargement.");
    } finally {
      setLoading(false);
    }
  }, [page, selectedYear]);

  useEffect(() => { void loadMetadata(); }, [loadMetadata]);
  useEffect(() => { if (selectedYear) void loadClasses(); }, [loadClasses, selectedYear]);

  function openForm(mode: Exclude<FormMode, null>) {
    setEditingClass(null);
    setFormMode((current) => current === mode ? null : mode);
    setError("");
    setMessage("");
  }

  async function createSchoolYear(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = localStorage.getItem("samaecole_access");
    if (!token) return setError("Connectez-vous avant de cr?er une ann?e scolaire.");
    const formData = new FormData(event.currentTarget);
    const values = {
      name: formData.get("name"),
      start_date: formData.get("start_date"),
      end_date: formData.get("end_date"),
      is_active: formData.get("is_active") === "on",
    };
    setSaving(true);
    try {
      const response = await fetch(`${apiUrl}/school-years/`, {
        method: "POST",
        headers: {Authorization: `Bearer ${token}`, "Content-Type": "application/json"},
        body: JSON.stringify(values),
      });
      if (!response.ok) throw new Error(await responseError(response));
      const created: SchoolYear = await response.json();
      await loadMetadata();
      setSelectedYear(created.id);
      setPage(1);
      setFormMode(null);
      setMessage("Ann?e scolaire cr?e.");
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "La cr?ation de l'ann?e a ?chou?.");
    } finally {
      setSaving(false);
    }
  }

  async function createLevel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = localStorage.getItem("samaecole_access");
    if (!token) return setError("Connectez-vous avant de cr?er un niveau.");
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    setSaving(true);
    try {
      const response = await fetch(`${apiUrl}/levels/`, {
        method: "POST",
        headers: {Authorization: `Bearer ${token}`, "Content-Type": "application/json"},
        body: JSON.stringify(values),
      });
      if (!response.ok) throw new Error(await responseError(response));
      await loadMetadata();
      setFormMode(null);
      setMessage("Niveau cr?.");
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "La cr?ation du niveau a ?chou?.");
    } finally {
      setSaving(false);
    }
  }

  async function createClass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = localStorage.getItem("samaecole_access");
    if (!token) return setError("Connectez-vous avant de cr?er une classe.");
    const formData = new FormData(event.currentTarget);
    const values = {
      name: formData.get("name"),
      school_year: formData.get("school_year"),
      level: formData.get("level"),
      capacity: Number(formData.get("capacity")),
    };
    setSaving(true);
    try {
      const response = await fetch(`${apiUrl}/classes/`, {
        method: "POST",
        headers: {Authorization: `Bearer ${token}`, "Content-Type": "application/json"},
        body: JSON.stringify(values),
      });
      if (!response.ok) throw new Error(await responseError(response));
      await response.json();
      setFormMode(null);
      setPage(1);
      setMessage("Classe cr?e.");
      setError("");
      await loadClasses(1);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "La cr?ation de la classe a ?chou?.");
    } finally {
      setSaving(false);
    }
  }

  async function updateClass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingClass) return;
    const token = localStorage.getItem("samaecole_access");
    if (!token) return setError("Connectez-vous avant de modifier une classe.");
    const formData = new FormData(event.currentTarget);
    const values = {
      name: formData.get("name"),
      capacity: Number(formData.get("capacity")),
    };
    setSaving(true);
    try {
      const response = await fetch(`${apiUrl}/classes/${editingClass.id}/`, {
        method: "PATCH",
        headers: {Authorization: `Bearer ${token}`, "Content-Type": "application/json"},
        body: JSON.stringify(values),
      });
      if (!response.ok) throw new Error(await responseError(response));
      setEditingClass(null);
      setMessage("Classe modifi?e.");
      setError("");
      await loadClasses();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "La modification a ?chou?.");
    } finally {
      setSaving(false);
    }
  }

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <main className="min-h-screen bg-[#f5f7fb] p-6 md:ml-64 md:p-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-sm text-slate-500"><Link href="/tableau-de-bord">Tableau de bord</Link> / Administration</p><h1 className="mt-2 text-3xl font-bold">Classes et ann?es scolaires</h1></div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => openForm("year")} className="rounded-xl border border-slate-300 bg-white px-4 py-3 font-semibold">Nouvelle ann?e</button>
          <button onClick={() => openForm("level")} className="rounded-xl border border-slate-300 bg-white px-4 py-3 font-semibold">Nouveau niveau</button>
          <button onClick={() => openForm("class")} className="rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white">Nouvelle classe</button>
        </div>
      </div>
      {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">{message}</p>}

      {formMode === "year" && <form onSubmit={createSchoolYear} className="mb-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 md:grid-cols-2">
        <h2 className="font-bold md:col-span-2">Cr?er une ann?e scolaire</h2>
        <input required name="name" maxLength={20} placeholder="Ex. 2026-2027" className="h-11 rounded-xl border px-3" />
        <label className="flex items-center gap-2 text-sm"><input name="is_active" type="checkbox" />D?finir comme ann?e active</label>
        <label className="grid gap-1 text-sm text-slate-600">D?but<input required name="start_date" type="date" className="h-11 rounded-xl border px-3 text-slate-900" /></label>
        <label className="grid gap-1 text-sm text-slate-600">Fin<input required name="end_date" type="date" className="h-11 rounded-xl border px-3 text-slate-900" /></label>
        <div className="flex gap-2 md:col-span-2"><button disabled={saving} className="rounded-xl bg-blue-700 px-5 py-2 font-semibold text-white disabled:opacity-50">{saving ? "Enregistrement..." : "Cr?er l'ann?e"}</button><button type="button" onClick={() => setFormMode(null)} className="rounded-xl border px-5 py-2">Annuler</button></div>
      </form>}

      {formMode === "level" && <form onSubmit={createLevel} className="mb-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 md:grid-cols-2">
        <h2 className="font-bold md:col-span-2">Cr?er un niveau</h2>
        <input required name="name" maxLength={100} placeholder="Nom (ex. CM2)" className="h-11 rounded-xl border px-3" />
        <input required name="code" maxLength={20} placeholder="Code (ex. CM2)" className="h-11 rounded-xl border px-3" />
        <div className="flex gap-2 md:col-span-2"><button disabled={saving} className="rounded-xl bg-blue-700 px-5 py-2 font-semibold text-white disabled:opacity-50">{saving ? "Enregistrement..." : "Cr?er le niveau"}</button><button type="button" onClick={() => setFormMode(null)} className="rounded-xl border px-5 py-2">Annuler</button></div>
      </form>}

      {formMode === "class" && <form onSubmit={createClass} className="mb-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 md:grid-cols-2">
        <h2 className="font-bold md:col-span-2">Cr?er une classe</h2>
        <input required name="name" maxLength={100} placeholder="Nom (ex. 6e A)" className="h-11 rounded-xl border px-3" />
        <input required name="capacity" type="number" min="1" defaultValue="40" placeholder="Effectif maximal" className="h-11 rounded-xl border px-3" />
        <select required name="school_year" defaultValue={selectedYear} className="h-11 rounded-xl border px-3">
          <option value="" disabled>Choisir l'ann?e scolaire</option>
          {schoolYears.map((year) => <option key={year.id} value={year.id}>{year.name}{year.is_active ? " ? active" : ""}</option>)}
        </select>
        <select required name="level" defaultValue="" className="h-11 rounded-xl border px-3">
          <option value="" disabled>Choisir le niveau</option>
          {levels.map((level) => <option key={level.id} value={level.id}>{level.name}</option>)}
        </select>
        <div className="flex gap-2 md:col-span-2"><button disabled={saving || !schoolYears.length || !levels.length} className="rounded-xl bg-blue-700 px-5 py-2 font-semibold text-white disabled:opacity-50">{saving ? "Enregistrement..." : "Cr?er la classe"}</button><button type="button" onClick={() => setFormMode(null)} className="rounded-xl border px-5 py-2">Annuler</button></div>
        {(!schoolYears.length || !levels.length) && <p className="text-sm text-amber-700 md:col-span-2">Cr?ez d'abord une ann?e scolaire et un niveau pour pouvoir ajouter une classe.</p>}
      </form>}

      {editingClass && <form onSubmit={updateClass} className="mb-5 grid gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-5 md:grid-cols-3">
        <h2 className="font-bold md:col-span-3">Modifier {editingClass.name}</h2>
        <input required name="name" maxLength={100} defaultValue={editingClass.name} className="h-11 rounded-xl border px-3" aria-label="Nom de la classe" />
        <input required name="capacity" type="number" min="1" defaultValue={editingClass.capacity} className="h-11 rounded-xl border px-3" aria-label="Capacit? de la classe" />
        <div className="flex gap-2"><button disabled={saving} className="rounded-xl bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-50">Enregistrer</button><button type="button" onClick={() => setEditingClass(null)} className="rounded-xl border px-4 py-2">Annuler</button></div>
      </form>}

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-3 text-sm font-medium text-slate-600">
            Ann?e scolaire
            <select value={selectedYear} onChange={(event) => {
              setSelectedYear(event.target.value);
              setPage(1);
            }} className="h-11 rounded-xl border border-slate-200 px-3 text-slate-900">
              <option value="">Aucune ann?e scolaire</option>
              {schoolYears.map((year) => <option key={year.id} value={year.id}>{year.name}{year.is_active ? " ? active" : ""}</option>)}
            </select>
          </label>
          <span className="text-sm text-slate-500">{total} classe{total === 1 ? "" : "s"} ? Page {page} sur {pageCount}</span>
        </div>
        {loading ? <p className="py-10 text-center text-slate-500">Chargement...</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-slate-500"><tr><th className="py-3">Classe</th><th>Niveau</th><th>Ann?e scolaire</th><th>Capacit?</th><th /></tr></thead>
              <tbody>{classes.map((classGroup) => (
                <tr key={classGroup.id} className="border-b border-slate-100">
                  <td className="py-4 font-semibold">{classGroup.name}</td>
                  <td>{levels.find((level) => level.id === classGroup.level)?.name ?? "?"}</td>
                  <td>{schoolYears.find((year) => year.id === classGroup.school_year)?.name ?? "?"}</td>
                  <td>{classGroup.capacity} ?l?ves</td>
                  <td className="text-right"><button onClick={() => {
                    setFormMode(null);
                    setEditingClass(classGroup);
                    setError("");
                  }} className="font-semibold text-blue-700">Modifier</button></td>
                </tr>
              ))}</tbody>
            </table>
            {!classes.length && <p className="py-8 text-center text-slate-500">{selectedYear ? "Aucune classe enregistr?e pour cette ann?e." : "Cr?ez une ann?e scolaire pour commencer."}</p>}
          </div>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <button disabled={!hasPrevious || loading} onClick={() => setPage((current) => Math.max(1, current - 1))} className="rounded-lg border px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50">Pr?c?dent</button>
          <button disabled={!hasNext || loading} onClick={() => setPage((current) => current + 1)} className="rounded-lg border px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50">Suivant</button>
        </div>
      </section>
    </main>
  );
}
