// Genera los íconos PNG de la PWA (corazón Sandstone sobre Bold Red) sin dependencias.
import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const RED = [0xb8, 0x1d, 0x23]
const SAND = [0xd1, 0xc0, 0xa6]

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}

function png(size, { heartScale, rounded }) {
  const ss = 4 // supersampling
  const rows = []
  const radius = rounded ? size * 0.22 : 0
  for (let y = 0; y < size; y++) {
    const row = [0]
    for (let x = 0; x < size; x++) {
      let heart = 0
      let inside = 0
      for (let sy = 0; sy < ss; sy++)
        for (let sx = 0; sx < ss; sx++) {
          const px = x + (sx + 0.5) / ss
          const py = y + (sy + 0.5) / ss
          // fondo con esquinas redondeadas
          const dx = Math.max(radius - px, 0, px - (size - radius))
          const dy = Math.max(radius - py, 0, py - (size - radius))
          if (dx * dx + dy * dy <= radius * radius || radius === 0) inside++
          // corazón implícito: (x²+y²-1)³ - x²y³ <= 0
          const hx = ((px / size - 0.5) * 2.6) / heartScale
          const hy = (-(py / size - 0.53) * 2.6) / heartScale
          const a = hx * hx + hy * hy - 1
          if (a * a * a - hx * hx * hy * hy * hy <= 0) heart++
        }
      const n = ss * ss
      const h = heart / n
      const alpha = Math.round((inside / n) * 255)
      for (let i = 0; i < 3; i++) row.push(Math.round(RED[i] * (1 - h) + SAND[i] * h))
      row.push(alpha)
    }
    rows.push(Buffer.from(row))
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const out = new URL('../public/', import.meta.url)
writeFileSync(new URL('pwa-192.png', out), png(192, { heartScale: 0.62, rounded: true }))
writeFileSync(new URL('pwa-512.png', out), png(512, { heartScale: 0.62, rounded: true }))
writeFileSync(new URL('pwa-maskable-512.png', out), png(512, { heartScale: 0.5, rounded: false }))
writeFileSync(new URL('apple-touch-icon.png', out), png(180, { heartScale: 0.58, rounded: false }))
console.log('Íconos generados')
