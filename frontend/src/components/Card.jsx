export default function Card({ title, icon: Icon, action, className = '', children }) {
  return (
    <section className={`rounded-2xl border border-ivory/15 bg-moss/50 p-5 ${className}`}>
      {(title || action) && (
        <header className="mb-4 flex items-center justify-between gap-3 border-b border-ivory/10 pb-3">
          <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
            {Icon && <Icon size={18} className="text-sun" />}
            {title}
          </h2>
          {action}
        </header>
      )}
      {children}
    </section>
  )
}