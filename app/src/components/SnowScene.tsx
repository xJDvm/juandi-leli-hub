/**
 * Escena navideña de la nevada de bienvenida. Los tiempos están en index.css (.scene-*).
 * Va en varias capas SVG con el mismo viewBox: así lo que se anima no obliga a repintar el paisaje.
 */

const BOX = '0 0 390 430'
const n = (v: number) => v.toFixed(1)

/** Valores repartidos pero siempre iguales (no cambian entre renders). */
const scatter = (i: number, seed: number) => {
  const v = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453
  return v - Math.floor(v)
}

// ---------- Cielo ----------
const STARS = Array.from({ length: 46 }, (_, i) => ({
  x: scatter(i, 1) * 100,
  y: scatter(i, 2) * 58,
  r: 0.5 + scatter(i, 3) * 1,
  o: 0.25 + scatter(i, 4) * 0.55,
}))

function Sky() {
  return (
    <>
      <svg className="scene-stars">
        {STARS.map((s, i) => (
          <circle key={i} cx={`${s.x}%`} cy={`${s.y}%`} r={s.r} opacity={s.o} fill="#fff3dc" />
        ))}
      </svg>
      <div className="scene-shooting" />
      <svg className="scene-moon" viewBox="0 0 132 132">
        <defs>
          <radialGradient id="sn-moon" cx=".36" cy=".34" r=".75">
            <stop offset="0" stopColor="#fffaf0" />
            <stop offset=".6" stopColor="#f3e2c1" />
            <stop offset="1" stopColor="#d3b98c" />
          </radialGradient>
        </defs>
        <circle cx="66" cy="66" r="66" fill="url(#sn-moon)" />
        <g fill="#c9ae82" opacity=".38">
          <ellipse cx="42" cy="36" rx="13" ry="11" />
          <ellipse cx="88" cy="28" rx="7" ry="6" />
          <ellipse cx="98" cy="60" rx="11" ry="12" />
          <ellipse cx="30" cy="76" rx="8" ry="9" />
          <ellipse cx="62" cy="104" rx="15" ry="9" />
          <circle cx="64" cy="58" r="5" />
          <circle cx="92" cy="92" r="6" />
        </g>
        <g fill="none" stroke="#fffaf0" strokeWidth="1.4" opacity=".55" strokeLinecap="round">
          <path d="M31 41C34 48 44 50 52 45M89 68C94 74 104 73 108 66M50 109C58 115 70 114 76 108" />
        </g>
      </svg>
    </>
  )
}

// ---------- Montañas y bosque ----------
const PEAKS: [number, number][] = [
  [-900, 150], [-640, 245], [-380, 150], [-180, 236], [-62, 158], [28, 226], [118, 122], [204, 208],
  [266, 146], [356, 232], [470, 142], [640, 245], [900, 140], [1200, 240], [1590, 160],
]
const mountains = `M-1200 900V240${PEAKS.map(([x, y]) => `L${x} ${y}`).join('')}V900Z`

/** Nieve en la punta de cada pico (los impares de la lista son valles). */
const summits = PEAKS.map(([x, y], i) => {
  if (i % 2 || i === 0 || i === PEAKS.length - 1) return ''
  const [lx, ly] = PEAKS[i - 1]
  const [rx, ry] = PEAKS[i + 1]
  const l = (t: number) => `${n(x + (lx - x) * t)} ${n(y + (ly - y) * t)}`
  const r = (t: number) => `${n(x + (rx - x) * t)} ${n(y + (ry - y) * t)}`
  return `M${x} ${y}L${l(0.42)}L${n(x - 14)} ${n(y + 33)}L${n(x - 8)} ${n(y + 45)}L${x} ${n(y + 31)}L${n(x + 9)} ${n(y + 47)}L${n(x + 16)} ${n(y + 34)}L${r(0.42)}Z`
}).join('')
/** Cara en sombra. */
const shades = PEAKS.map(([x, y], i) => {
  if (i % 2 || i === PEAKS.length - 1) return ''
  const [rx, ry] = PEAKS[i + 1]
  return `M${x} ${y}L${rx} ${ry}V330H${n(x + 12)}L${n(x + 20)} ${n(y + 90)}L${n(x + 4)} ${n(y + 48)}Z`
}).join('')

function pine(x: number, base: number, h: number) {
  const w = h * 0.24
  let d = `M${n(x)} ${n(base - h)}`
  const right: string[] = []
  const left: string[] = []
  for (let i = 1; i <= 4; i++) {
    const y = base - h + (h * 0.92 * i) / 4
    const half = w * (0.34 + i * 0.165)
    right.push(`L${n(x + half)} ${n(y)}L${n(x + half * 0.5)} ${n(y - 2)}`)
    left.unshift(`L${n(x - half * 0.5)} ${n(y - 2)}L${n(x - half)} ${n(y)}`)
  }
  // La mitad izquierda se recorre de abajo hacia arriba.
  d += right.join('') + `L${n(x + 1.5)} ${n(base)}L${n(x - 1.5)} ${n(base)}` + left.join('') + 'Z'
  return d
}
function pineSnow(x: number, base: number, h: number) {
  const w = h * 0.24
  let d = `M${n(x)} ${n(base - h)}L${n(x + w * 0.3)} ${n(base - h * 0.84)}L${n(x)} ${n(base - h * 0.88)}L${n(x - w * 0.3)} ${n(base - h * 0.84)}Z`
  for (let i = 2; i <= 4; i++) {
    const y = base - h + (h * 0.92 * i) / 4
    const half = w * (0.34 + i * 0.165)
    d += `M${n(x - half)} ${n(y)}L${n(x - half * 0.45)} ${n(y - h * 0.12)}L${n(x - half * 0.35)} ${n(y - h * 0.05)}Z`
  }
  return d
}
const forest = (step: number, seed: number, base: number, min: number, max: number) =>
  Array.from({ length: Math.floor(1800 / step) }, (_, i): [number, number, number] => [
    -705 + i * step + scatter(i, seed) * step * 0.6,
    base + scatter(i, seed + 1) * 8,
    min + scatter(i, seed + 2) * (max - min),
  ])
