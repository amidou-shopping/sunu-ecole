import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen bg-[#f5f8fc] text-slate-950">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <Link href="/" className="flex items-center gap-3 text-xl font-bold">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-700 text-white">S</span>
          Sama?cole
        </Link>
        <div className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
          <a href="#fonctionnalites">Fonctionnalit?s</a>
          <a href="#tarifs">Tarifs</a>
          <Link href="/connexion">Connexion</Link>
        </div>
        <Link href="/connexion" className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-700/20">
          Essayer gratuitement
        </Link>
      </nav>

      <section className="mx-auto grid max-w-7xl items-center gap-10 px-6 py-16 md:grid-cols-[1.05fr_.95fr] md:py-24">
        <div>
          <div className="mb-6 inline-flex rounded-full border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700">
            Con?u pour les ?tablissements s?n?galais
          </div>
          <h1 className="max-w-3xl text-5xl font-bold leading-[1.08] tracking-tight md:text-6xl">
            La gestion scolaire, <span className="text-blue-700">simple et centralis?e.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
            Inscriptions, notes, bulletins, paiements et communication parents ? tout votre ?tablissement dans une seule plateforme.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/connexion" className="rounded-xl bg-blue-700 px-6 py-4 font-semibold text-white shadow-xl shadow-blue-700/20">
              Demander une d?monstration
            </Link>
            <a href="#fonctionnalites" className="rounded-xl border border-slate-300 bg-white px-6 py-4 font-semibold">D?couvrir</a>
          </div>
        </div>
        <div className="rounded-[2rem] border border-slate-200 bg-white p-4 shadow-2xl shadow-slate-300/40">
          <div className="rounded-[1.5rem] bg-slate-950 p-5 text-white">
            <div className="mb-6 flex items-center justify-between">
              <div><p className="text-xs text-slate-400">?tablissement</p><p className="font-semibold">?cole Pilote de Dakar</p></div>
              <div className="h-9 w-9 rounded-full bg-blue-600" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[["1 248","?l?ves"],["42","Classes"],["96%","Pr?sence"]].map(([value,label]) => (
                <div key={label} className="rounded-2xl bg-white/10 p-4"><p className="text-2xl font-bold">{value}</p><p className="mt-1 text-xs text-slate-400">{label}</p></div>
              ))}
            </div>
            <div className="mt-4 rounded-2xl bg-white p-4 text-slate-900">
              <p className="mb-4 text-sm font-bold">Vue des paiements</p>
              <div className="h-28 rounded-xl bg-gradient-to-r from-blue-50 via-blue-100 to-emerald-100 p-4">
                <div className="flex h-full items-end gap-2">{[45,70,52,88,64,78,92].map((h,i)=><div key={i} className="flex-1 rounded-t-md bg-blue-600" style={{height:`${h}%`}} />)}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="fonctionnalites" className="mx-auto max-w-7xl px-6 pb-20">
        <div className="grid gap-4 md:grid-cols-4">
          {[["Inscriptions","Dossiers complets et matricules uniques"],["P?dagogie","Notes, moyennes et bulletins PDF"],["Finances","Frais, paiements, re?us et impay?s"],["Parents","Suivi en temps r?el sur t?l?phone"]].map(([title,text]) => (
            <article key={title} className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="mb-5 h-2 w-10 rounded-full bg-blue-600" />
              <h2 className="font-bold">{title}</h2><p className="mt-2 text-sm leading-6 text-slate-500">{text}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
