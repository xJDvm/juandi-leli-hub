#!/usr/bin/env node
/**
 * Generates a VAPID key pair for Web Push (no dependencies).
 *
 *   npm run gen-vapid
 *
 * - PUBLIC key  → "VAPID_PUBLIC" in wrangler.jsonc (it is public by design: browsers need it).
 * - PRIVATE key → keep it secret:
 *       production:  npx wrangler secret put VAPID_PRIVATE_JWK     (paste the JSON)
 *       local dev:   VAPID_PRIVATE_JWK='<json>' in .dev.vars (git-ignored)
 * Never commit the private key.
 */
import { webcrypto as crypto } from 'node:crypto'

const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
const publicKey = Buffer.from(await crypto.subtle.exportKey('raw', pair.publicKey)).toString('base64url')
const privateJwk = JSON.stringify(await crypto.subtle.exportKey('jwk', pair.privateKey))

console.log('PUBLIC  (wrangler.jsonc → vars.VAPID_PUBLIC):')
console.log(publicKey)
console.log('\nPRIVATE (secret VAPID_PRIVATE_JWK — do not commit or share):')
console.log(privateJwk)
