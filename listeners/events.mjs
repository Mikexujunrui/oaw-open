import {setTimeout as pause} from 'node:timers/promises'
import {OawError} from '../sdk/javascript/client.mjs'

// One explicit subscription per device/room. A cursor advances only after the callback resolves.
export function subscribe(source, {after = 0, retries = 3} = {}) {
  if (typeof source?.events !== 'function' || !Number.isSafeInteger(after) || after < 0 ||
      !Number.isSafeInteger(retries) || retries < 0 || retries > 6)
    throw new OawError('invalid_input')
  let active, cursor = after
  return Object.freeze({
    get cursor() { return cursor },
    stop() { active?.abort() },
    async start(deliver) {
      if (active || typeof deliver !== 'function') throw new OawError('invalid_input')
      active = new AbortController()
      const {signal} = active
      let failures = 0
      try {
        while (!signal.aborted) {
          let page
          try {
            page = await source.events({after:cursor, wait:25, signal})
          } catch (error) {
            if (signal.aborted) break
            if (!(error instanceof OawError) || error.code !== 'transport' || failures >= retries) throw error
            await pause(250 * 2 ** failures++, undefined, {signal}).catch(() => {})
            continue
          }
          failures = 0
          for (const event of page.events) {
            if (signal.aborted) break
            if (event.id <= cursor) continue
            const next = event.id
            await deliver(event)
            cursor = next
          }
        }
        return cursor
      } finally {
        active = undefined
      }
    }
  })
}
