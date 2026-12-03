import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Upload, CheckCircle2, MessageSquare, PackageOpen, Sparkles, Loader2, AlertTriangle, Wand2 } from 'lucide-react'
import RestaurantLayout from '../../components/RestaurantLayout'
import Card from '../../components/Card'
import StatusBadge from '../../components/StatusBadge'
import ApiState from '../../components/ApiState'
import { useApi } from '../../hooks/useApi'
import { apiPost, apiPatch } from '../../api/client'
import { ALLERGENS, TAGS } from '../../lib/offers'

const field = 'w-full rounded-xl border border-ivory/20 bg-forest px-4 py-3 outline-none focus:border-sun'
const pad = (n) => String(n).padStart(2, '0')
const localDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const localTime = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

// Créneau par défaut : dans 15 minutes (arrondi au quart d'heure), pendant 1 heure
function defaultSlot() {
  const start = new Date(Math.ceil((Date.now() + 15 * 60000) / 900000) * 900000)
  const end = new Date(start.getTime() + 3600000)
  return { date: localDate(start), start: localTime(start), end: localTime(end) }
}

function blank() {
  return { title: '', description: '', category: 'Plats chauds', portions: 5, ...defaultSlot() }
}

function Chips({ options, value, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o)
        return (
          <button key={o} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])}
            className={`rounded-full px-3 py-1.5 text-sm ${on ? 'bg-sun font-bold text-forest' : 'border border-ivory/25 hover:bg-ivory/10'}`}>{o}</button>
        )
      })}
    </div>
  )
}

