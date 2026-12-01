import { useState } from 'react'
import { Search } from 'lucide-react'
import AdminLayout from '../../components/AdminLayout'
import Card from '../../components/Card'
import StatusBadge from '../../components/StatusBadge'
import ApiState from '../../components/ApiState'
import { useApi } from '../../hooks/useApi'
import { apiPatch } from '../../api/client'

const ROLE_LABELS = { beneficiaire: 'bénéficiaire', restaurant: 'restaurateur' }

export default function Users() {
  const { data, error, loading, setData } = useApi('/api/admin/users')
  const [q, setQ] = useState('')
  const [role, setRole] = useState('Tous')
  const [msg, setMsg] = useState('')

  const list = (data || []).map((u) => ({ ...u, roleLabel: ROLE_LABELS[u.role] || u.role }))
  const shown = list.filter((u) => (role === 'Tous' || u.roleLabel === role) && `${u.name} ${u.email}`.toLowerCase().includes(q.toLowerCase()))

  const toggle = async (u) => {
    const status = u.status === 'actif' ? 'suspendu' : 'actif'
    if (status === 'suspendu' && !window.confirm(`Suspendre le compte de ${u.name} ? La session sera coupée immédiatement.`)) return
    try {
      await apiPatch(`/api/admin/accounts/${u.id}/status`, { status })
      setData((l) => l.map((x) => (x.id === u.id ? { ...x, status } : x)))
      setMsg('')
    } catch (err) {
      setMsg(err.message)
    }
  }

  return (
    <AdminLayout>
      <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Utilisateurs</h1>
      {msg && <p role="alert" className="mt-4 text-sm text-sun">{msg}</p>}

      <Card title={`Comptes (${shown.length})`} className="mt-6"
        action={
          <div className="flex flex-wrap gap-2">
            <label className="flex items-center gap-2 rounded-full border border-ivory/25 px-3 py-1.5 text-sm"><Search size={14} />
              <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher un utilisateur" placeholder="Rechercher" className="w-32 bg-transparent outline-none placeholder:text-ivory/50" /></label>
            <select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Filtrer par rôle" className="rounded-full border border-ivory/25 bg-forest px-3 py-1.5 text-sm">
              {['Tous', 'bénéficiaire', 'restaurateur'].map((r) => <option key={r}>{r}</option>)}
            </select>
          </div>
        }>
        <ApiState loading={loading} error={error}>
          {shown.length === 0 ? <p className="text-ivory/70">Aucun compte validé pour l'instant.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="text-ivory/60"><tr><th className="pb-2">Nom</th><th>E-mail</th><th>Rôle</th><th>Ville</th><th>Statut</th><th /></tr></thead>
                <tbody>
                  {shown.map((u) => (
                    <tr key={u.id} className="border-t border-ivory/10">
                      <td className="py-3 font-medium">{u.name}</td>
                      <td>{u.email}</td>
                      <td>{u.roleLabel}</td>
                      <td>{u.city}</td>
                      <td><StatusBadge status={u.status} /></td>
                      <td className="text-right">
                        <button onClick={() => toggle(u)} className="rounded-full border border-ivory/30 px-3 py-1 text-xs hover:bg-ivory/10">{u.status === 'actif' ? 'Suspendre' : 'Réactiver'}</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ApiState>
        <p className="mt-3 text-xs text-ivory/50">Les numéros de téléphone sont des données sensibles : ils n'apparaissent pas dans cette liste.</p>
      </Card>
    </AdminLayout>
  )
}
