// Carte "chiffre clé" : une icône, un grand nombre, un libellé et une précision facultative
export default function StatCard({ icon: Icon, label, value, hint, accent = false }) {
  return (
    <section className="flex flex-col rounded-2xl border border-ivory/15 bg-moss/50 p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-ivory/70">{label}</p>
        {Icon && (
          <span className={`grid h-9 w-9 place-items-center rounded-full ${accent ? 'bg-sun text-forest' : 'bg-ivory/10 text-sun'}`}>
            <Icon size={18} aria-hidden="true" />
          </span>
        )}
      </div>
      <p className={`mt-3 font-display text-5xl font-extrabold tabular-nums leading-none ${accent ? 'text-sun' : ''}`}>
        {typeof value === 'number' ? value.toLocaleString('fr-FR') : value}
      </p>
      {hint && <p className="mt-2 text-sm text-ivory/60">{hint}</p>}
    </section>
  )
}
