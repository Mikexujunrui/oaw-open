import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {generateKeyPairSync, sign, verify} from 'node:crypto'
import {client, signingBytes, parse, OawError} from '../sdk/javascript/client.mjs'
import {workspace} from '../connectors/workspace.mjs'
import {subscribe} from '../listeners/events.mjs'

const vectors = JSON.parse(readFileSync(new URL('../protocol/vectors.json', import.meta.url)))
const scope = 'https://example.invalid'

test('Python and JavaScript produce identical Ed25519 input bytes and decode shared responses', () => {
  const output = execFileSync(process.platform === 'win32' ? 'python' : 'python3',
    ['-B', '-X', 'utf8', fileURLToPath(new URL('./check.py', import.meta.url))], {windowsHide:true})
  const python = JSON.parse(output)
  const keys = generateKeyPairSync('ed25519')
  vectors.requests.forEach(({method, path, time, nonce, bodyHex, expected}, i) => {
    const payload = signingBytes(method, path, time, nonce, Buffer.from(bodyHex, 'hex'))
    assert.equal(payload.toString(), expected)
    assert.equal(payload.toString('hex'), python[i])
    assert.ok(verify(null, payload, keys.publicKey, sign(null, Buffer.from(python[i], 'hex'), keys.privateKey)))
  })
  for (const {status, body, result, error} of vectors.responses) {
    const decode = () => parse(status, Buffer.from(body))
    if (error) assert.throws(decode, {code:error, status})
    else assert.deepEqual(decode(), result)
  }
})

test('explicit calls only, origin isolation, signed JSON, sanitized errors and no redirect', async t => {
  const calls = [], signed = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({url, ...options})
    return new Response('{"event":9}', {status:calls.length === 1 ? 302 : 200})
  })
  assert.throws(() => client('http://example.invalid'), OawError)
  const request = client(scope, {key:'demo', sign: bytes => { signed.push(bytes); return Buffer.alloc(64) }})
  const source = workspace(request, 'demo')
  subscribe(source)
  await assert.rejects(request('//example.invalid'), {code:'invalid_input'})
  await assert.rejects(client(scope)('/api/me'), {code:'signer_required'})
  const invalid = client(scope, {key:'demo', sign() { throw Error('untrusted') }})
  await assert.rejects(invalid('/api/me'), {message:'signing_failed'})
  assert.equal(calls.length, 0)
  await assert.rejects(request('/api/version'), {status:302})
  assert.equal(calls[0].redirect, 'manual')
  assert.equal(calls[0].headers['X-Key'], undefined)
  assert.deepEqual(await source.message({text:'你好', requestId:'r1', extra:'omit'}), {room:'demo', id:9})
  assert.equal(calls.length, 2)
  const {url, body, headers} = calls[1]
  assert.equal(url.href, scope + '/api/messages')
  assert.equal(body.toString('hex'), vectors.requests[2].bodyHex)
  assert.deepEqual(signed, [signingBytes('POST', url.pathname, +headers['X-Time'], headers['X-Nonce'], body)])
})

const event = id => ({id, at:1, actor:'a', task:'', target:'', kind:'message', ask:0, body:'omit'})
const page = (...ids) => ({events:ids.map(event), more:false, expired:false, compact:true, cursor:ids.at(-1)})
test('compact listener deduplicates, resumes after disconnect and stops on revocation', async () => {
  const calls = [], seen = []
  const listener = subscribe(workspace(async path => {
    calls.push(path)
    if (calls.length === 1) return page(1, 1, 3)
    if (calls.length === 2) throw new OawError('transport')
    if (calls.length === 3) return page(3, 5)
    throw new OawError('http', 403)
  }, 'demo'))
  await assert.rejects(listener.start(e => {
    assert.equal(e.body, undefined)
    seen.push(e.id)
  }), {status:403})
  assert.deepEqual(seen, [1, 3, 5])
  assert.equal(listener.cursor, 5)
  assert.equal(calls[1], calls[2])
  assert.equal(calls.length, 4)
})

test('stale and unsupported pages stop; failed handoff does not advance; explicit stop cancels waits', async () => {
  for (const [patch, code] of [[{expired:true}, 'cursor_expired'], [{compact:false}, 'unsupported_compact']]) {
    const listener = subscribe(workspace(async () => ({...page(3), ...patch}), 'demo'))
    await assert.rejects(listener.start(assert.fail), {code})
    assert.equal(listener.cursor, 0)
  }
  const listener = subscribe(workspace(async () => page(1, 2), 'demo'))
  await assert.rejects(listener.start(() => { throw Error('handoff') }), /handoff/)
  assert.equal(listener.cursor, 0)
  assert.equal(await listener.start(() => listener.stop()), 1)
  let signal
  const waiting = subscribe(workspace(async (_, __, options) => {
    signal = options.signal
    await new Promise(resolve => signal.addEventListener('abort', resolve))
    return page(9)
  }, 'demo'))
  const done = waiting.start(assert.fail)
  waiting.stop()
  assert.ok(signal.aborted)
  assert.equal(await done, 0)
})
