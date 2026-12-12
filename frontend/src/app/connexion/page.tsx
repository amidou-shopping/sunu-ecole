"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";

const api = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

export default function Connexion() {
  const [mode, setMode] = useState<"password" | "otp">("password");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [phone, setPhone] = useState("");
  const [otpSent, setOtpSent] = useState(false);

  async function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const identity = String(form.get("username") ?? "").trim();
    const credentials = /^\+?[\d\s()-]{8,}$/.test(identity)
      ? { phone: identity, password: form.get("password") }
      : { username: identity, password: form.get("password") };
    try {
      const response = await fetch(`${api}/auth/login/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.detail || "Identifiants incorrects.");
      localStorage.setItem("samaecole_access", data.access);
      localStorage.setItem("samaecole_refresh", data.refresh);
      localStorage.setItem("samaecole_role", data.user?.role ?? "");
      window.location.href = data.user?.role === "parent" ? "/parent" : "/tableau-de-bord";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur de connexion.");
    } finally {
      setLoading(false);
    }
  }

  async function requestOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setInfo("");
    try {
      const response = await fetch(`${api}/auth/phone/request/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.detail || "Impossible d'envoyer le code.");
      setOtpSent(true);
      setInfo(data.development_code ? `Code de test (DEV) : ${data.development_code}` : "Code SMS envoyé.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur d'envoi du code.");
    } finally {
      setLoading(false);
    }
  }

  async function verifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch(`${api}/auth/phone/verify/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code: String(form.get("code") ?? "").trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.detail || "Code invalide.");
      localStorage.setItem("samaecole_access", data.access);
      localStorage.setItem("samaecole_refresh", data.refresh);
      localStorage.setItem("samaecole_role", "parent");
      window.location.href = "/parent";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur de vérification.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Link href="/" className="flex items-center gap-3 text-xl font-bold"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-600">S</span>SamaÉcole</Link>
        <div><p className="max-w-md text-4xl font-bold leading-tight">Une école organisée, des familles informées.</p><p className="mt-5 text-slate-400">Accédez à votre espace en toute sécurité.</p></div>
        <p className="text-sm text-slate-500">© 2026 SamaÉcole</p>
      </section>
      <section className="grid place-items-center bg-white px-6">
        <div className="w-full max-w-md">
          <h1 className="text-3xl font-bold">Content de vous revoir</h1>
          <p className="mt-2 text-slate-500">Connectez-vous à votre établissement.</p>

          <div className="mt-6 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 text-sm font-medium">
            <button type="button" onClick={() => { setMode("password"); setError(""); setInfo(""); }} className={`rounded-lg px-3 py-2 ${mode === "password" ? "bg-white shadow" : "text-slate-600"}`}>Mot de passe</button>
            <button type="button" onClick={() => { setMode("otp"); setError(""); setInfo(""); }} className={`rounded-lg px-3 py-2 ${mode === "otp" ? "bg-white shadow" : "text-slate-600"}`}>Parent (SMS)</button>
          </div>

          {error && <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
          {info && <div className="mt-6 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-700">{info}</div>}

          {mode === "password" ? (
            <form onSubmit={submitPassword}>
              <label className="mt-6 block text-sm font-semibold">Nom d'utilisateur ou téléphone
                <input name="username" required className="mt-2 h-12 w-full rounded-xl border border-slate-300 px-4 outline-none focus:border-blue-600" />
              </label>
              <label className="mt-5 block text-sm font-semibold">Mot de passe
                <input name="password" type="password" required className="mt-2 h-12 w-full rounded-xl border border-slate-300 px-4 outline-none focus:border-blue-600" />
              </label>
              <button disabled={loading} className="mt-6 h-12 w-full rounded-xl bg-blue-700 font-semibold text-white disabled:opacity-60">
                {loading ? "Connexion..." : "Se connecter"}
              </button>
            </form>
          ) : (
            <div className="mt-6 space-y-4">
              <form onSubmit={requestOtp} className="space-y-4">
                <label className="block text-sm font-semibold">Numéro de téléphone
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} required placeholder="+221..." className="mt-2 h-12 w-full rounded-xl border border-slate-300 px-4 outline-none focus:border-blue-600" />
                </label>
                <button disabled={loading} className="h-12 w-full rounded-xl bg-slate-900 font-semibold text-white disabled:opacity-60">
                  {loading ? "Envoi..." : otpSent ? "Renvoyer le code" : "Recevoir le code SMS"}
                </button>
              </form>
              {otpSent && (
                <form onSubmit={verifyOtp} className="space-y-4">
                  <label className="block text-sm font-semibold">Code reçu par SMS
                    <input name="code" required inputMode="numeric" maxLength={6} className="mt-2 h-12 w-full rounded-xl border border-slate-300 px-4 tracking-[0.3em] outline-none focus:border-blue-600" />
                  </label>
                  <button disabled={loading} className="h-12 w-full rounded-xl bg-blue-700 font-semibold text-white disabled:opacity-60">
                    {loading ? "Vérification..." : "Valider le code"}
                  </button>
                </form>
              )}
            </div>
          )}

          <Link href="/" className="mt-6 block text-center text-sm font-semibold text-blue-700">Retour à l'accueil</Link>
        </div>
      </section>
    </main>
  );
}