const FAR = forest(19, 5, 292, 40, 74)
const NEAR = forest(34, 9, 306, 58, 100)

function Landscape() {
  return (
    <svg className="scene-layer scene-far" viewBox={BOX}>
      <defs>
        <linearGradient id="sn-mountain" x1="0" y1="120" x2="0" y2="300" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#6a4a50" />
          <stop offset="1" stopColor="#2d1b20" />
        </linearGradient>
        <linearGradient id="sn-mist" x1="0" y1="225" x2="0" y2="300" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#e7cfc4" stopOpacity="0" />
          <stop offset="1" stopColor="#e7cfc4" stopOpacity=".2" />
        </linearGradient>
      </defs>
      <path d={mountains} fill="url(#sn-mountain)" />
      <path d={shades} fill="#1c1013" opacity=".4" />
      <path d={summits} fill="#e4d6d2" opacity=".85" />
      <path d={FAR.map((p) => pine(...p)).join('')} fill="#253a34" />
      <path d={FAR.map((p) => pineSnow(...p)).join('')} fill="#a9b0ac" opacity=".5" />
      <path d="M-1200 225H1590V330H-1200Z" fill="url(#sn-mist)" />
      <path d={NEAR.map((p) => pine(...p)).join('')} fill="#1a2c27" />
      <path d={NEAR.map((p) => pineSnow(...p)).join('')} fill="#dcd9d6" opacity=".7" />
    </svg>
  )
}

// ---------- Cabaña y farol ----------
function Cabin() {
  return (
    <g>
      <ellipse cx="272" cy="290" rx="66" ry="6" fill="#8d7680" opacity=".45" />
      {/* Chimenea */}
      <path d="M296 196H312V236H296Z" fill="#7d3a32" />
      <path d="M296 204H312M296 212H312M296 220H312M304 196V204M300 204V212M308 204V212M304 212V220" stroke="#54241f" strokeWidth="1" />
      <path d="M293 197C293 190 299 191 304 190 310 190 316 191 315 197 313 200 309 198 304 199 299 200 295 200 293 197Z" fill="#fbf6ee" />
      {/* Paredes de troncos */}
      <path d="M230 242 272 208 314 242V289H230Z" fill="url(#sn-logs)" />
      <path d="M230 249H314M230 257H314M230 265H314M230 273H314M230 281H314M240 241H304M250 233H294M260 225H284" stroke="#3e2118" strokeWidth="1.3" />
      <path d="M230 251H314M230 259H314M230 267H314M230 275H314M230 283H314" stroke="#b5795a" strokeWidth=".6" opacity=".7" />
      {[245, 253, 261, 269, 277, 285].map((y) => (
        <g key={y}>
          <circle cx="230" cy={y} r="3.900" fill="#9a6246" />
          <circle cx="230" cy={y} r="1.700" fill="none" stroke="#5d3525" strokeWidth=".8" />
          <circle cx="314" cy={y} r="3.900" fill="#7c4a34" />
          <circle cx="314" cy={y} r="1.700" fill="none" stroke="#4a281c" strokeWidth=".8" />
        </g>
      ))}
      {/* Puerta con corona */}
      <path d="M261 289V261C261 253 283 253 283 261V289Z" fill="#8f1e25" stroke="#4a2118" strokeWidth="2" />
      <path d="M268 257V289M276 257V289" stroke="#6a141a" strokeWidth="1" />
      <circle cx="279.500" cy="275" r="1.300" fill="#f1d9a8" />
      <circle cx="272" cy="266" r="5" fill="none" stroke="#2f6a4c" strokeWidth="3.200" />
      <circle cx="272" cy="266" r="5" fill="none" stroke="#ff7b80" strokeWidth="1.500" strokeDasharray="0 5.200" strokeLinecap="round" />
      <path d="M272 271 268.500 275M272 271 275.500 275" stroke="#e0444b" strokeWidth="1.800" strokeLinecap="round" />
      {/* Ventanas encendidas */}
      {[238, 291].map((x) => (
        <g key={x}>
          <rect x={x - 5} y="252" width="25" height="28" fill="url(#sn-glow)" />
          <rect x={x} y="258" width="15" height="16" rx="1" fill="url(#sn-window)" stroke="#4a2118" strokeWidth="1.800" />
          <path d={`M${x + 7.5} 258V274M${x} 266H${x + 15}`} stroke="#4a2118" strokeWidth="1.200" />
          <path d={`M${x - 2} 276C${x + 2} 273 ${x + 13} 273 ${x + 17} 276Z`} fill="#fbf6ee" />
        </g>
      ))}
      <circle cx="272" cy="234" r="6.500" fill="url(#sn-window)" stroke="#4a2118" strokeWidth="1.800" />
      <path d="M272 227.500V240.500M265.500 234H278.500" stroke="#4a2118" strokeWidth="1.200" />
      {/* Techo nevado y carámbanos */}
      <path d="M219 247 272 204 325 247" fill="none" stroke="#4a2118" strokeWidth="6" strokeLinejoin="round" />
      <path d="M213 247C212 240 220 236 228 229L262 200C268 195 276 195 282 200L316 229C324 236 332 240 331 247 329 252 322 250 317 246 311 247 309 240 303 236 297 236 296 229 290 226 284 224 282 214 272 212 262 213 260 224 253 227 248 231 246 236 240 238 235 243 232 247 227 247 222 251 215 252 213 247Z" fill="url(#sn-snow)" />
      <path d="M219 249 220.500 258 222.500 249ZM226 247 227.500 253 229 246ZM315 246 316.500 254 318.500 247ZM322 249 323.500 259 325.500 249Z" fill="#dfe8ee" />
    </g>
  )
}

