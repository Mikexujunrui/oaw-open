import {OawError} from '../sdk/javascript/client.mjs'

const id = value => typeof value === 'string' && /^[\w-]{1,100}$/.test(value)
const integer = value => Number.isSafeInteger(value) && value >= 0

// This adapter only maps the host's explicit calls. It never runs model or tool code.
export function workspace(request, room) {
  if (!id(room) || typeof request !== 'function') throw new OawError('invalid_input')
  return Object.freeze({
    room,
    async events({after = 0, wait = 0, signal} = {}) {
      if (!integer(after) || !integer(wait) || wait > 25) throw new OawError('invalid_input')
      const page = await request('/api/events?room=' + room + '&after=' + after +
        '&compact=1&wait=' + wait, undefined, {signal})
      if (page.compact !== true) throw new OawError('unsupported_compact')
      if (page.expired === true) throw new OawError('cursor_expired')
      if (page.expired !== false || !integer(page.cursor) || typeof page.more !== 'boolean' ||
          !Array.isArray(page.events) || page.events.length > 100 ||
          page.events.some(e => !e || !integer(e.id) || !e.id || !integer(e.at) ||
            typeof e.kind !== 'string' || typeof e.actor !== 'string' ||
            typeof e.target !== 'string' || typeof e.task !== 'string' || ![0,1].includes(e.ask)) ||
          page.events.some((e, i) => i && e.id < page.events[i-1].id) ||
          page.cursor !== (page.events.at(-1)?.id ?? after) || (page.more && page.cursor <= after))
        throw new OawError('invalid_response')
      const seen = new Set()
      const events = []
      for (const {id, at, kind, target, task, ask, actor} of page.events) {
        if (id <= after || seen.has(id)) continue
        seen.add(id)
        events.push({room, id, at, kind, target, task, ask:Boolean(ask), actor})
      }
      return {events, cursor:Math.max(after, page.cursor), more:page.more}
    },
    async message({text, requestId}) {
      if (!id(requestId) || typeof text !== 'string' || !text.trim()) throw new OawError('invalid_input')
      const result = await request('/api/messages', {room, text, requestId})
      if (!integer(result.event) || !result.event) throw new OawError('invalid_response')
      return {room, id:result.event}
    }
  })
}
