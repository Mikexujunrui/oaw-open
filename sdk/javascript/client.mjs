import {createHash, randomUUID} from 'node:crypto'

export class OawError extends Error {
  constructor(code, status = 0) {
    super(code)
    this.code = code
    this.status = status
  }
}

const publicRoutes = new Set(['/api/version', '/api/compatibility', '/api/limits', '/.well-known/oaw-security.json'])
const maxResponse = 8 * 1024 * 1024

function check(condition) {
  if (!condition) throw new OawError('invalid_input')
}

function methodPath(method, path) {
  if (method === 'GET' && publicRoutes.has(path)) return
  check(['GET', 'POST'].includes(method) && typeof path === 'string' &&
    /^\/api\/[a-zA-Z0-9_/-]+(?:\?[\x21-\x7e]+)?$/.test(path) &&
    !/[#\\'"<>]/.test(path) && !/%(?![\da-fA-F]{2})/.test(path))
}

export function signingBytes(method, path, time, nonce, body = Buffer.alloc(0)) {
  methodPath(method, path)
  check(Number.isSafeInteger(time) && time >= 0 && typeof nonce === 'string' &&
    /^[\w-]{1,80}$/.test(nonce) && body instanceof Uint8Array &&
    (method === 'POST' || !body.byteLength))
  const digest = createHash('sha256').update(body).digest('hex')
  return Buffer.from([method, path, time, nonce, digest].join('\n'))
}

export function parse(status, bytes) {
  if (status < 200 || status >= 300) throw new OawError('http', status)
  try {
    const data = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes))
    if (data && typeof data === 'object' && !Array.isArray(data)) return data
  } catch {}
  throw new OawError('invalid_response', status)
}

export function client(origin, {key, sign} = {}) {
  let url
  try { url = new URL(origin) } catch { throw new OawError('invalid_origin') }
  check(typeof origin === 'string' && /^(?:https:\/\/[a-z0-9.-]+(?::\d+)?|http:\/\/127\.0\.0\.1:\d+)\/?$/.test(origin) &&
    url.port !== '0' && (origin === url.origin || origin === url.origin + '/') &&
    (url.protocol === 'https:' || /^http:\/\/127\.0\.0\.1:\d+$/.test(url.origin)))
  check((!key && !sign) || (typeof key === 'string' && /^[\w-]{1,100}$/.test(key) && typeof sign === 'function'))

  return async function request(path, data, {signal} = {}) {
    const method = data === undefined ? 'GET' : 'POST'
    methodPath(method, path)
    const target = new URL(path, url)
    check(target.origin === url.origin && target.pathname + target.search === path)
    const headers = {'Content-Type':'application/json'}
    let body
    if (method === 'POST') {
      check(data && typeof data === 'object' && !Array.isArray(data))
      try { body = Buffer.from(JSON.stringify(data)) } catch { throw new OawError('invalid_input') }
    }
    if (!(method === 'GET' && publicRoutes.has(path))) {
      if (!key) throw new OawError('signer_required')
      const time = Date.now(), nonce = randomUUID()
      const bytes = signingBytes(method, path, time, nonce, body)
      let signature
      try { signature = Buffer.from(await sign(bytes)) } catch { throw new OawError('signing_failed') }
      if (signature.length !== 64) throw new OawError('signing_failed')
      Object.assign(headers, {'X-Key':key, 'X-Time':String(time), 'X-Nonce':nonce,
        'X-Signature':signature.toString('base64url')})
    }
    const timeout = AbortSignal.timeout(35000)
    try {
      const response = await fetch(target, {
        method, headers, body, credentials:'omit', redirect:'manual',
        signal:signal ? AbortSignal.any([timeout, signal]) : timeout
      })
      if (!response.ok) {
        await response.body?.cancel()
        throw new OawError('http', response.status)
      }
      let size = 0
      const chunks = []
      if (response.body) for await (const chunk of response.body) {
        if ((size += chunk.length) > maxResponse) throw new OawError('response_too_large')
        chunks.push(chunk)
      }
      return parse(response.status, Buffer.concat(chunks))
    } catch (error) {
      if (error instanceof OawError) throw error
      throw new OawError(signal?.aborted ? 'stopped' : 'transport')
    }
  }
}
