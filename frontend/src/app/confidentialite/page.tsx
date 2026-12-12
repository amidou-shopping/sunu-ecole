export default function ConfidentialitePage() {
  return (
    <main className="min-h-screen bg-[#f5f7fb] px-6 py-16">
      <article className="mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white p-8 md:p-12">
        <p className="text-sm font-semibold text-blue-700">Sama?cole</p>
        <h1 className="mt-3 text-4xl font-bold">Politique de confidentialit?</h1>
        <div className="mt-8 space-y-6 text-slate-600">
          <section><h2 className="font-bold text-slate-900">Donn?es collect?es</h2><p className="mt-2 leading-7">Sama?cole traite les donn?es n?cessaires ? la gestion scolaire : identit? des ?l?ves, responsables l?gaux, inscriptions, r?sultats, pr?sences, paiements et communications.</p></section>
          <section><h2 className="font-bold text-slate-900">Mineurs</h2><p className="mt-2 leading-7">La collecte des donn?es relatives aux ?l?ves mineurs est encadr?e par les r?gles applicables au S?n?gal. Les ?tablissements doivent obtenir les autorisations requises aupr?s des repr?sentants l?gaux.</p></section>
          <section><h2 className="font-bold text-slate-900">Vos droits</h2><p className="mt-2 leading-7">Les personnes concern?es peuvent demander l'acc?s, la rectification ou la limitation du traitement aupr?s de leur ?tablissement ou du d?l?gu? d?sign? par Sama?cole.</p></section>
          <section><h2 className="font-bold text-slate-900">S?curit? et conservation</h2><p className="mt-2 leading-7">Les dur?es exactes de conservation, le lieu d'h?bergement et les sous-traitants seront confirm?s avant la mise en production du pilote conform?ment aux exigences de la CDP.</p></section>
        </div>
      </article>
    </main>
  );
}
