export default function StatutPage() {
  const checks = [
    ["API", "Op?rationnelle"],
    ["Base de donn?es", "Connect?e"],
    ["Sauvegardes", "? configurer sur l'h?bergement"],
    ["SMS", "Int?gration fournisseur requise"],
  ];
  return (
    <main className="grid min-h-screen place-items-center bg-[#f5f7fb] p-6">
      <section className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-blue-700 text-white">S</span><div><p className="text-sm text-slate-500">Sama?cole</p><h1 className="text-2xl font-bold">Statut du service</h1></div></div>
        <div className="space-y-3">{checks.map(([name,status])=>(
          <div key={name} className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-3"><span className="text-sm font-medium">{name}</span><span className="text-sm font-bold text-emerald-700">{status}</span></div>
        ))}</div>
      </section>
    </main>
  );
}
