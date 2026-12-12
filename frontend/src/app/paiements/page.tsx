"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";

type Student = {id: string; first_name: string; last_name: string; registration_number: string};
type Payment = {
  id: string;
  student: string;
  amount: string;
  payment_date: string;
  payment_method: string;
  reference: string;
  status: string;
};

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

export default function PaiementsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadData = useCallback(async () => {
    const token = localStorage.getItem("samaecole_access");
    if (!token) {
      setError("Connectez-vous pour consulter les paiements.");
      return;
    }
    const headers = {Authorization: `Bearer ${token}`};
    try {
      const [studentResponse, paymentResponse] = await Promise.all([
        fetch(`${apiUrl}/students/`, {headers}),
        fetch(`${apiUrl}/payments/`, {headers}),
      ]);
      if (!studentResponse.ok || !paymentResponse.ok) throw new Error("Impossible de charger les donn?es financi?res.");
      const studentData = await studentResponse.json();
      const paymentData = await paymentResponse.json();
      setStudents(studentData.results ?? studentData);
      setPayments(paymentData.results ?? paymentData);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Erreur de chargement.");
    }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  async function createPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const token = localStorage.getItem("samaecole_access");
    if (!token) return setError("Connectez-vous avant d'enregistrer un paiement.");
    const values = Object.fromEntries(new FormData(formElement).entries());
    try {
      const response = await fetch(`${apiUrl}/payments/`, {
        method: "POST",
        headers: {Authorization: `Bearer ${token}`, "Content-Type": "application/json"},
        body: JSON.stringify(values),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(JSON.stringify(data));
      formElement.reset();
      setShowForm(false);
      setMessage(`Paiement enregistr?. Re?u ${data.receipt?.number ?? "cr??"}.`);
      await loadData();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "L'enregistrement a ?chou?.");
    }
  }

  async function downloadReceipt(paymentId: string) {
    const token = localStorage.getItem("samaecole_access");
    if (!token) return setError("Connectez-vous pour t?l?charger le re?u.");
    try {
      const receiptResponse = await fetch(`${apiUrl}/receipts/?payment=${paymentId}`, {
        headers: {Authorization: `Bearer ${token}`},
      });
      if (!receiptResponse.ok) throw new Error("Impossible de trouver le re?u.");
      const receiptData = await receiptResponse.json();
      const receipt = (receiptData.results ?? receiptData)[0];
      if (!receipt) throw new Error("Aucun re?u disponible pour ce paiement.");
      const pdfResponse = await fetch(`${apiUrl}/receipts/${receipt.id}/pdf/`, {
        headers: {Authorization: `Bearer ${token}`},
      });
      if (!pdfResponse.ok) throw new Error("Le t?l?chargement du re?u a ?chou?.");
      const url = URL.createObjectURL(await pdfResponse.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `${receipt.number}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Le t?l?chargement a ?chou?.");
    }
  }

  const confirmedTotal = payments.filter((payment)=>payment.status==="confirmed").reduce((total,payment)=>total+Number(payment.amount),0);

  return (
    <main className="min-h-screen bg-[#f5f7fb] p-6 md:ml-64 md:p-8">
      <div className="mb-8 flex items-center justify-between gap-3">
        <div><p className="text-sm text-slate-500"><Link href="/tableau-de-bord">Tableau de bord</Link> / Finances</p><h1 className="mt-2 text-3xl font-bold">Paiements</h1></div>
        <button onClick={()=>setShowForm(!showForm)} className="rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white">Enregistrer un paiement</button>
      </div>
      {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">{message}</p>}
      {showForm && <form onSubmit={createPayment} className="mb-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 md:grid-cols-2">
        <select required name="student" defaultValue="" className="h-11 rounded-xl border px-3"><option value="" disabled>Choisir l'?l?ve</option>{students.map((student)=><option key={student.id} value={student.id}>{student.registration_number} ? {student.first_name} {student.last_name}</option>)}</select>
        <input required name="amount" type="number" min="1" step="1" placeholder="Montant en FCFA" className="h-11 rounded-xl border px-3" />
        <input required name="payment_date" type="date" className="h-11 rounded-xl border px-3" />
        <select required name="payment_method" className="h-11 rounded-xl border px-3"><option value="cash">Esp?ces</option><option value="transfer">Virement</option><option value="mobile_manual">Paiement mobile (enregistr?)</option></select>
        <input required name="reference" placeholder="R?f?rence" className="h-11 rounded-xl border px-3" />
        <button className="rounded-xl bg-blue-700 px-5 py-2 font-semibold text-white">Valider le paiement</button>
      </form>}
      <div className="mb-5 grid gap-4 md:grid-cols-3">
        {[["Encaissements confirm?s",`${confirmedTotal.toLocaleString("fr-FR")} FCFA`],["Transactions",String(payments.length)],["?l?ves",String(students.length)]].map(([label,value])=><article key={label} className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold">{value}</p></article>)}
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="overflow-x-auto"><table className="w-full text-left text-sm">
          <thead className="border-b text-slate-500"><tr><th className="py-3">R?f?rence</th><th>?l?ve</th><th>Montant</th><th>Date</th><th>Statut</th><th>Re?u</th></tr></thead>
          <tbody>{payments.map((payment)=>{
            const student = students.find((item)=>item.id===payment.student);
            return <tr key={payment.id} className="border-b border-slate-100"><td className="py-4 font-semibold">{payment.reference}</td><td>{student?`${student.first_name} ${student.last_name}`:payment.student}</td><td>{Number(payment.amount).toLocaleString("fr-FR")} FCFA</td><td>{payment.payment_date}</td><td>{payment.status}</td><td><button onClick={()=>downloadReceipt(payment.id)} className="font-semibold text-blue-700">PDF</button></td></tr>;
          })}</tbody>
        </table></div>
        {!payments.length && <p className="py-8 text-center text-slate-500">Aucun paiement enregistr?.</p>}
      </section>
    </main>
  );
}
