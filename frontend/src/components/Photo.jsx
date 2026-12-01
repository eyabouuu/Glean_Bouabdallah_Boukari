// Image avec fond de secours si l'URL ne charge pas
export default function Photo({ src, alt = '', className = '' }) {
  return (
    <div className={`overflow-hidden bg-moss ${className}`}>
      <img src={src} alt={alt} loading="lazy"
        onError={(e) => { e.currentTarget.style.opacity = 0 }}
        className="h-full w-full object-cover transition-transform duration-1000 group-hover:scale-105" />
    </div>
  )
}