"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  registration_number: string;
};

type Attendance = {
  id: string;
  student: string;
  student_first_name?: string;
  student_last_name?: string;
  student_registration_number?: string;
  date: string;
  reason: string;
  is_justified: boolean;
};

type Page<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";
const pageSize = 25;

function localDateValue() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function AbsencesPage() {
  const [records, setRecords] = useState<Attendance[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [studentLoading, setStudentLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [justificationFilter, setJustificationFilter] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudent, setSelectedStudent] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasPrevious, setHasPrevious] = useState(false);
  const [hasNext, setHasNext] = useState(false);
  const requestId = useRef(0);

  const loadData = useCallback(async (requestedPage = page) => {
    const currentRequest = ++requestId.current;
    const token = localStorage.getItem("samaecole_access");
    if (!token) {
      setLoading(false);
      setError("Connectez-vous pour consulter et saisir les absences.");
      return;
    }

    const params = new URLSearchParams({page: String(requestedPage)});
    if (search.trim()) params.set("search", search.trim());
    if (dateFilter) params.set("date", dateFilter);
    if (justificationFilter) params.set("is_justified", justificationFilter);

    setLoading(true);
    try {
      const response = await fetch(`${apiUrl}/attendance/?${params.toString()}`, {
        headers: {Authorization: `Bearer ${token}`},
      });
      if (!response.ok) throw new Error("Impossible de charger les absences.");
      const data: Page<Attendance> = await response.json();
      if (currentRequest !== requestId.current) return;
      setRecords(data.results);
      setTotal(data.count);
      setHasPrevious(Boolean(data.previous));
      setHasNext(Boolean(data.next));
      setError("");
    } catch (caught) {
      if (currentRequest !== requestId.current) return;
      setError(caught instanceof Error ? caught.message : "Erreur de chargement.");
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [dateFilter, justificationFilter, page, search]);

  useEffect(() => {
    const timeout = window.setTimeout(() => { void loadData(); }, 250);
    return () => window.clearTimeout(timeout);
  }, [loadData]);

  useEffect(() => {
    if (!showForm) return;
    const token = localStorage.getItem("samaecole_access");
    if (!token) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setStudentLoading(true);
      try {
        const params = new URLSearchParams();
        if (studentSearch.trim()) params.set("search", studentSearch.trim());
        const response = await fetch(`${apiUrl}/students/?${params.toString()}`, {
          headers: {Authorization: `Bearer ${token}`},
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Impossible de rechercher les ?l?ves.");
        const data: Page<Student> = await response.json();
        if (!controller.signal.aborted) {
          setStudents(data.results);
          setError("");
        }
      } catch (caught) {
        if (!controller.signal.aborted) {
          setError(caught instanceof Error ? caught.message : "Erreur de recherche des ?l?ves.");
        }
      } finally {
        if (!controller.signal.aborted) setStudentLoading(false);
      }
    }, 250);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [showForm, studentSearch]);

  async function createAttendance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const token = localStorage.getItem("samaecole_access");
    if (!token) {
      setError("Connectez-vous avant de saisir une absence.");
      return;
    }
    const values = Object.fromEntries(new FormData(formElement).entries());
    try {
      const response = await fetch(`${apiUrl}/attendance/`, {
        method: "POST",
        headers: {Authorization: `Bearer ${token}`, "Content-Type": "application/json"},
        body: JSON.stringify({...values, is_justified: false}),
      });
      const data = await response.json();
      if (!response.ok) {
        const detail = typeof data.detail === "string" ? data.detail : "V?rifiez les informations saisies.";
        throw new Error(detail);
      }
      formElement.reset();
      setSelectedStudent("");
      setStudentSearch("");
      setShowForm(false);
      setPage(1);
      setMessage("Absence enregistr?e.");
      setError("");
      await loadData(1);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "L'enregistrement a ?chou?.");
    }
  }

  async function justify(id: string) {
    const reason = window.prompt("Motif de justification de l'absence :");
    if (!reason?.trim()) return;
    const token = localStorage.getItem("samaecole_access");
    if (!token) {
      setError("Connectez-vous pour justifier une absence.");
      return;
    }
    try {
      const response = await fetch(`${apiUrl}/attendance/${id}/justify/`, {
        method: "POST",
        headers: {Authorization: `Bearer ${token}`, "Content-Type": "application/json"},
        body: JSON.stringify({reason}),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail ?? "La justification a ?chou?.");
      setMessage("Absence justifi?e.");
      setError("");
      await loadData();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "La justification a ?chou?.");
    }
  }

  function updateFilter(update: () => void) {
    update();
    setPage(1);
    setMessage("");
  }

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <main className="min-h-screen bg-[#f5f7fb] p-6 md:ml-64 md:p-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-sm text-slate-500"><Link href="/tableau-de-bord">Tableau de bord</Link> / Vie scolaire</p><h1 className="mt-2 text-3xl font-bold">Suivi des absences</h1></div>
        <button onClick={() => setShowForm(!showForm)} className="rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white">
          {showForm ? "Fermer le formulaire" : "Enregistrer une absence"}
        </button>
      </div>
      {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">{message}</p>}
      {showForm && <form onSubmit={createAttendance} className="mb-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 md:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium text-slate-600">
          Rechercher un ?l?ve
          <input value={studentSearch} onChange={(event) => {
            setStudentSearch(event.target.value);
            setSelectedStudent("");
          }} placeholder="Matricule, pr?nom ou nom" className="h-11 rounded-xl border px-3 font-normal" />
        </label>
        <label className="grid gap-1 text-sm font-medium text-slate-600">
          ?l?ve
          <select required name="student" value={selectedStudent} onChange={(event) => setSelectedStudent(event.target.value)} className="h-11 rounded-xl border px-3 font-normal">
            <option value="" disabled>{studentLoading ? "Recherche..." : "Choisir l'?l?ve"}</option>
            {students.map((student) => <option key={student.id} value={student.id}>{student.registration_number} ? {student.first_name} {student.last_name}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium text-slate-600">
          Date de l'absence
          <input required name="date" type="date" defaultValue={localDateValue()} className="h-11 rounded-xl border px-3 font-normal" />
        </label>
        <label className="grid gap-1 text-sm font-medium text-slate-600">
          Motif (facultatif)
          <input name="reason" maxLength={255} placeholder="Ex. maladie, retard..." className="h-11 rounded-xl border px-3 font-normal" />
        </label>
        <div className="flex items-center gap-2 md:col-span-2">
          <button className="rounded-xl bg-blue-700 px-5 py-2 font-semibold text-white">Enregistrer</button>
          <button type="button" onClick={() => setShowForm(false)} className="rounded-xl border px-5 py-2">Annuler</button>
        </div>
      </form>}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-5 grid gap-3 md:grid-cols-3">
          <input value={search} onChange={(event) => updateFilter(() => setSearch(event.target.value))} className="h-11 rounded-xl border border-slate-200 px-4" placeholder="Rechercher par matricule ou nom" aria-label="Rechercher une absence par ?l?ve" />
          <input value={dateFilter} onChange={(event) => updateFilter(() => setDateFilter(event.target.value))} type="date" className="h-11 rounded-xl border border-slate-200 px-4" aria-label="Filtrer par date" />
          <select value={justificationFilter} onChange={(event) => updateFilter(() => setJustificationFilter(event.target.value))} className="h-11 rounded-xl border border-slate-200 px-4" aria-label="Filtrer par statut de justification">
            <option value="">Tous les statuts</option>
            <option value="false">? justifier</option>
            <option value="true">Justifi?es</option>
          </select>
        </div>
        <div className="mb-3 flex items-center justify-between text-sm text-slate-500">
          <span>{total} absence{total > 1 ? "s" : ""}</span>
          <span>Page {page} sur {pageCount}</span>
        </div>
        {loading ? <p className="py-10 text-center text-slate-500">Chargement...</p> : (
          <div className="overflow-x-auto"><table className="w-full text-left text-sm">
            <thead className="border-b text-slate-500"><tr><th className="py-3">?l?ve</th><th>Date</th><th>Motif</th><th>Statut</th><th /></tr></thead>
            <tbody>{records.map((record) => (
              <tr key={record.id} className="border-b border-slate-100">
                <td className="py-4">
                  <span className="font-medium">{record.student_first_name} {record.student_last_name}</span>
                  <span className="block text-xs text-slate-500">{record.student_registration_number ?? record.student}</span>
                </td>
                <td>{record.date}</td>
                <td>{record.reason || "Sans motif"}</td>
                <td><span className={record.is_justified ? "text-emerald-700" : "text-amber-700"}>{record.is_justified ? "Justifi?e" : "? justifier"}</span></td>
                <td className="text-right">{!record.is_justified && <button onClick={() => void justify(record.id)} className="font-semibold text-blue-700">Justifier</button>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        {!loading && !records.length && <p className="py-8 text-center text-slate-500">Aucune absence ne correspond aux filtres.</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button disabled={!hasPrevious || loading} onClick={() => setPage((current) => Math.max(1, current - 1))} className="rounded-lg border px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50">Pr?c?dent</button>
          <button disabled={!hasNext || loading} onClick={() => setPage((current) => current + 1)} className="rounded-lg border px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50">Suivant</button>
        </div>
      </section>
    </main>
  );
}