function Lamp() {
  return (
    <g>
      <circle cx="186" cy="246" r="40" fill="url(#sn-glow)" />
      <ellipse cx="186" cy="348" rx="14" ry="3" fill="#8d7680" opacity=".45" />
      <path d="M184 262H188L189 340H183Z" fill="#2a1a1a" />
      <path d="M179 348 181.500 338H190.500L193 348Z" fill="#2a1a1a" />
      <path d="M181 300H191M180.500 264H191.500" stroke="#4a3130" strokeWidth="2.600" strokeLinecap="round" />
      <path d="M179 238H193L190.500 262H181.500Z" fill="url(#sn-window)" stroke="#2a1a1a" strokeWidth="2" />
      <path d="M186 238V262" stroke="#2a1a1a" strokeWidth="1" />
      <path d="M176 239 186 228 196 239Z" fill="#2a1a1a" />
      <path d="M174 239C175 232 181 229 186 226 191 229 197 232 198 239 194 241 191 237 187 239 183 241 178 241 174 239Z" fill="#fbf6ee" />
      {/* Corona y lazo */}
      <path d="M178 272C182 280 190 280 194 272" fill="none" stroke="#2f6a4c" strokeWidth="5" strokeLinecap="round" />
      <path d="M178 272C182 280 190 280 194 272" fill="none" stroke="#ff7b80" strokeWidth="1.800" strokeDasharray="0 5" strokeLinecap="round" />
      <path d="M186 278C180 273 178 281 186 279 194 281 192 273 186 278L182 287M186 279 190 287" fill="none" stroke="#d2343b" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" />
      {/* Pajarito rojo */}
      <path d="M190 226C187 220 190 215 195 215L198 211 199 216C202 218 201 224 196 226L186 230Z" fill="#d2343b" />
      <path d="M190 222C192 219 196 220 197 223 194 226 191 225 190 222Z" fill="#96181f" />
      <path d="M200 217 204 218.500 200 220Z" fill="#f0a840" />
      <circle cx="197.500" cy="217" r=".9" fill="#1c1010" />
    </g>
  )
}

function Village() {
  return (
    <svg className="scene-layer scene-mid" viewBox={BOX}>
      <defs>
        <linearGradient id="sn-hill" x1="0" y1="282" x2="0" y2="370" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#efe4e2" />
          <stop offset="1" stopColor="#b7a3ad" />
        </linearGradient>
        <linearGradient id="sn-logs">
          <stop offset="0" stopColor="#96603f" />
          <stop offset="1" stopColor="#6b3d2a" />
        </linearGradient>
        <linearGradient id="sn-snow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#dccfd2" />
        </linearGradient>
        <radialGradient id="sn-window">
          <stop offset="0" stopColor="#fff3c4" />
          <stop offset="1" stopColor="#ffb84d" />
        </radialGradient>
        <radialGradient id="sn-glow">
          <stop offset="0" stopColor="#ffd27a" stopOpacity=".6" />
          <stop offset="1" stopColor="#ffd27a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M-1200 900V300C-800 262-400 312-100 292 40 282 140 300 215 290 280 281 340 282 400 288 700 310 1300 270 1590 296V900Z" fill="url(#sn-hill)" />
      {/* Sendero hasta la puerta, con la luz de la cabaña */}
      <path d="M261 289C252 304 292 314 264 332 242 344 228 350 216 372H258C264 354 280 348 292 336 314 316 272 304 283 289Z" fill="#c9b3ae" />
      <path d="M264 290C258 304 296 316 270 332 250 344 236 352 228 370" fill="none" stroke="#a89098" strokeWidth="2.500" strokeDasharray="1 8" strokeLinecap="round" />
      <ellipse cx="272" cy="298" rx="38" ry="9" fill="url(#sn-glow)" />
      <Cabin />
      <Lamp />
    </svg>
  )
}

/** Humo de la chimenea: corazones que suben. */
function Smoke() {
  return (
    <svg className="scene-layer scene-mid" viewBox={BOX}>
      {[0, 1, 2].map((i) => (
        <path
          key={i}
          className="scene-heart"
          style={{ ['--i' as string]: i }}
          d="M304 188C296 181 294 176 298 173 301 171 303 173 304 175 305 173 307 171 310 173 314 176 312 181 304 188Z"
          fill="#f4a9a3"
        />
      ))}
    </svg>
  )
}

// ---------- Árbol ----------
const CX = 95
/** Pisos del árbol, de abajo hacia arriba: punta, borde y medio ancho. */
const TIERS: [number, number, number][] = [
  [272, 344, 62],
  [244, 310, 53],
  [218, 277, 43],
  [194, 244, 32],
  [172, 212, 21],
]

