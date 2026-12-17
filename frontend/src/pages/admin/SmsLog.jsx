import { useState } from 'react'
import AdminLayout from '../../components/AdminLayout'
import Card from '../../components/Card'
import StatusBadge from '../../components/StatusBadge'
import { smsLog } from '../../data/mockData'

export default function SmsLog() {
  const [dir, setDir] = useState('Tous')
  const shown = smsLog.filter((s) => dir === 'Tous' || s.dir === dir)

  return (
    <AdminLayout>
      <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Journal des SMS</h1>
      <p className="mt-2 text-ivory/70">Traçabilité de chaque SMS envoyé ou reçu. En phase de test, les envois sont simulés.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {[['Envoyés', smsLog.filter((s) => s.dir === 'envoyé').length], ['Reçus', smsLog.filter((s) => s.dir === 'reçu').length], ['Échecs', smsLog.filter((s) => s.status === 'échec').length]].map(([l, v]) => (
          <Card key={l}><p className="font-display text-4xl font-extrabold">{v}</p><p className="text-sm text-ivory/60">{l}</p></Card>
        ))}
      </div>

      <Card title="Messages" className="mt-4"
        action={
          <div className="flex gap-2">
            {['Tous', 'envoyé', 'reçu'].map((d) => (
              <button key={d} onClick={() => setDir(d)} aria-pressed={dir === d} className={`rounded-full px-3 py-1 text-xs font-medium ${dir === d ? 'bg-ivory text-forest' : 'border border-ivory/25'}`}>{d}</button>
            ))}
          </div>
        }>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-ivory/60"><tr><th className="pb-2">Date</th><th>Sens</th><th>Bénéficiaire</th><th>Contenu</th><th>Statut</th></tr></thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s.id} className="border-t border-ivory/10">
                  <td className="whitespace-nowrap py-3">{s.date}</td>
                  <td><StatusBadge status={s.dir} /></td>
                  <td>{s.who}</td>
                  <td className="max-w-xs">{s.text}</td>
                  <td><StatusBadge status={s.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </AdminLayout>
  )
}