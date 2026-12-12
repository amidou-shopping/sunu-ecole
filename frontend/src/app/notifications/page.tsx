"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

type Notification = { id: string; recipient: string; channel: string; subject: string; message: string; status: string; sent_at: string | null; error: string; };
type User = { id: string; username: string; first_name: string; last_name: string; phone: string; role: string; };

const api = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

async function apiFetch(path: string, options: RequestInit = {}) {
  const token = localStorage.getItem("samaecole_access");
  const r = await fetch(`${api}${path}`, { ...options, headers: { Authorization: `Bearer ${token}`, ...(options.headers || {}) } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof data?.detail === "string" ? data.detail : JSON.stringify(data));
  return data;
}

const TEMPLATES: Record<string, string> = {
  "": "",
  absence: "Bonjour, nous vous informons que votre enfant a ?t? absent(e) aujourd'hui. Merci de contacter l'?tablissement pour justification.",
  retard: "Bonjour, votre enfant est arriv?(e) en retard aujourd'hui. Merci d'en prendre connaissance.",
  impaye: "Bonjour, un rappel aimable concernant les frais scolaires: un paiement reste d?. Merci de r?gulariser d?s que possible ou de contacter l'administration.",
  reunion: "Bonjour, l'?tablissement vous convie ? une r?union. Merci de confirmer votre disponibilit? aupr?s de l'administration.",
};

export default function NotificationsPage() {
  const [items, setItems] = useState<Notification[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [text, setText] = useState("");

  async function load() {
    const token = localStorage.getItem("samaecole_access");
    if (!token) { window.location.href = "/connexion"; return; }
    try {
      const [n, u] = await Promise.all([apiFetch("/notifications/"), apiFetch("/users/")]);
      setItems(n.results ?? n);
      setUsers(u.results ?? u);
      setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "Erreur de chargement."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  async function createNotification(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const payload = { recipient: fd.get("recipient"), channel: fd.get("channel"), subject: fd.get("subject") || "", message: text };
    try {
      await apiFetch("/notifications/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      setMessage("Notification cr?e (envoi SMS tent? si configur?).");
      form.reset();
      setText("");
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Cr?ation impossible."); }
  }

  async function resend(id: string) {
    try {
      await apiFetch(`/notifications/${id}/send/`, { method: "POST" });
      setMessage("Tentative d'envoi effectu?e.");
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Envoi impossible."); }
  }

  const userLabel = (id: string) => {
    const u = users.find(x => x.id === id);
    return u ? `${u.first_name} ${u.last_name} (${u.username}${u.phone ? `, ${u.phone}` : ""})` : id;
  };

  return (
    <main className="min-h-screen bg-[#f5f7fb] p-6 md:ml-64 md:p-8">
      <aside className="fixed left-0 top-0 hidden h-screen w-64 border-r border-slate-200 bg-white p-5 md:block">
        <div className="flex items-center gap-3 text-lg font-bold"><span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-700 text-white">S</span>Sama?cole</div>
        <nav className="mt-10 space-y-2 text-sm">
          {[["Tableau de bord","/tableau-de-bord"],["?l?ves","/eleves"],["Classes","/classes"],["Notes","/notes"],["Absences","/absences"],["Paiements","/paiements"],["Personnel","/personnel"],["Utilisateurs","/utilisateurs"],["Notifications","/notifications"]].map(([item,href]) => (
            <Link key={item} href={href} className={`block rounded-xl px-4 py-3 ${href==="/notifications"?"bg-blue-50 font-bold text-blue-700":"text-slate-600 hover:bg-slate-50"}`}>{item}</Link>
          ))}
        </nav>
      </aside>

      <div className="mb-8">
        <p className="text-sm text-slate-500"><Link href="/tableau-de-bord">Tableau de bord</Link> / Notifications</p>
        <h1 className="mt-2 text-3xl font-bold">Notifications</h1>
        <p className="mt-1 text-sm text-slate-500">Envoyez des SMS/notifications et suivez les statuts d&apos;envoi.</p>
      </div>

      {error && <p className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {message && <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">{message}</p>}

      <form onSubmit={createNotification} className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 md:grid-cols-2">
        <h2 className="font-bold md:col-span-2">Nouvelle notification</h2>
        <select name="recipient" required defaultValue="" className="h-11 rounded-xl border px-3">
          <option value="" disabled>Destinataire</option>
          {users.map(u => <option key={u.id} value={u.id}>{u.first_name} {u.last_name} ({u.username}) {u.phone ? `- ${u.phone}` : "- sans t?l?phone"}</option>)}
        </select>
        <select name="channel" defaultValue="sms" className="h-11 rounded-xl border px-3">
          <option value="sms">SMS</option>
          <option value="email">E-mail</option>
        </select>
        <select defaultValue="" onChange={(e)=>setText(TEMPLATES[e.target.value] ?? "")} className="h-11 rounded-xl border px-3 md:col-span-2">
          <option value="">Mod?le de message (optionnel)</option>
          <option value="absence">Absence ?l?ve</option>
          <option value="retard">Retard ?l?ve</option>
          <option value="impaye">Rappel paiement / impay?</option>
          <option value="reunion">Convocation / r?union</option>
        </select>
        <input name="subject" placeholder="Sujet (optionnel)" className="h-11 rounded-xl border px-3 md:col-span-2" />
        <textarea name="message" required value={text} onChange={(e)=>setText(e.target.value)} placeholder="Message" className="min-h-28 rounded-xl border px-3 py-2 md:col-span-2" />
        <div className="md:col-span-2"><button className="rounded-xl bg-blue-700 px-5 py-2 font-semibold text-white">Cr?er / Envoyer</button></div>
      </form>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="mb-4 font-bold">Historique</h2>
        {loading ? <p className="py-6 text-center text-slate-500">Chargement...</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-slate-500"><tr><th className="py-3">Destinataire</th><th>Canal</th><th>Message</th><th>Statut</th><th>Action</th></tr></thead>
              <tbody>
                {items.map((n) => (
                  <tr key={n.id} className="border-b border-slate-100 align-top">
                    <td className="py-3">{userLabel(n.recipient)}</td>
                    <td>{n.channel.toUpperCase()}</td>
                    <td><div className="max-w-md whitespace-pre-wrap">{n.message}</div>{n.error && <div className="mt-1 text-xs text-red-600">{n.error}</div>}</td>
                    <td><span className={`rounded-full px-2 py-1 text-xs font-semibold ${n.status === "sent" ? "bg-emerald-50 text-emerald-700" : n.status === "failed" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>{n.status}</span></td>
                    <td>{n.status !== "sent" && <button onClick={() => resend(n.id)} className="text-sm font-semibold text-blue-700">Renvoyer</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!items.length && <p className="py-6 text-center text-slate-500">Aucune notification.</p>}
          </div>
        )}
      </section>
      <p className="mt-4 text-xs text-slate-500">Le SMS r?el n?cessite la configuration serveur : <code>SAMA_ECOLE_SMS_URL</code>, <code>SAMA_ECOLE_SMS_TOKEN</code>, <code>SAMA_ECOLE_SMS_SENDER</code>.</p>
    </main>
  );
}