function tier(top: number, bottom: number, half: number) {
  const waves = Math.round(half / 7.5)
  const step = (half * 2) / waves
  let d = `M${CX} ${top}Q${n(CX + half * 0.36)} ${n(top + (bottom - top) * 0.62)} ${CX + half} ${bottom}`
  for (let i = 1; i <= waves; i++) {
    const x = CX + half - step * i
    // El borde cuelga más en el centro.
    const sag = 6 * (1 - (Math.abs(x - CX) / half) ** 2)
    d += `Q${n(x + step * 0.62)} ${n(bottom + sag + 9)} ${n(x)} ${n(bottom + sag)}`
  }
  return `${d}Q${n(CX - half * 0.36)} ${n(top + (bottom - top) * 0.62)} ${CX} ${top}Z`
}

/** Nieve apoyada en las ramas de cada lado. */
function tierSnow(top: number, bottom: number, half: number, side: 1 | -1) {
  const at = (t: number): [number, number] => [
    CX + side * (2 * (1 - t) * t * half * 0.36 + t * t * half),
    (1 - t) ** 2 * top + 2 * (1 - t) * t * (top + (bottom - top) * 0.62) + t * t * bottom,
  ]
  const outer = [0.42, 0.56, 0.7, 0.85, 1].map(at)
  const inner = [0.92, 0.8, 0.68, 0.55].map((t, i) => {
    const [x, y] = at(t)
    const depth = i % 2 ? 0.1 : 0.24
    return `Q${n(x - side * half * 0.02)} ${n(y + half * 0.16)} ${n(x - side * half * depth)} ${n(y + 1)}`
  })
  return `M${outer.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}${inner.join('')}Z`
}

/** Agujas: trazos cortos que siguen la caída de las ramas. */
const needles = TIERS.map(([top, bottom, half], k) =>
  Array.from({ length: 15 }, (_, i) => {
    const v = 0.4 + scatter(i, k + 20) * 0.55
    const u = (scatter(i, k + 30) * 2 - 1) * 0.72 * v
    const x = CX + u * half
    const y = top + v * (bottom - top)
    return `M${n(x)} ${n(y)}q${n(u * 5)} 4 ${n(u * 9)} 7`
  }).join(''),
)

const garland = ([top, bottom, half]: [number, number, number]) => {
  const y = top + (bottom - top) * 0.72
  const w = half * 0.55
  return `M${n(CX - w)} ${n(y - 3)}Q${CX} ${n(y + 13)} ${n(CX + w)} ${n(y - 6)}`
}

const BAUBLES: [number, number, number, string][] = [
  [56, 340, 5, 'red'], [80, 347, 5.5, 'gold'], [108, 348, 5, 'sand'], [132, 340, 5.5, 'red'],
  [67, 306, 4.6, 'sand'], [95, 314, 5, 'red'], [124, 306, 4.6, 'gold'],
  [76, 274, 4.2, 'gold'], [104, 280, 4.4, 'sand'], [86, 243, 3.8, 'red'], [107, 243, 3.6, 'gold'],
]

function Tree() {
  return (
    <g className="scene-tree">
      <path d="M87 344H103L105 366H85Z" fill="#6a4330" />
      <path d="M91 350V364M97 350V364" stroke="#432719" strokeWidth="1.400" />
      {TIERS.map((t, i) => (
        <g key={i}>
          <path d={tier(...t)} fill="#10241c" opacity=".45" transform="translate(0 4)" />
          <path d={tier(...t)} fill="url(#sn-tree)" />
          <path d={needles[i]} fill="none" stroke="#7fb08d" strokeWidth="1.100" strokeLinecap="round" opacity=".5" />
          <path d={tierSnow(...t, 1)} fill="#e6dcdc" />
          <path d={tierSnow(...t, -1)} fill="#fffaf4" />
          {i < 4 && <path d={garland(t)} fill="none" stroke="#f3cf85" strokeWidth="2.400" strokeLinecap="round" strokeDasharray="0 4.200" />}
        </g>
      ))}
      <path d="M95 171C100 178 103 185 105 190 101 187 99 193 95 189 91 193 89 187 85 190 87 185 90 178 95 171Z" fill="#fffaf4" />
      {BAUBLES.map(([x, y, r, c]) => (
        <g key={`${x}-${y}`}>
          <rect x={x - 1.3} y={y - r - 2} width="2.600" height="2.600" fill="#f1d9a8" />
          <circle cx={x} cy={y} r={r} fill={`url(#sn-${c})`} />
          <ellipse cx={x - r * 0.35} cy={y - r * 0.4} rx={r * 0.28} ry={r * 0.18} fill="#fff" opacity=".85" />
        </g>
      ))}
    </g>
  )
}

const LIGHTS: [number, number, string][] = [
  [95, 199, '#ffd98a'], [84, 226, '#ff9a9e'], [104, 226, '#ffe9bd'], [70, 258, '#ffe9bd'], [92, 262, '#ffd98a'], [117, 259, '#ff9a9e'],
  [74, 292, '#ff9a9e'], [100, 296, '#ffe9bd'], [128, 290, '#ffd98a'], [48, 329, '#ffd98a'], [78, 328, '#ffe9bd'], [106, 330, '#ff9a9e'], [138, 325, '#ffe9bd'],
]

/** Luces y estrella, en su propia capa porque parpadean todo el tiempo. */
function TreeLights() {
  return (
    <svg className="scene-layer scene-front" viewBox={BOX}>
      <g className="scene-star">
        <circle cx="95" cy="164" r="26" fill="url(#sn-glow)" />
        <path d="M95 148 99.500 159 111 160 102 167.500 105 179 95 172.500 85 179 88 167.500 79 160 90.500 159Z" fill="#ffd98a" stroke="#f0b64f" strokeWidth="1" strokeLinejoin="round" />
        <path d="M95 148V165L99.500 159ZM111 160 95 165 102 167.500ZM105 179 95 165V172.500ZM85 179 95 165 88 167.500ZM79 160 95 165 90.500 159Z" fill="#fff4d0" opacity=".75" />
      </g>
      {LIGHTS.map(([x, y, color], i) => (
        <g key={i} className="scene-light" style={{ ['--i' as string]: i }}>
          <circle cx={x} cy={y} r="6.500" fill={color} opacity=".28" />
          <circle cx={x} cy={y} r="2.300" fill={color} />
        </g>
      ))}
    </svg>
  )
}

