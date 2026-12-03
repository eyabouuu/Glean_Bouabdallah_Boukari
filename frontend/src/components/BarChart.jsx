import { useState } from 'react'

// Petit graphique en barres (une seule série) : data = [{ d: 'Lun', v: 5 }, ...]
// - la dernière barre est "aujourd'hui" (mise en avant)
// - survol ou focus clavier d'une colonne : info-bulle avec la valeur exacte
// - grille discrète à 3 niveaux, valeurs en texte (jamais dans la couleur de la barre)
export default function BarChart({ data, unit = 'repas', height = 176, label }) {
  const [hover, setHover] = useState(null)
  const max = Math.max(...data.map((x) => x.v))
  // Échelle "ronde" : 4, 8, 12… pour des lignes de grille lisibles
  const top = Math.max(4, Math.ceil(max / 4) * 4)
  const empty = max === 0
  const last = data.length - 1

  return (
    <figure className="relative" aria-label={label}>
      <div className="relative" style={{ height }}>
        {/* Grille */}
        {[1, 0.5, 0].map((f) => (
          <div key={f} className="absolute inset-x-0 flex items-center gap-2" style={{ bottom: `${f * 100}%`, transform: 'translateY(50%)' }}>
            <span className="w-6 text-right text-[11px] tabular-nums text-ivory/45">{Math.round(top * f)}</span>
            <span className={`h-px flex-1 ${f === 0 ? 'bg-ivory/25' : 'bg-ivory/10'}`} />
          </div>
        ))}

        {/* Barres */}
        <div className="absolute inset-y-0 left-8 right-0 flex items-end gap-1.5">
          {data.map((x, i) => {
            const today = i === last
            const on = hover === i
            return (
              <div key={i} tabIndex={0}
                onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                aria-label={`${today ? "Aujourd'hui" : x.d} : ${x.v} ${unit}`}
                className="relative flex h-full flex-1 cursor-default items-end justify-center outline-none">
                <div
                  className={`w-full max-w-9 rounded-t transition-[height,opacity] duration-500 ${today ? 'bg-glean' : 'bg-glean/55'} ${on ? 'opacity-100 ring-2 ring-ivory/40' : ''}`}
                  style={{ height: `${(x.v / top) * 100}%`, minHeight: x.v ? 4 : 0 }}
                />
                {(on || (today && x.v > 0 && hover === null)) && (
                  <span className="pointer-events-none absolute z-10 -translate-y-2 whitespace-nowrap rounded-lg bg-ivory px-2 py-1 text-xs font-bold text-forest shadow"
                    style={{ bottom: `${(x.v / top) * 100}%` }}>
                    {x.v} {unit}
                  </span>
                )}
              </div>
            )
          })}
        </div>

        {empty && (
          <p className="absolute inset-x-8 top-1/3 text-center text-sm text-ivory/60">Aucun {unit} sur la période pour l'instant.</p>
        )}
      </div>

      {/* Axe des jours */}
      <div className="ml-8 mt-2 flex gap-1.5">
        {data.map((x, i) => (
          <span key={i} className={`flex-1 text-center text-xs ${i === last ? 'font-bold text-ivory' : 'text-ivory/55'}`}>
            {i === last ? 'Auj.' : x.d}
          </span>
        ))}
      </div>
    </figure>
  )
}
