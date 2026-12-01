import { useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { apiPost } from '../api/client'

// Le restaurant saisit le code montré par le bénéficiaire (GL-1234 ou 1234)
export default function PickupForm({ onDone }) {
  const [code, setCode] = useState('')
  const [result, setResult] = useState(null)   // { ok, text }
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (!code.trim()) return
    setBusy(true)
    try {
      const r = await apiPost('/api/restaurant/pickups/verify', { code })
      setResult({ ok: true, text: `${r.code} validé : ${r.who} récupère « ${r.offer} ». +10 points.` })
      setCode('')
      onDone?.()
    } catch (err) {
      setResult({ ok: false, text: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <form onSubmit={submit} className="flex gap-2">
        <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} aria-label="Code de retrait" placeholder="GL-0000"
          className="w-36 rounded-full bg-forest px-4 py-3 font-display tracking-widest outline-none focus:ring-2 focus:ring-sun" />
        <button disabled={busy} className="rounded-full bg-ivory px-6 py-3 font-bold text-forest disabled:opacity-60">{busy ? '…' : 'Valider'}</button>
      </form>
      {result && (
        <p role="status" className={`mt-3 flex items-start gap-2 text-sm ${result.ok ? 'text-glean' : 'text-sun'}`}>
          {result.ok && <CheckCircle2 size={18} className="shrink-0" />}{result.text}
        </p>
      )}
    </div>
  )
}