// ---------- Primer plano ----------
function Gift({ x, y, w, h, box, side, ribbon }: { x: number; y: number; w: number; h: number; box: string; side: string; ribbon: string }) {
  const c = x + w / 2
  return (
    <g>
      <ellipse cx={c} cy={y + h} rx={w * 0.62} ry="3" fill="#8d7680" opacity=".4" />
      <rect x={x} y={y} width={w} height={h} rx="1.500" fill={box} />
      <path d={`M${x + w * 0.72} ${y}H${x + w}V${y + h}H${x + w * 0.72}Z`} fill={side} opacity=".55" />
      <rect x={c - 2.2} y={y} width="4.400" height={h} fill={ribbon} />
      <rect x={x - 1.8} y={y - 1} width={w + 3.6} height="6.500" rx="1.500" fill={box} />
      <rect x={x - 1.8} y={y + 4} width={w + 3.6} height="1.500" fill={side} opacity=".6" />
      <rect x={c - 2.2} y={y - 1} width="4.400" height="6.500" fill={ribbon} />
      <path d={`M${c} ${y - 1}c-9-9-14 0 0 0c14 0 9-9 0 0l-5 5m5-5 5 5`} fill="none" stroke={ribbon} strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  )
}

function CandyCane({ x, y, flip = false }: { x: number; y: number; flip?: boolean }) {
  const d = 'M0 0V-30C0-42 15-42 15-31V-28'
  return (
    <g transform={`translate(${x} ${y})${flip ? ' scale(-1 1)' : ''}`}>
      <ellipse cx="0" cy="1" rx="7" ry="2" fill="#8d7680" opacity=".4" />
      <path d={d} fill="none" stroke="#cdbdbd" strokeWidth="7" strokeLinecap="round" />
      <path d={d} fill="none" stroke="#fff" strokeWidth="5.600" strokeLinecap="round" />
      <path d={d} fill="none" stroke="#d2343b" strokeWidth="5.600" strokeDasharray="4.500 5" />
      <path d="M-1.500-2V-30" stroke="#fff" strokeWidth="1" opacity=".6" />
    </g>
  )
}

function Bunny() {
  return (
    <g className="scene-bunny">
      <ellipse cx="30" cy="392" rx="17" ry="3" fill="#8d7680" opacity=".4" />
      <circle cx="16" cy="383" r="5" fill="#fff" />
      <path d="M17 390C13 378 20 370 30 371 38 372 43 380 41 390Z" fill="#b5917a" />
      <path d="M23 390C21 383 27 379 32 383 35 386 34 390 34 390Z" fill="#a07b65" />
      <path d="M33 363C29 352 30 344 34 345 38 346 38 356 37 363ZM39 363C39 352 43 345 46 347 49 350 45 359 42 365Z" fill="#b5917a" />
      <path d="M34 361C32 353 32 349 34 349 36 350 36 357 36 361ZM41 362C41 354 44 350 45 351 46 353 44 359 42 363Z" fill="#f4a9a3" />
      <ellipse cx="39" cy="369" rx="9.500" ry="8.500" fill="#c4a18a" />
      <ellipse cx="44" cy="372" rx="4.500" ry="3.600" fill="#f3e6da" />
      <circle cx="41" cy="367" r="1.600" fill="#221413" />
      <circle cx="41.600" cy="366.400" r=".5" fill="#fff" />
      <path d="M46.500 370 49 370 47.700 371.800Z" fill="#e06a70" />
      <path d="M33 377C37 380 42 380 46 377" fill="none" stroke="#c8252c" strokeWidth="4" strokeLinecap="round" />
      <path d="M35 378 32 386" stroke="#c8252c" strokeWidth="4" strokeLinecap="round" />
      <ellipse cx="38" cy="390" rx="5" ry="2.500" fill="#f3e6da" />
      <ellipse cx="25" cy="390.500" rx="7" ry="2.500" fill="#f3e6da" />
    </g>
  )
}

