import { useState, type KeyboardEvent } from 'react'

const STAR = 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z'

function Star({ fill }: { fill: number }) {
  // fill: 0 a 1 (porción rellena de la estrella)
  const id = `clip-${Math.round(fill * 100)}`
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <clipPath id={id}>
          {/* la estrella ocupa de x=2.5 a x=21.5 */}
          <rect x="0" y="0" width={2.5 + 19 * fill} height="24" />
        </clipPath>
      </defs>
      <path d={STAR} className="star-empty" />
      {fill > 0 && <path d={STAR} className="star-full" clipPath={`url(#${id})`} />}
    </svg>
  )
}

/** Muestra estrellas (admite decimales como 3.8). */
export function Stars({ value, size = 16 }: { value: number | null; size?: number }) {
  return (
    <span className="stars" style={{ ['--star' as string]: `${size}px` }} aria-label={value === null ? 'Sin nota' : `${value} de 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} fill={value === null ? 0 : Math.max(0, Math.min(1, value - (n - 1)))} />
      ))}
    </span>
  )
}

/**
 * Selector de 1 a 5 estrellas en pasos de media.
 * Mitad izquierda de una estrella = media (salvo la primera, que vale 1). Tocar la nota actual la borra.
 */
export function StarInput({ label, value, onChange }: { label: string; value: number | null; onChange: (v: number | null) => void }) {
  const [hover, setHover] = useState<number | null>(null)
  // En pantallas táctiles no hay "hover": evita que al desplazarse se previsualice otra nota.
  const fine = typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches
  const shown = (fine ? hover : null) ?? value

  const pick = (v: number) => onChange(v === value ? null : v)

  const onKey = (e: KeyboardEvent) => {
    const cur = value ?? 0
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault()
      onChange(Math.min(5, Math.max(1, cur + 0.5)))
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault()
      onChange(cur <= 1 ? null : cur - 0.5)
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      onChange(null)
    }
  }

  return (
    <div className="star-input">
      <span>{label}</span>
      <div style={{ display: 'contents' }}>
        <div
          className="stars big"
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={1}
          aria-valuemax={5}
          aria-valuenow={value ?? undefined}
          aria-valuetext={value === null ? 'Sin nota' : `${value} de 5`}
          onKeyDown={onKey}
          onMouseLeave={() => setHover(null)}
        >
          {[1, 2, 3, 4, 5].map((n) => {
            const half = n === 1 ? 1 : n - 0.5
            // La estrella recién elegida hace un pequeño "pop" (la key reinicia la animación).
            const isLast = value !== null && Math.ceil(value) === n
            return (
              <span key={n} className={`star-slot${isLast ? ' last' : ''}`}>
                <Star key={isLast ? `v${value}` : 'idle'} fill={shown === null ? 0 : Math.max(0, Math.min(1, shown - (n - 1)))} />
                <button type="button" tabIndex={-1} aria-hidden="true" className="half left" onMouseEnter={() => setHover(half)} onClick={() => pick(half)} />
                <button type="button" tabIndex={-1} aria-hidden="true" className="half right" onMouseEnter={() => setHover(n)} onClick={() => pick(n)} />
              </span>
            )
          })}
        </div>
        <output className="star-value">{shown === null ? '–' : shown}</output>
      </div>
    </div>
  )
}
