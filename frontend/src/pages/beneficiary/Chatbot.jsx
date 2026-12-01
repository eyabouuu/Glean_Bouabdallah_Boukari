import { useEffect, useRef, useState } from 'react'
import { Send, Bot } from 'lucide-react'
import BeneficiaryLayout from '../../components/BeneficiaryLayout'
import Card from '../../components/Card'
import OfferCard from '../../components/OfferCard'
import { useApi } from '../../hooks/useApi'
import { byDistance } from '../../lib/offers'

// Recherche par mots-clés sur les vraies offres (en attendant l'assistant IA du backend)
const keywords = {
  vegetarien: ['végétarien', 'vegetarien', 'veggie', 'sans viande'],
  pain: ['pain', 'baguette'],
  pizza: ['pizza'],
  dessert: ['dessert', 'sucré', 'pâtisserie', 'croissant'],
  salade: ['salade', 'léger'],
  soupe: ['soupe'],
  viande: ['viande', 'poulet', 'brochette'],
}
const chips = ['Un repas végétarien', 'Du pain', 'Une pizza', 'Un dessert', 'Une soupe chaude']

function answer(text, offers) {
  const t = text.toLowerCase()
  const tags = Object.keys(keywords).filter((k) => keywords[k].some((w) => t.includes(w)))
  // Un mot-clé correspond au tag de l'offre, ou apparaît dans son titre / sa catégorie
  const matches = (o, tg) => o.tags.includes(tg) || keywords[tg].some((w) => `${o.title} ${o.category}`.toLowerCase().includes(w))
  const found = offers.filter((o) => o.qty > 0 && (tags.length === 0 || tags.every((tg) => matches(o, tg))))
  const sorted = [...found].sort(byDistance).slice(0, 3)
  return {
    text: sorted.length
      ? `J'ai trouvé ${sorted.length} offre(s) disponible(s), de la plus proche à la plus éloignée :`
      : "Je n'ai rien trouvé pour cette demande. Essayez « pain », « pizza » ou « végétarien ».",
    offers: sorted,
  }
}

export default function Chatbot() {
  const [msgs, setMsgs] = useState([{ from: 'bot', text: 'Bonjour. Dites-moi ce que vous cherchez, ou touchez une suggestion.' }])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const box = useRef(null)
  const { data: offers } = useApi('/api/offers')

  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' })
  }, [msgs, busy])

  const ask = (text) => {
    if (!text.trim() || busy) return
    setMsgs((m) => [...m, { from: 'me', text }])
    setInput('')
    setBusy(true)
    setTimeout(() => {
      setMsgs((m) => [...m, { from: 'bot', ...answer(text, offers || []) }])
      setBusy(false)
    }, 900)
  }

  return (
    <BeneficiaryLayout>
      <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Trouver un repas</h1>
      <p className="mt-2 text-ivory/70">Décrivez votre envie, je filtre les offres encore disponibles.</p>

      <Card title="Assistant Glean" icon={Bot} className="mt-6 flex h-[68vh] flex-col">
        <div ref={box} className="flex-1 space-y-4 overflow-y-auto pr-1" aria-live="polite">
          {msgs.map((m, i) => (
            <div key={i} className={m.from === 'me' ? 'flex justify-end' : ''}>
              <div className={`max-w-[90%] rounded-2xl px-4 py-3 ${m.from === 'me' ? 'bg-ivory text-forest' : 'border border-ivory/15 bg-forest'}`}>
                <p>{m.text}</p>
                {m.offers && <div className="mt-3 grid gap-3 sm:grid-cols-2">{m.offers.map((o) => <OfferCard key={o.id} offer={o} compact />)}</div>}
              </div>
            </div>
          ))}
          {busy && (
            <div className="w-fit rounded-2xl border border-ivory/15 bg-forest px-4 py-3" aria-label="Le chatbot écrit">
              {[0, 1, 2].map((d) => <span key={d} className="dot mx-0.5 inline-block h-2 w-2 rounded-full bg-ivory" style={{ animationDelay: `${d * 0.2}s` }} />)}
            </div>
          )}
        </div>

        <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
          {chips.map((c) => (
            <button key={c} onClick={() => ask(c)} className="whitespace-nowrap rounded-full border border-ivory/25 px-4 py-1.5 text-sm hover:bg-ivory/10">{c}</button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); ask(input) }} className="flex gap-2 rounded-full border border-ivory/20 bg-forest p-1.5">
          <input value={input} onChange={(e) => setInput(e.target.value)} aria-label="Votre message" placeholder="Je cherche un repas végétarien près de moi" className="flex-1 bg-transparent px-4 outline-none placeholder:text-ivory/50" />
          <button aria-label="Envoyer" className="rounded-full bg-sun p-3 text-forest"><Send size={18} /></button>
        </form>
      </Card>
    </BeneficiaryLayout>
  )
}