/** Dos bolas llegan rodando y arman el muñeco. */
function Snowman() {
  return (
    <g>
      <ellipse className="scene-face" cx="318" cy="381" rx="36" ry="5" fill="#8d7680" opacity=".4" />
      <g className="scene-roll">
        <g className="scene-spin">
          <circle cx="318" cy="352" r="30" fill="url(#sn-ball)" />
          <path d="M300 338C304 331 311 327 319 328M330 372C337 369 342 362 343 354M305 363C308 368 313 370 318 370M316 340C322 338 328 341 330 346" fill="none" stroke="#cbbcc2" strokeWidth="1.800" strokeLinecap="round" />
        </g>
      </g>
      <g className="scene-head">
        <circle cx="318" cy="309" r="20" fill="url(#sn-ball)" />
        <path d="M331 321C335 317 336 312 336 308" fill="none" stroke="#cbbcc2" strokeWidth="1.800" strokeLinecap="round" />
      </g>
      <g className="scene-face">
        {/* Brazos con guantes */}
        <path d="M290 343 268 326M275 331 271 336M346 343 367 322M360 329 366 333" stroke="#6a4330" strokeWidth="3.200" strokeLinecap="round" />
        <path d="M290 342 270 326.500M346 342 366 322" stroke="#a87a5b" strokeWidth="1" strokeLinecap="round" />
        <path d="M270 330C262 330 258 323 261 318 264 314 268 316 269 319 270 315 275 317 275 321 275 326 273 329 270 330Z" fill="#c8252c" />
        <path d="M365 326C359 322 359 315 363 311 367 308 371 311 371 314 374 312 378 315 376 319 374 324 370 327 365 326Z" fill="#c8252c" />
        <path d="M266 331 275 326M362 321 371 327" stroke="#fbf6ee" strokeWidth="3" strokeLinecap="round" />
        {/* Bufanda */}
        <path d="M327 326 333 350 343 347 336 323Z" fill="#a31c24" />
        <path d="M329.500 335 338.500 332.500M331.500 342.500 340.800 340" stroke="#f1d9a8" strokeWidth="2" />
        <path d="M333.500 350 334.500 354M337 349 338 353.500M341 348 342 352" stroke="#f1d9a8" strokeWidth="1.500" strokeLinecap="round" />
        <path d="M300 321C309 329 327 329 336 321L338 328C327 337 309 337 298 328Z" fill="#c8252c" />
        <path d="M306 326 305 333M314 328 313.500 335M323 328 323.500 335M331 326 332.500 332" stroke="#f1d9a8" strokeWidth="2" />
        {/* Cara */}
        <circle cx="311" cy="304" r="2.500" fill="#221413" />
        <circle cx="325" cy="304" r="2.500" fill="#221413" />
        <circle cx="311.900" cy="303.100" r=".8" fill="#fff" />
        <circle cx="325.900" cy="303.100" r=".8" fill="#fff" />
        <path d="M307 298.500 313 297.500M323 297.500 329 298.500" stroke="#221413" strokeWidth="1.500" strokeLinecap="round" />
        <circle cx="306" cy="311" r="3.200" fill="#f4a9a3" opacity=".6" />
        <circle cx="330" cy="311" r="3.200" fill="#f4a9a3" opacity=".6" />
        <path d="M318 307C312 307 304 310 299 313 306 314 314 314 318 312.500Z" fill="#e8853d" />
        <path d="M310 309.500 311 312.500M306 311 306.600 313" stroke="#b85f22" strokeWidth="1" />
        <path d="M312 317.500Q318 321.500 325 317" fill="none" stroke="#221413" strokeWidth="2.400" strokeDasharray="0 3.600" strokeLinecap="round" />
        {/* Botones */}
        {[343, 353, 363].map((y) => (
          <g key={y}>
            <circle cx="315" cy={y} r="2.600" fill="#221413" />
            <circle cx="314.200" cy={y - 0.8} r=".8" fill="#fff" opacity=".7" />
          </g>
        ))}
        {/* Sombrero */}
        <path d="M306 289 304 264C304 261 332 261 332 264L330 289Z" fill="url(#sn-hat)" />
        <path d="M305.500 280 330.700 280 330 289H306Z" fill="#c8252c" />
        <path d="M296 291C296 286 340 286 340 291 340 295 296 295 296 291Z" fill="#2b1614" />
        <path d="M304 264C306 258 313 260 318 258 324 257 331 259 332 264 328 267 325 264 320 266 314 268 309 265 304 264Z" fill="#fffaf4" />
        <path d="M324 283C327 277 333 277 336 279 335 283 330 286 324 283ZM324 283C321 278 316 277 313 280 315 284 320 286 324 283Z" fill="#2f6a4c" />
        <circle cx="323" cy="284" r="2" fill="#ff5a60" />
        <circle cx="326.500" cy="284.500" r="2" fill="#ff5a60" />
      </g>
    </g>
  )
}

function Foreground() {
  return (
    <svg className="scene-layer scene-front" viewBox={BOX}>
      <defs>
        <linearGradient id="sn-ground" x1="0" y1="350" x2="0" y2="440" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fffaf5" />
          <stop offset="1" stopColor="#d9c9ce" />
        </linearGradient>
        <linearGradient id="sn-tree">
          <stop offset="0" stopColor="#4b8a69" />
          <stop offset=".5" stopColor="#30664b" />
          <stop offset="1" stopColor="#1d4534" />
        </linearGradient>
        <linearGradient id="sn-hat">
          <stop offset="0" stopColor="#5b3530" />
          <stop offset="1" stopColor="#2b1614" />
        </linearGradient>
        <radialGradient id="sn-ball" cx=".34" cy=".28" r=".85">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".6" stopColor="#f2e9e8" />
          <stop offset="1" stopColor="#c3b1ba" />
        </radialGradient>
        {[['red', '#ff6a70', '#98151d'], ['gold', '#ffe3a1', '#c98a2c'], ['sand', '#fffaf0', '#c4ac88']].map(([id, a, b]) => (
          <radialGradient key={id} id={`sn-${id}`} cx=".35" cy=".3" r=".8">
            <stop offset="0" stopColor={a} />
            <stop offset="1" stopColor={b} />
          </radialGradient>
        ))}
      </defs>
      <path d="M-1200 900V372C-700 350-300 378-60 360 60 348 150 354 240 366 330 374 430 356 600 368 1000 385 1300 352 1590 370V900Z" fill="url(#sn-ground)" />
      <path d="M-40 398C60 384 120 396 190 404M210 412C270 400 330 408 420 398" fill="none" stroke="#c9b7be" strokeWidth="2" opacity=".5" strokeLinecap="round" />
      <ellipse cx="95" cy="366" rx="58" ry="6" fill="#8d7680" opacity=".4" />
      <Tree />
      <g className="scene-gifts">
        <Gift x={138} y={352} w={30} h={25} box="#c8252c" side="#7d1219" ribbon="#f3cf85" />
        <Gift x={56} y={358} w={24} h={19} box="#e2d0b2" side="#a98a63" ribbon="#c8252c" />
        <Gift x={122} y={366} w={22} h={18} box="#3a7258" side="#1d4534" ribbon="#fbf6ee" />
        <Gift x={83} y={364} w={17} h={24} box="#f4a9a3" side="#c46a68" ribbon="#fffaf4" />
      </g>
      <g className="scene-canes">
        <CandyCane x={214} y={384} />
        <CandyCane x={262} y={388} flip />
      </g>
      <Snowman />
      <g className="scene-pile">
        <ellipse cx="358" cy="404" rx="24" ry="3.500" fill="#8d7680" opacity=".4" />
        {[[345, 396], [361, 397], [374, 398], [353, 384], [367, 385], [360, 373]].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="8" fill="url(#sn-ball)" />
        ))}
      </g>
      <Bunny />
      <g className="scene-ball">
        <circle cx="196" cy="404" r="11" fill="url(#sn-ball)" />
        <path d="M188 400C190 396 194 394 198 395M200 411C204 409 206 406 206 402" fill="none" stroke="#cbbcc2" strokeWidth="1.400" strokeLinecap="round" />
      </g>
    </svg>
  )
}

