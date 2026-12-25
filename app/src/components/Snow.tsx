import { useEffect, useRef, useState } from 'react'
import { STORAGE } from '../lib/storage'
import { SnowScene } from './SnowScene'

interface Flake {
  /** Posición relativa (0–1): así sobrevive a los cambios de tamaño de la pantalla. */
  x: number
  y: number
  r: number
  /** Píxeles por segundo. */
  speed: number
  sway: number
  phase: number
  alpha: number
}

interface Style {
  /** Píxeles cuadrados de pantalla por copo. */
  area: number
  max: number
  radius: [number, number]
  speed: [number, number]
  alpha: [number, number]
  /** Los copos empiezan fuera de la pantalla y van llegando, en vez de estar ya repartidos. */
  fromAbove: boolean
}

const AMBIENT: Style = { area: 9500, max: 80, radius: [0.7, 2.1], speed: [11, 28], alpha: [0.14, 0.5], fromAbove: false }
const INTRO: Style = { area: 2100, max: 320, radius: [0.8, 4.2], speed: [260, 620], alpha: [0.35, 0.95], fromAbove: true }

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const mix = ([a, b]: [number, number], t: number) => a + (b - a) * t

function makeFlakes(count: number, s: Style): Flake[] {
  return Array.from({ length: count }, () => {
    // Un solo valor de profundidad: los copos cercanos son grandes, rápidos y claros.
    const depth = Math.random() ** 2
    return {
      x: Math.random(),
      y: s.fromAbove ? -Math.random() * 0.8 : Math.random(),
      r: mix(s.radius, depth),
      speed: mix(s.speed, depth),
      sway: 6 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
      alpha: mix(s.alpha, depth),
    }
  })
}

function startSnow(canvas: HTMLCanvasElement, style: Style): () => void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}
  let w = 0
  let h = 0
  let flakes: Flake[] = []
  let frame = 0
  let last = 0

  const draw = (now: number) => {
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = '#fbf6ee'
    for (const f of flakes) {
      ctx.globalAlpha = f.alpha
      ctx.beginPath()
      ctx.arc(f.x * w + Math.sin(now / 2600 + f.phase) * f.sway, f.y * h, f.r, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  const tick = (now: number) => {
    // Tras una pausa no hay salto: como mucho se avanza una décima de segundo.
    const dt = Math.min((now - last) / 1000, 0.1)
    last = now
    for (const f of flakes) {
      f.y += (f.speed * dt) / h
      if (f.y * h > h + f.r) {
        f.y = -0.02
        f.x = Math.random()
      }
    }
    draw(now)
    frame = requestAnimationFrame(tick)
  }

  const resize = () => {
    w = canvas.clientWidth
    h = canvas.clientHeight
    if (!w || !h) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = w * dpr
    canvas.height = h * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const count = Math.min(style.max, Math.round((w * h) / style.area))
    if (flakes.length > count) flakes.length = count
    else flakes.push(...makeFlakes(count - flakes.length, style))
    draw(last)
  }

  // Con la app en segundo plano (o con "reducir movimiento") no se gasta batería.
  const play = () => {
    cancelAnimationFrame(frame)
    if (document.hidden || reducedMotion()) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  play()
  document.addEventListener('visibilitychange', play)
  return () => {
    cancelAnimationFrame(frame)
    observer.disconnect()
    document.removeEventListener('visibilitychange', play)
  }
}

function SnowCanvas({ style, className }: { style: Style; className: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => startSnow(ref.current!, style), [style])
  return <canvas ref={ref} className={className} aria-hidden="true" />
}

/** Nieve muy sutil detrás de toda la app. */
export const Snow = () => <SnowCanvas style={AMBIENT} className="snow" />

const INTRO_FALL = 7800
const INTRO_FADE = 1100

function introSeen(): boolean {
  if (reducedMotion()) return true
  // En desarrollo, abrir la app con ?nieve la repite.
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('nieve')) return false
  try {
    return localStorage.getItem(STORAGE.snowIntro) !== null
  } catch {
    return true
  }
}

/** Nevada de bienvenida: una sola vez por dispositivo, al entrar. */
export function SnowIntro() {
  const [stage, setStage] = useState<'fall' | 'fade' | 'done'>(() => (introSeen() ? 'done' : 'fall'))

  useEffect(() => {
    if (stage === 'done') return
    if (stage === 'fall') localStorage.setItem(STORAGE.snowIntro, '1')
    const timer = window.setTimeout(() => setStage(stage === 'fall' ? 'fade' : 'done'), stage === 'fall' ? INTRO_FALL : INTRO_FADE)
    return () => window.clearTimeout(timer)
  }, [stage])

  if (stage === 'done') return null
  return (
    <div className={`snow-intro${stage === 'fade' ? ' leaving' : ''}`}>
      <SnowScene />
      <SnowCanvas style={INTRO} className="snow-intro-canvas" />
      <button className="btn ghost snow-skip" onClick={() => setStage('fade')}>
        Saltar
      </button>
    </div>
  )
}
