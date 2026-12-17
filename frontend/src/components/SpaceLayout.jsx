import { NavLink } from 'react-router-dom'

export default function SpaceLayout({ title, subtitle, badge, items, children }) {
  return (
    <div className="mx-auto grid max-w-7xl gap-8 px-5 pb-24 pt-24 sm:px-10 lg:grid-cols-[260px_1fr]">
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="rounded-2xl border border-ivory/15 bg-moss/60 p-5">
          <p className="text-xs text-ivory/60">{subtitle}</p>
          <p className="font-display text-xl font-extrabold leading-tight">{title}</p>
          {badge && <span className="mt-3 inline-block rounded-full bg-glean px-3 py-1 text-xs font-bold text-forest">{badge}</span>}
        </div>
        <nav aria-label={subtitle} className="mt-3 flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 whitespace-nowrap rounded-xl border px-4 py-3 text-sm font-medium ${isActive ? 'border-sun bg-sun/15 text-sun' : 'border-ivory/15 hover:bg-ivory/10'}`}>
              <Icon size={18} />{label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="min-w-0">{children}</main>
    </div>
  )
}