// Carte "Photo" : choix du fichier, aperçu, résultat de l'IA
function PhotoCard({ photo, preview, ai, onPick, onApply, confirmed, onConfirm }) {
  const r = ai.result
  return (
    <Card title="Photo du don" icon={Sparkles}>
      <p className="mb-3 text-sm text-ivory/70">Commencez par la photo : l'IA la reconnaît et peut remplir le formulaire pour vous. Facultatif.</p>
      <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
        <label htmlFor="ph" className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-dashed border-ivory/25 text-center text-sm hover:border-sun">
          {preview
            ? <img src={preview} alt="Aperçu de la photo choisie" className="h-full w-full object-cover" />
            : <><Upload size={24} className="text-sun" /><span className="px-3">Choisir une photo<br /><span className="text-xs text-ivory/50">JPG, PNG ou WEBP, 5 Mo max</span></span></>}
        </label>
        <input id="ph" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => onPick(e.target.files?.[0] || null)} className="sr-only" />

        <div aria-live="polite" className="min-w-0">
          {ai.status === 'idle' && <p className="text-sm text-ivory/60">Aucune photo choisie.</p>}
          {ai.status === 'loading' && (
            <p className="flex items-center gap-2 text-sm"><Loader2 size={16} className="animate-spin text-sun" />Analyse de la photo par l'IA…</p>
          )}
          {ai.status === 'error' && <p className="text-sm text-sun">{ai.error}</p>}
          {ai.status === 'done' && r && (
            <>
              <p className={`flex items-start gap-2 text-sm font-medium ${r.isFood ? 'text-glean' : 'text-sun'}`}>
                {r.isFood ? <CheckCircle2 size={18} className="shrink-0" /> : <AlertTriangle size={18} className="shrink-0" />}{r.message}
              </p>

              {r.suggestion && (
                <div className="mt-3 rounded-xl border border-ivory/15 p-3 text-sm">
                  <p><span className="text-ivory/60">Titre :</span> {r.suggestion.title} · <span className="text-ivory/60">Catégorie :</span> {r.suggestion.category}</p>
                  {r.suggestion.allergens.length > 0 && <p className="mt-1"><span className="text-ivory/60">Allergènes probables :</span> {r.suggestion.allergens.join(', ')}</p>}
                  <p className="mt-1"><span className="text-ivory/60">Étiquettes :</span> {r.suggestion.tags.join(', ')}</p>
                  <button type="button" onClick={onApply} className="mt-3 flex items-center gap-2 rounded-full bg-sun px-4 py-2 font-bold text-forest">
                    <Wand2 size={16} />Appliquer les suggestions
                  </button>
                </div>
              )}

              {!r.isFood && (
                <label className="mt-3 flex items-start gap-2 text-sm">
                  <input type="checkbox" checked={confirmed} onChange={(e) => onConfirm(e.target.checked)} className="mt-1" />
                  Je confirme que cette photo montre bien le repas donné.
                </label>
              )}

              <details className="mt-3 text-xs text-ivory/60">
                <summary className="cursor-pointer">Ce que l'IA a reconnu</summary>
                <ul className="mt-2 space-y-1">
                  {r.predictions.map((p) => (
                    <li key={p.label} className="flex items-center gap-2">
                      <span className="w-32 truncate">{p.label}</span>
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-ivory/10">
                        <span className={`block h-full ${p.food ? 'bg-glean' : 'bg-ivory/40'}`} style={{ width: `${p.probability}%` }} />
                      </span>
                      <span className="w-9 text-right tabular-nums">{p.probability} %</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2">
                  {r.source === 'classifieur'
                    ? 'Reconnu par notre modèle entraîné sur des photos de plats tunisiens (CLIP + transfer learning).'
                    : 'Reconnu par CLIP en zero-shot (comparaison avec une liste de descriptions de plats).'}
                  {' '}Exécuté sur le serveur Glean : la photo n'est envoyée à aucun service externe.
                </p>
              </details>
            </>
          )}
          {photo && ai.status !== 'loading' && (
            <button type="button" onClick={() => onPick(null)} className="mt-3 text-xs text-ivory/60 underline">Retirer la photo</button>
          )}
        </div>
      </div>
    </Card>
  )
}

export default function PublishOffer() {
  const [f, setF] = useState(blank)
  const [allergens, setAllergens] = useState([])
  const [tags, setTags] = useState([])
  const [photo, setPhoto] = useState(null)
  const [preview, setPreview] = useState(null)          // URL locale pour afficher la photo choisie
  const [ai, setAi] = useState({ status: 'idle' })       // idle | loading | done | error
  const [confirmNotFood, setConfirmNotFood] = useState(false)
  const analysis = useRef(0)
  const [errors, setErrors] = useState([])
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(null)
  const { data: categories } = useApi('/api/offers/categories')
  const mine = useApi('/api/restaurant/offers')
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }))

  // Une photo est choisie : aperçu + analyse par l'IA du backend
  const pickPhoto = async (file) => {
    if (preview) URL.revokeObjectURL(preview)
    setPhoto(file)
    setPreview(file ? URL.createObjectURL(file) : null)
    setConfirmNotFood(false)
    if (!file) {
      analysis.current++
      return setAi({ status: 'idle' })
    }
    if (file.size > 5 * 1024 * 1024) return setAi({ status: 'error', error: 'La photo dépasse 5 Mo.' })
    setAi({ status: 'loading' })
    const form = new FormData()
    form.append('photo', file)
    const ticket = ++analysis.current   // si une autre photo est choisie entre-temps, on ignore ce résultat
    try {
      const result = await apiPost('/api/restaurant/offers/analyze-photo', form)
      if (ticket === analysis.current) setAi({ status: 'done', result })
    } catch (err) {
      if (ticket === analysis.current) setAi({ status: 'error', error: err.message })
    }
  }

  // Remplit le formulaire avec les suggestions de l'IA (le restaurant peut tout modifier ensuite)
  const applySuggestion = () => {
    const s = ai.result?.suggestion
    if (!s) return
    setF((cur) => ({ ...cur, title: cur.title.trim() ? cur.title : s.title, category: s.category }))
    setTags((cur) => [...new Set([...cur, ...s.tags])])
    setAllergens((cur) => [...new Set([...cur, ...s.allergens])])
  }

  const submit = async (e) => {
    e.preventDefault()
    const start = new Date(`${f.date}T${f.start}`)
    const end = new Date(`${f.date}T${f.end}`)
    if (end <= start) end.setDate(end.getDate() + 1)   // créneau qui passe minuit
    const errs = []
    if (f.title.trim().length < 3) errs.push('Donnez un titre (3 caractères minimum).')
    if (!(f.portions >= 1 && f.portions <= 500)) errs.push('Nombre de portions entre 1 et 500.')
    if (isNaN(start) || isNaN(end)) errs.push('Indiquez la date et les heures du créneau.')
    else if (end <= new Date()) errs.push('Le créneau de retrait est déjà passé.')
    if (photo && photo.size > 5 * 1024 * 1024) errs.push('La photo dépasse 5 Mo.')
    if (ai.result && !ai.result.isFood && !confirmNotFood) {
      errs.push("L'IA pense que la photo ne montre pas de nourriture : changez de photo ou confirmez qu'elle est correcte.")
    }
    setErrors(errs)
    if (errs.length) return

    const form = new FormData()
    form.append('title', f.title.trim())
    form.append('description', f.description.trim())
    form.append('category', f.category)
    form.append('portions', String(f.portions))
    form.append('pickupStart', start.toISOString())
    form.append('pickupEnd', end.toISOString())
    form.append('allergens', JSON.stringify(allergens))
    form.append('tags', JSON.stringify(tags))
    if (photo) form.append('photo', photo)

    setBusy(true)
    try {
      const r = await apiPost('/api/restaurant/offers', form)
      setDone(r)
      setF(blank())
      setAllergens([])
      setTags([])
      pickPhoto(null)
      mine.reload()
    } catch (err) {
      setErrors([err.message])
    } finally {
      setBusy(false)
    }
  }

  const withdraw = async (o) => {
    if (!window.confirm(`Retirer « ${o.title} » ? Les réservations en cours seront annulées et les bénéficiaires prévenus par SMS.`)) return
    try {
      await apiPatch(`/api/restaurant/offers/${o.id}/withdraw`)
      mine.reload()
    } catch (err) {
      window.alert(err.message)
    }
  }

  return (
    <RestaurantLayout>
      <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Publier un don</h1>
      <p className="mt-2 text-ivory/70">Dès la publication, les bénéficiaires proches reçoivent un SMS. Premier qui répond OUI, premier servi.</p>

      {done && (
        <div role="status" className="mt-6 flex items-start gap-3 rounded-2xl border border-glean/60 p-4">
          <CheckCircle2 size={22} className="shrink-0 text-glean" />
          <div>
            <p className="font-bold">« {done.offer.title} » est en ligne. +5 points.</p>
            <p className="flex items-center gap-2 text-sm text-ivory/70"><MessageSquare size={14} />{done.notified} bénéficiaire(s) proche(s) prévenu(s) par SMS.</p>
            <Link to={`/offres/${done.offer.id}`} className="text-sm text-sun underline">Voir l'offre</Link>
          </div>
        </div>
      )}

      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        <PhotoCard photo={photo} preview={preview} ai={ai} onPick={pickPhoto} onApply={applySuggestion}
          confirmed={confirmNotFood} onConfirm={setConfirmNotFood} />

        <Card title="Le repas">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><label htmlFor="t" className="text-sm text-ivory/70">Titre</label>
              <input id="t" value={f.title} onChange={(e) => set('title', e.target.value)} placeholder="Pizzas margherita et 4 fromages" maxLength={120} className={field} /></div>
            <div className="sm:col-span-2"><label htmlFor="d" className="text-sm text-ivory/70">Description (facultatif)</label>
              <textarea id="d" rows={2} value={f.description} onChange={(e) => set('description', e.target.value)} placeholder="Cuites ce soir, encore chaudes à la fermeture." className={field} /></div>
            <div><label htmlFor="c" className="text-sm text-ivory/70">Catégorie</label>
              <select id="c" value={f.category} onChange={(e) => set('category', e.target.value)} className={field}>
                {(categories || ['Plats chauds']).filter((c) => c !== 'Tous').map((c) => <option key={c}>{c}</option>)}
              </select></div>
            <div><label htmlFor="q" className="text-sm text-ivory/70">Nombre de portions</label>
              <input id="q" type="number" min={1} max={500} value={f.portions} onChange={(e) => set('portions', Number(e.target.value))} className={field} /></div>
          </div>
        </Card>

        <Card title="Créneau de retrait">
          <div className="grid gap-4 sm:grid-cols-3">
            <div><label htmlFor="dd" className="text-sm text-ivory/70">Date</label><input id="dd" type="date" value={f.date} onChange={(e) => set('date', e.target.value)} className={field} /></div>
            <div><label htmlFor="s" className="text-sm text-ivory/70">De</label><input id="s" type="time" value={f.start} onChange={(e) => set('start', e.target.value)} className={field} /></div>
            <div><label htmlFor="e" className="text-sm text-ivory/70">À</label><input id="e" type="time" value={f.end} onChange={(e) => set('end', e.target.value)} className={field} /></div>
          </div>
        </Card>

        <Card title="Allergènes et étiquettes">
          <p className="mb-2 text-sm text-ivory/70">Allergènes présents</p>
          <Chips label="Allergènes" options={ALLERGENS} value={allergens} onChange={setAllergens} />
          <p className="mb-2 mt-4 text-sm text-ivory/70">Étiquettes (aident le chatbot à trouver votre offre)</p>
          <Chips label="Étiquettes" options={TAGS} value={tags} onChange={setTags} />
        </Card>

        {errors.length > 0 && (
          <ul role="alert" className="list-disc space-y-1 rounded-2xl border border-sun/60 p-4 pl-8 text-sm text-sun">{errors.map((er) => <li key={er}>{er}</li>)}</ul>
        )}
        <button disabled={busy} className="rounded-full bg-sun px-8 py-3.5 font-bold text-forest disabled:opacity-60">{busy ? 'Publication…' : 'Publier le don'}</button>
      </form>

      <Card title="Mes dons" icon={PackageOpen} className="mt-8">
        <ApiState loading={mine.loading} error={mine.error}>
          {mine.data?.length ? (
            <ul className="divide-y divide-ivory/10">
              {mine.data.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <Link to={`/offres/${o.id}`} className="font-medium hover:underline">{o.title}</Link>
                    <p className="text-sm text-ivory/60">{o.qty}/{o.total} restants · retrait {o.slot}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={o.statusLabel} />
                    {['ouverte', 'ecoulee'].includes(o.status) && (
                      <button onClick={() => withdraw(o)} className="rounded-full border border-ivory/30 px-3 py-1 text-xs hover:bg-ivory/10">Retirer</button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="text-ivory/70">Aucun don publié pour l'instant.</p>}
        </ApiState>
      </Card>
    </RestaurantLayout>
  )
}
