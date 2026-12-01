import { useEffect, useRef } from 'react'

// L'image glisse plus lentement que la page : effet de profondeur au scroll
export default function Parallax({ src, alt, className = '', speed = 0.12 }) {
  const box = useRef(null)
  const img = useRef(null)
  useEffect(() => {
    const on = () => {
      const r = box.current.getBoundingClientRect()
      const off = (r.top + r.height / 2 - window.innerHeight / 2) * -speed
      img.current.style.transform = `translateY(${off}px) scale(1.2)`
    }
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [speed])
  return (
    <div ref={box} className={`overflow-hidden bg-moss ${className}`}>
      <img ref={img} src={src} alt={alt} loading="lazy" onError={(e) => (e.currentTarget.style.opacity = 0)} className="h-full w-full object-cover will-change-transform" />
    </div>
  )
}