// ---------- Trineo ----------
function Reindeer({ x, y, i, leader = false }: { x: number; y: number; i: number; leader?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="scene-gallop" style={{ ['--i' as string]: i }}>
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 34 10 40 4 38M41 34 50 39 55 35" stroke="#74523a" strokeWidth="3" />
          <path d="M4 38 2 37M55 35 56.500 33" stroke="#2b1614" strokeWidth="3.400" />
          <path d="M48 7C46 1 48-4 43-9M47 0C44-1 41-3 40-6M46.500-4 48-8M51 7C52 1 57 0 57-6M52.500 1.500C55 1 59 1 61-2M56-2 53-6" stroke="#e2cda9" strokeWidth="1.700" />
        </g>
        <path d="M11 28C6 28 4 24 5 20 9 20 12 23 13 26Z" fill="#fbf0e2" />
        <path d="M10 30C9 24 15 21 22 22 30 23 35 22 39 18L44 9C46 5 51 4 55 7L62 11C65 13 64 17 60 17.500L54 17.500C51 18 50 21 49 25 47 33 42 37 34 37 26 37 22 36 17 37 12 37 10 34 10 30Z" fill="url(#sn-deer)" />
        <path d="M19 35.500C25 33.500 33 35 40 33.500 34 38 24 37.500 19 35.500ZM44 13C41 18 42 25 45 28 48 25 49 21 51 17.500Z" fill="#ecd5b6" opacity=".8" />
        <path d="M57 11.500 62 11.500C65 13 64 17 60 17.500L56 17.500C55 15 55 13 57 11.500Z" fill="#ecd5b6" />
        <path d="M46 9 39 5C39 9 42 12 46 12Z" fill="#a97e5b" />
        <path d="M44.500 9 41 7C41.500 9 43 10.500 45 11Z" fill="#f4a9a3" />
        <g fill="none" stroke="#a97e5b" strokeWidth="3.400" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 35 14 43 7 44M38 35 46 42 52 41" />
          <path d="M7 44 5 43.800M52 41 54 40" stroke="#2b1614" strokeWidth="3.800" />
        </g>
        <path d="M20 22C27 23 33 23 38 19.500L39 30C33 33 26 33 21 32Z" fill="#b3222a" />
        <path d="M21 31.500C26 33 33 33 39 29.500" fill="none" stroke="#f3cf85" strokeWidth="2" />
        <path d="M27 27.500 29.500 25 32 27.500 29.500 30Z" fill="#f3cf85" />
        <path d="M42.500 14.500 51 19" stroke="#c8252c" strokeWidth="3" />
        <circle cx="50" cy="21" r="2" fill="#f3cf85" stroke="#a9752a" strokeWidth=".6" />
        <circle cx="54.500" cy="10.500" r="1.400" fill="#221413" />
        <circle cx="55" cy="10" r=".5" fill="#fff" />
        {leader && <circle cx="63.500" cy="13" r="8" fill="#ff5a60" opacity=".35" />}
        <circle cx="63.500" cy="13" r={leader ? 3 : 1.8} fill={leader ? '#ff4a52' : '#2b1614'} />
      </g>
    </g>
  )
}

