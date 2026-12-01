import { Fragment, useState } from 'react'
import { FileText, CheckCircle2, ShieldCheck, Store } from 'lucide-react'
import AdminLayout from '../../components/AdminLayout'
import Card from '../../components/Card'
import ApiState from '../../components/ApiState'
import { useApi } from '../../hooks/useApi'
import { apiPatch, apiGetFileUrl } from '../../api/client'

const sent = (d) => new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })

function Details({ details }) {
  return (
    <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 text-sm text-ivory/70">
      {Object.entries(details).map(([k, v]) => (
        <Fragment key={k}><dt className="text-ivory/50">{k}</dt><dd>{v}</dd></Fragment>
      ))}
    </dl>
  )
}

function Buttons({ p, decide }) {
  return (
    <div className="flex gap-2 sm:flex-col">
      <button onClick={() => decide(p, true)} className="rounded-full bg-glean px-5 py-2 text-sm font-bold text-forest">Valider</button>
      <button onClick={() => decide(p, false)} className="rounded-full border border-ivory/30 px-5 py-2 text-sm">Refuser</button>
    </div>
  )
}

export default function Validations() {
  const { data, error, loading, setData } = useApi('/api/admin/pending')
  const [msg, setMsg] = useState('')
  const list = data || []
  const proofs = list.filter((p) => p.role === 'beneficiaire')
  const restos = list.filter((p) => p.role === 'restaurant')

  // Ouvre le justificatif dans un nouvel onglet (fichier protégé : on passe par l'API avec le jeton)
  const openProof = async (p) => {
    const tab = window.open('', '_blank')
    try {
      const url = await apiGetFileUrl(`/api/admin/accounts/${p.id}/proof`)
      if (tab) tab.location.replace(url)
      else window.open(url, '_blank')
    } catch (err) {
      tab?.close()
      setMsg(err.message)
    }
  }

  const decide = async (p, ok) => {
    try {
      await apiPatch(`/api/admin/accounts/${p.id}/status`, { status: ok ? 'actif' : 'refuse' })
      setData((l) => l.filter((x) => x.id !== p.id))
      setMsg(ok ? `Compte de ${p.name} validé : la connexion est maintenant possible.` : `Demande de ${p.name} refusée.`)
    } catch (err) {
      setMsg(err.message)
    }
  }

  return (
    <AdminLayout>
      <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Validations</h1>
      <p className="mt-2 text-ivory/70">Vérifiez les justificatifs et les commerces avant d'activer les comptes.</p>
      {msg && <p role="status" className="mt-4 flex items-start gap-2 rounded-xl border border-glean/60 p-3 text-sm text-glean"><CheckCircle2 size={18} className="shrink-0" />{msg}</p>}

      <ApiState loading={loading} error={error}>
        <Card title={`Justificatifs (${proofs.length})`} icon={ShieldCheck} className="mt-6">
          {proofs.length === 0 ? <p className="text-ivory/70">Aucun justificatif en attente.</p> : (
            <ul className="space-y-4">
              {proofs.map((p) => (
                <li key={p.id} className="grid gap-4 rounded-xl border border-ivory/10 p-4 sm:grid-cols-[160px_1fr_auto]">
                  <button onClick={() => openProof(p)} className="flex h-28 flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-ivory/25 text-center text-xs text-ivory/70 hover:border-sun hover:text-sun">
                    <FileText size={26} />Ouvrir le {p.proof?.type === 'pdf' ? 'PDF' : 'scan'}<br />(réservé à l'admin)
                  </button>
                  <div>
                    <p className="font-display text-xl font-semibold">{p.name}</p>
                    <p className="text-sm text-ivory/60">{p.email} · {p.phone || 'sans téléphone'} · {p.city} · reçu le {sent(p.date)}</p>
                    <Details details={p.details} />
                  </div>
                  <Buttons p={p} decide={decide} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title={`Restaurants (${restos.length})`} icon={Store} className="mt-4">
          {restos.length === 0 ? <p className="text-ivory/70">Aucun commerce en attente.</p> : (
            <ul className="space-y-3">
              {restos.map((r) => (
                <li key={r.id} className="grid gap-4 rounded-xl border border-ivory/10 p-4 sm:grid-cols-[1fr_auto]">
                  <div>
                    <p className="font-display text-xl font-semibold">{r.name}</p>
                    <p className="text-sm text-ivory/60">{r.email} · {r.city} · demande du {sent(r.date)}</p>
                    <Details details={r.details} />
                  </div>
                  <Buttons p={r} decide={decide} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </ApiState>
    </AdminLayout>
  )
}
