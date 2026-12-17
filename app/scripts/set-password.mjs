#!/usr/bin/env node
/**
 * Fija la contraseña de una de las dos personas sin que pase por ningún chat ni archivo.
 * Las personas son los "slots" internos p1 y p2 (ver shared/people.ts y couple.config.ts).
 *
 *   npm run set-password -- p1               → base de producción (D1 remoto)
 *   npm run set-password -- p2 --local       → base local de wrangler
 *
 * La contraseña se pide oculta, se convierte en hash PBKDF2 aquí mismo y solo el hash viaja a D1.
 * Cambiarla cierra las sesiones abiertas de esa persona.
 */
import { execFileSync } from 'node:child_process'
import { webcrypto as crypto } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [user, ...flags] = process.argv.slice(2)
if (!['p1', 'p2'].includes(user)) {
  console.error('Uso: npm run set-password -- <p1|p2> [--local]')
  process.exit(1)
}
const target = flags.includes('--local') ? '--local' : '--remote'

function ask(prompt) {
  return new Promise((resolve) => {
    const { stdin, stdout } = process
    stdout.write(prompt)
    if (!stdin.isTTY) {
      let buf = ''
      stdin.setEncoding('utf8')
      stdin.on('data', (d) => (buf += d))
      stdin.on('end', () => resolve(buf.split('\n')[0]))
      return
    }
    stdin.setRawMode(true)
    stdin.resume()
    stdin.setEncoding('utf8')
    let value = ''
    const onData = (ch) => {
      if (ch === '\r' || ch === '\n') {
        stdin.setRawMode(false)
        stdin.pause()
        stdin.off('data', onData)
        stdout.write('\n')
        resolve(value)
      } else if (ch === '\u0003') process.exit(130)
      else if (ch === '\u007f') value = value.slice(0, -1)
      else value += ch
    }
    stdin.on('data', onData)
  })
}

const b64url = (bytes) => Buffer.from(bytes).toString('base64url')

const password = await ask(`Nueva contraseña para ${user}: `)
if (password.length < 8) {
  console.error('Usa al menos 8 caracteres.')
  process.exit(1)
}
if (process.stdin.isTTY && (await ask('Repítela: ')) !== password) {
  console.error('No coinciden.')
  process.exit(1)
}

const iterations = 100_000 // máximo que acepta Cloudflare Workers
const salt = crypto.getRandomValues(new Uint8Array(16))
const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256)
const hash = `pbkdf2-sha256$${iterations}$${b64url(salt)}$${b64url(new Uint8Array(bits))}`

const dir = mkdtempSync(join(tmpdir(), 'couple-hub-'))
const file = join(dir, 'set-password.sql')
writeFileSync(
  file,
  `INSERT INTO users (id, password_hash) VALUES ('${user}', '${hash}')
     ON CONFLICT(id) DO UPDATE SET password_hash = excluded.password_hash, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now');
   DELETE FROM sessions WHERE user_id = '${user}';\n`,
  { mode: 0o600 },
)
try {
  execFileSync('npx', ['wrangler', 'd1', 'execute', 'DB', target, `--file=${file}`, '--yes'], { stdio: ['ignore', 'ignore', 'inherit'] })
  console.log(`Listo: contraseña de ${user} guardada (${target === '--local' ? 'local' : 'producción'}).`)
} finally {
  rmSync(dir, { recursive: true, force: true })
}
