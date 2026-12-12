"use client";

import Link from "next/link";
import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from "react";

type Student = {id: string; first_name: string; last_name: string; registration_number: string};
type Evaluation = {id: string; title: string; subject: string; class_group: string; period: string; max_score: string};
type GradingPeriod = {id: string; name: string; school_year: string};
type ClassGroup = {id: string; name: string};
type Subject = {id: string; name: string};
type Enrollment = {id: string; student: string};
type Grade = {id: string; student: string; evaluation: string; score: string | null; status: string};
type Entry = {score: string; status: "present" | "absent" | "exempt" | "missing"};

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";
const statusNames: Record<Entry["status"], string> = {
  present: "Pr?sent",
  absent: "Absent",
  exempt: "Dispens?",
  missing: "Non saisi",
};

export default function NotesPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [periods, setPeriods] = useState<GradingPeriod[]>([]);
  const [classes, setClasses] = useState<ClassGroup[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [enrolledStudents, setEnrolledStudents] = useState<Student[]>([]);
  const [selectedEvaluation, setSelectedEvaluation] = useState("");
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const [showEntryForm, setShowEntryForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadData = useCallback(async () => {
    const token = localStorage.getItem("samaecole_access");
    if (!token) {
      setLoading(false);
      setError("Connectez-vous pour consulter et saisir les notes.");
      return;
    }
    const headers = {Authorization: `Bearer ${token}`};
    try {
      const endpoints = ["students/", "evaluations/", "grading-periods/", "classes/", "subjects/", "grades/"];
      const responses = await Promise.all(endpoints.map((endpoint)=>fetch(`${apiUrl}/${endpoint}`, {headers})));
      if (responses.some((response)=>!response.ok)) {
        throw new Error("Impossible de charger les donn?es p?dagogiques. V?rifiez vos permissions.");
      }
      const values = await Promise.all(responses.map((response)=>response.json()));
      const lists = values.map((value)=>value.results ?? value);
      setStudents(lists[0]);
      setEvaluations(lists[1]);
      setPeriods(lists[2]);
      setClasses(lists[3]);
      setSubjects(lists[4]);
      setGrades(lists[5]);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Erreur de chargement.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  async function selectEvaluation(event: ChangeEvent<HTMLSelectElement>) {
    const evaluationId = event.target.value;
    setSelectedEvaluation(evaluationId);
    setEntries({});
    setEnrolledStudents([]);
    if (!evaluationId) return;
    const evaluation = evaluations.find((item)=>item.id===evaluationId);
    const token = localStorage.getItem("samaecole_access");
    if (!evaluation || !token) return;
    try {
      const period = periods.find((item)=>item.id===evaluation.period);
      const query = new URLSearchParams({
        class_group: evaluation.class_group,
        status: "active",
        ...(period ? {school_year: period.school_year} : {}),
      });
      const response = await fetch(`${apiUrl}/enrollments/?${query.toString()}`, {
        headers: {Authorization: `Bearer ${token}`},
      });
      if (!response.ok) throw new Error("Impossible de charger les ?l?ves inscrits dans cette classe.");
      const data = await response.json();
      const enrollmentList: Enrollment[] = data.results ?? data;
      const enrolled = enrollmentList
        .map((enrollment)=>students.find((student)=>student.id===enrollment.student))
        .filter((student): student is Student => Boolean(student));
      setEnrolledStudents(enrolled);
      setEntries(Object.fromEntries(enrolled.map((student)=>{
        const saved = grades.find((grade)=>grade.student===student.id && grade.evaluation===evaluationId);
        return [student.id, {
          score: saved?.score ?? "",
          status: (saved?.status ?? "missing") as Entry["status"],
        }];
      })));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Erreur de chargement.");
    }
  }

  function updateEntry(studentId: string, key: keyof Entry, value: string) {
    setEntries((previous)=>({
      ...previous,
      [studentId]: {...previous[studentId], [key]: value},
    }));
  }

  async function saveGrades(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = localStorage.getItem("samaecole_access");
    if (!token || !selectedEvaluation) return setError("Choisissez une ?valuation avant d'enregistrer.");
    const gradesToSave = enrolledStudents.flatMap((student)=>{
      const entry = entries[student.id];
      if (!entry || entry.status === "missing") return [];
      return [{
        evaluation: selectedEvaluation,
        student: student.id,
        status: entry.status,
        score: entry.status === "present" && entry.score !== "" ? entry.score : null,
      }];
    });
    if (!gradesToSave.length) return setError("Saisissez au moins une note ou un statut d'absence/dispense.");
    if (gradesToSave.some((grade)=>grade.status==="present" && grade.score===null)) {
      return setError("Une note est requise pour chaque ?l?ve marqu? pr?sent.");
    }
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`${apiUrl}/grades/bulk/`, {
        method: "POST",
        headers: {Authorization: `Bearer ${token}`, "Content-Type": "application/json"},
        body: JSON.stringify(gradesToSave),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(JSON.stringify(data));
      setMessage(`${data.length} note(s) enregistr?e(s).`);
      setShowEntryForm(false);
      await loadData();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "L'enregistrement des notes a ?chou?.");
    } finally {
      setSaving(false);
    }
  }

  async function downloadReport(student: Student, periodId: string) {
    const token = localStorage.getItem("samaecole_access");
    if (!token) return setError("Connectez-vous pour t?l?charger le bulletin.");
    try {
      const response = await fetch(
        `${apiUrl}/report-cards/student/${student.id}/pdf/?period=${encodeURIComponent(periodId)}`,
        {headers: {Authorization: `Bearer ${token}`}},
      );
      if (!response.ok) throw new Error("Bulletin indisponible : v?rifi??ez que les notes sont saisies.");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `bulletin-${student.registration_number}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Le t?l?chargement a ?chou?.");
    }
  }

  const activeEvaluation = evaluations.find((item)=>item.id===selectedEvaluation);
  const activePeriod = periods.find((item)=>item.id===activeEvaluation?.period);

  return (
    <main className="min-h-screen bg-[#f5f7fb] p-6 md:ml-64 md:p-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-sm text-slate-500"><Link href="/tableau-de-bord">Tableau de bord</Link> / P?dagogie</p><h1 className="mt-2 text-3xl font-bold">Notes et bulletins</h1></div>
        <button onClick={()=>setShowEntryForm(!showEntryForm)} className="rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white">Saisir les notes</button>
      </div>
      {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">{message}</p>}

      {showEntryForm && <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-5">
        <label className="mb-4 block text-sm font-semibold">?valuation
          <select value={selectedEvaluation} onChange={selectEvaluation} className="mt-2 h-11 w-full rounded-xl border px-3">
            <option value="">S?lectionner une ?valuation</option>
            {evaluations.map((evaluation)=>{
              const subject=subjects.find((item)=>item.id===evaluation.subject);
              const classGroup=classes.find((item)=>item.id===evaluation.class_group);
              const period=periods.find((item)=>item.id===evaluation.period);
              return <option key={evaluation.id} value={evaluation.id}>{subject?.name ?? "Mati?re"} ? {evaluation.title} ? {classGroup?.name ?? "Classe"} ? {period?.name ?? "P?riode"}</option>;
            })}
          </select>
        </label>
        {selectedEvaluation && <form onSubmit={saveGrades}>
          <p className="mb-3 text-sm text-slate-500">Les absences et dispenses restent sans note chiffr?e.</p>
          <div className="overflow-x-auto"><table className="w-full text-left text-sm">
            <thead className="border-b text-slate-500"><tr><th className="py-3">Matricule</th><th>?l?ve</th><th>Statut</th><th>Note / {activeEvaluation?.max_score}</th></tr></thead>
            <tbody>{enrolledStudents.map((student)=>{
              const entry=entries[student.id] ?? {score:"",status:"missing" as const};
              return <tr key={student.id} className="border-b border-slate-100">
                <td className="py-3">{student.registration_number}</td>
                <td>{student.first_name} {student.last_name}</td>
                <td><select value={entry.status} onChange={(event)=>updateEntry(student.id,"status",event.target.value)} className="h-10 rounded-lg border px-2">
                  {(Object.keys(statusNames) as Entry["status"][]).map((status)=><option key={status} value={status}>{statusNames[status]}</option>)}
                </select></td>
                <td><input aria-label={`Note de ${student.first_name} ${student.last_name}`} type="number" min="0" max={activeEvaluation?.max_score} step="0.01" value={entry.score} disabled={entry.status!=="present"} onChange={(event)=>updateEntry(student.id,"score",event.target.value)} className="h-10 w-28 rounded-lg border px-2 disabled:bg-slate-100" /></td>
              </tr>;
            })}</tbody>
          </table></div>
          {!enrolledStudents.length && <p className="py-6 text-center text-slate-500">Aucun ?l?ve actif inscrit dans cette classe.</p>}
          <button disabled={saving || !enrolledStudents.length} className="mt-4 rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white disabled:opacity-50">{saving?"Enregistrement...":"Enregistrer la saisie"}</button>
        </form>}
      </section>}

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        {loading ? <p className="py-10 text-center text-slate-500">Chargement...</p> : (
          <div className="overflow-x-auto"><table className="w-full text-left text-sm">
            <thead className="border-b text-slate-500"><tr><th className="py-3">?l?ve</th><th>Mati?re / ?valuation</th><th>Note</th><th>Statut</th><th>Bulletin</th></tr></thead>
            <tbody>{grades.map((grade)=>{
              const student=students.find((item)=>item.id===grade.student);
              const evaluation=evaluations.find((item)=>item.id===grade.evaluation);
              const subject=subjects.find((item)=>item.id===evaluation?.subject);
              return <tr key={grade.id} className="border-b border-slate-100">
                <td className="py-4">{student?`${student.first_name} ${student.last_name}`:grade.student}</td>
                <td>{subject?.name ?? "Mati?re"}{evaluation ? ` ? ${evaluation.title}` : ""}</td>
                <td>{grade.score===null?"?":`${grade.score}/${evaluation?.max_score ?? 20}`}</td>
                <td>{statusNames[grade.status as Entry["status"]] ?? grade.status}</td>
                <td>{student&&activePeriod&&<button onClick={()=>downloadReport(student,activePeriod.id)} className="font-semibold text-blue-700">T?l?charger PDF</button>}</td>
              </tr>;
            })}</tbody>
          </table></div>
        )}
        {!loading && !grades.length && <p className="py-8 text-center text-slate-500">Aucune note saisie.</p>}
      </section>
    </main>
  );
}
