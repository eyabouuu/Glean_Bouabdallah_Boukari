import { useState } from 'react'
import { FileText, CheckCircle2, ShieldCheck, Store } from 'lucide-react'
import AdminLayout from '../../components/AdminLayout'
import Card from '../../components/Card'
import { pendingProofs, pendingRestaurants } from '../../data/mockData'

export default function Validations() {
  const [proofs, setProofs] = useState(pendingProofs)
  const [restos, setRestos] = useState(pendingRestaurants)
  const [msg, setMsg] = useState('')

  const decideProof = (p, ok) => {
    setProofs((l) => l.filter((x) => x.id !== p.id))
    setMsg(ok
      ? `Compte de ${p.name} validé. Le scan a été supprimé, seul le statut est conservé.`
      : `Demande de ${p.name} refusée. Le scan a été supprimé.`)
  }
  const decideResto = (r, ok) => {
    setRestos((l) => l.filter((x) => x.id !== r.id))
    setMsg(ok ? `${r.name} validé : le commerce peut publier des dons.` : `${r.name} refusé.`)
  }

  return (
    <AdminLayout>
      <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Validations</h1>
      <p className="mt-2 text-ivory/70">Vérifiez les justificatifs et les commerces avant d'activer les comptes.</p>
      {msg && <p role="status" className="mt-4 flex items-start gap-2 rounded-xl border border-glean/60 p-3 text-sm text-glean"><CheckCircle2 size={18} className="shrink-0" />{msg}</p>}

      <Card title={`Justificatifs (${proofs.length})`} icon={ShieldCheck} className="mt-6">
        {proofs.length === 0 ? <p className="text-ivory/70">Aucun justificatif en attente.</p> : (
          <ul className="space-y-4">
            {proofs.map((p) => (
              <li key={p.id} className="grid gap-4 rounded-xl border border-ivory/10 p-4 sm:grid-cols-[160px_1fr_auto]">
                <div className="flex h-28 flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-ivory/25 text-center text-xs text-ivory/60">
                  <FileText size={26} />Aperçu du scan<br />(réservé à l'admin)
                </div>
                <div>
                  <p className="font-display text-xl font-semibold">{p.name}</p>
                  <p className="text-sm text-ivory/70">{p.type}</p>
                  <p className="text-sm text-ivory/60">{p.zone} · reçu {p.sent.toLowerCase()}</p>
                </div>
                <div className="flex gap-2 sm:flex-col">
                  <button onClick={() => decideProof(p, true)} className="rounded-full bg-glean px-5 py-2 text-sm font-bold text-forest">Valider</button>
                  <button onClick={() => decideProof(p, false)} className="rounded-full border border-ivory/30 px-5 py-2 text-sm">Refuser</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title={`Restaurants (${restos.length})`} icon={Store} className="mt-4">
        {restos.length === 0 ? <p className="text-ivory/70">Aucun commerce en attente.</p> : (
          <ul className="space-y-3">
            {restos.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ivory/10 p-4">
                <div><p className="font-display text-xl font-semibold">{r.name}</p><p className="text-sm text-ivory/60">{r.kind} · {r.city} · demande {r.sent.toLowerCase()}</p></div>
                <div className="flex gap-2">
                  <button onClick={() => decideResto(r, true)} className="rounded-full bg-glean px-5 py-2 text-sm font-bold text-forest">Valider</button>
                  <button onClick={() => decideResto(r, false)} className="rounded-full border border-ivory/30 px-5 py-2 text-sm">Refuser</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </AdminLayout>
  )
}