function Sleigh() {
  return (
    <svg className="scene-sleigh" viewBox="0 -16 290 90">
      <defs>
        <linearGradient id="sn-deer" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c0946c" />
          <stop offset="1" stopColor="#90664a" />
        </linearGradient>
        <linearGradient id="sn-sleigh" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dc3a42" />
          <stop offset="1" stopColor="#7d1219" />
        </linearGradient>
        <radialGradient id="sn-sack" cx=".35" cy=".3" r=".9">
          <stop offset="0" stopColor="#c9a878" />
          <stop offset="1" stopColor="#7e5f3e" />
        </radialGradient>
      </defs>
      {/* Estela */}
      <path d="M-4 50C-50 60-90 58-140 74M-2 42C-40 50-70 46-110 56" fill="none" stroke="#ffe3a1" strokeWidth="2.600" strokeDasharray="0 9" strokeLinecap="round" opacity=".65" />
      <path d="M68 32C100 46 130 30 154 29M68 32C120 52 180 32 206 25M68 32C140 58 230 32 256 21" fill="none" stroke="#e2cda9" strokeWidth="1" />
      <Reindeer x={105} y={10} i={0} />
      <Reindeer x={157} y={6} i={1} />
      <Reindeer x={209} y={2} i={2} leader />
      {/* Regalos y saco */}
      <path d="M8 18 20 14 24 28 12 32Z" fill="#3a7258" />
      <path d="M14 16 18 30M9.500 24 22 20" stroke="#f3cf85" strokeWidth="2" />
      <path d="M14 40C8 24 17 11 27 9L24 2C28 4 32 0 36 4L32 9C44 13 47 28 41 42Z" fill="url(#sn-sack)" />
      <path d="M25 9.500 33.500 9.500" stroke="#c8252c" strokeWidth="2.600" strokeLinecap="round" />
      <path d="M21 20C19 25 19 30 20 35M35 17C37 22 38 28 37 34M27 14V20" fill="none" stroke="#6b4e31" strokeWidth="1.200" strokeLinecap="round" opacity=".7" />
      <path d="M25 24H33V32H25Z" fill="#a31c24" stroke="#f1d9a8" strokeWidth="1" strokeDasharray="1.600 1.200" />
      {/* Papá Noel */}
      <path d="M43 42C41 27 46 20 54 20 63 20 67 28 66 42Z" fill="url(#sn-sleigh)" />
      <path d="M43 37H66" stroke="#2b1614" strokeWidth="3.200" />
      <rect x="54" y="34.800" width="5" height="4.400" rx="1" fill="none" stroke="#f3cf85" strokeWidth="1.300" />
      <path d="M56 22V34" stroke="#fbf6ee" strokeWidth="2.600" />
      <path d="M60 27 67 32" stroke="#dc3a42" strokeWidth="6.500" strokeLinecap="round" />
      <path d="M66 29.500 64.500 34" stroke="#fbf6ee" strokeWidth="3" strokeLinecap="round" />
      <circle cx="69.500" cy="32.500" r="2.700" fill="#2f6a4c" />
      <g className="scene-wave">
        <path d="M47 27 38 17" stroke="#c22c34" strokeWidth="6" strokeLinecap="round" />
        <path d="M40.500 16.500 36.500 20" stroke="#fbf6ee" strokeWidth="3" strokeLinecap="round" />
        <circle cx="36.500" cy="14.500" r="3" fill="#2f6a4c" />
      </g>
      <circle cx="56" cy="12.500" r="7" fill="#f3c6a8" />
      <path d="M48.500 13C47 24 53 29 59 27 64 25 65 20 63.500 15.500 60 18 58 17 56 17 53 17 50 16 48.500 13Z" fill="#fffaf4" />
      <path d="M52 20C53 23 55 25 57 25M59 20C59 22 60 24 61 24" fill="none" stroke="#d8cdcb" strokeWidth="1" strokeLinecap="round" />
      <path d="M55 17C57 15.500 59 16 60 17 61 16 63 16 64 17.500 62 19 60 18.500 60 18 59 19 56 19 55 17Z" fill="#fff" />
      <circle cx="61.500" cy="14" r="1.700" fill="#ee9b86" />
      <circle cx="58.500" cy="11.500" r=".95" fill="#221413" />
      <circle cx="62" cy="11.500" r=".85" fill="#221413" />
      <circle cx="56" cy="14.500" r="1.700" fill="#f08a80" opacity=".6" />
      <path d="M48 9C48 0 54-4 59-2 53-5 43-3 39 6L41 9C44 4 47 4 48 9ZM48 9C49 0 58-4 64 8Z" fill="#dc3a42" />
      <path d="M48 9C48 1 53-2 57-2" fill="none" stroke="#98151d" strokeWidth="1" />
      <path d="M48.500 9.500C53 7 60 7 64 9" fill="none" stroke="#fffaf4" strokeWidth="3.800" strokeLinecap="round" />
      <circle cx="39.500" cy="8.500" r="3" fill="#fffaf4" />
      {/* Trineo */}
      <path d="M8 34C5 48 12 56 26 56H58C73 56 80 46 78 28 71 32 69 41 58 41H33C22 41 22 27 12 25 6 24 7 30 8 34Z" fill="url(#sn-sleigh)" />
      <path d="M12 25C22 27 22 41 33 41H58C69 41 71 32 78 28" fill="none" stroke="#f3cf85" strokeWidth="2.600" strokeLinecap="round" />
      <path d="M12 46C15 52 21 53 28 53H56C64 53 70 49 73 42" fill="none" stroke="#f3cf85" strokeWidth="1.200" strokeLinecap="round" />
      <path d="M30 47C26 43 32 41 33 46 34 51 42 50 42 46.500 42 43 37 44 38.500 47M56 47C60 43 54 41 53 46 52 51 44 50 44 46.500 44 43 49 44 47.500 47" fill="none" stroke="#f3cf85" strokeWidth="1.300" strokeLinecap="round" />
      <path d="M24 56 22 64M42 56V64M59 56 61 64" stroke="#d9a94e" strokeWidth="2.400" strokeLinecap="round" />
      <path d="M2 60C3 64 7 64 12 64H72C84 64 90 54 82 48 78 46 75 50 78 52" fill="none" stroke="#f3cf85" strokeWidth="2.800" strokeLinecap="round" />
      {/* Farolito */}
      <circle cx="80" cy="27" r="12" fill="url(#sn-glow)" />
      <circle cx="80" cy="27" r="2.800" fill="#fff0b8" stroke="#d9a94e" strokeWidth="1" />
    </svg>
  )
}

export function SnowScene() {
  return (
    <div aria-hidden="true">
      <Sky />
      <Landscape />
      <Smoke />
      <Village />
      <Sleigh />
      <Foreground />
      <TreeLights />
    </div>
  )
}
