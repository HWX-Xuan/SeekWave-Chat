import { lookup } from './round.js'

// The API key is sent only to DeepSeek. These are data for its Fetch tool,
// never destinations for a local HTTP request.
export function webUrl(raw) {
  if (typeof raw !== 'string' || raw.length > 8192 || !/^https?:\/\//i.test(raw)) return ''
  try {
    const u = new URL(raw)
    if (!u.hostname || u.username || u.password) return ''
    u.hash = ''
    return u.href.length <= 8192 ? u.href : ''
  } catch {
    return ''
  }
}
export function refsFrom(rows) {
  const refs = new Map()
  for (const x of rows || []) {
    const url = webUrl(x?.url)
    if (!url) continue
    const title = typeof x.title === 'string' && x.title ? x.title.slice(0, 256) : url
    if (!refs.has(url) || title !== url) refs.set(url, { url, title })
    if (refs.size === 100) break
  }
  return [...refs.values()]
}
export function webPlan(messages, mode) {
  if (mode === 'off') return
  const text = messages.at(-1)?.content || ''
  const urls = [...text.matchAll(/https?:\/\/[^\s<>"`，。！？；、（）【】《》“”‘’]+/gi)].map(([raw]) => {
    let url = raw.replace(/[.,;:!?'，。]+$/, '')
    while (url.endsWith(')') && url.split(')').length > url.split('(').length) url = url.slice(0, -1)
    return { url }
  })
  if (urls.length) {
    const pages = refsFrom(urls).slice(0, 3)
    return pages.length ? { pages } : undefined
  }
  const reference = referencedPage(messages)
  if (reference) return { pages: [reference] }
  return queryPlan(messages, mode, text)
}
export function referencedPage(messages) {
  const text = messages.at(-1)?.content || ''
  if (/https?:\/\//i.test(text)) return
  const previous = messages.findLast((m) => m.role === 'assistant' && m.sources?.length)
  const index = text.match(
    /第\s*([一二三四五六七八九十]|\d+)\s*(?:条|个|篇|项|则|处)|(?:source|result|link|来源|链接)\s*#?\s*(\d+)/i,
  )
  if (previous && index && /来源|网页|链接|打开|原文|读|查看|浏览|详情|source|result|link/i.test(text)) {
    const key = index[1] || index[2],
      n = Number(key) || ' 一二三四五六七八九十'.indexOf(key)
    const pages = refsFrom([previous.sources[n - 1]])
    return pages[0]
  }
}
function queryPlan(messages, mode, text) {
  const query = lookup(messages, mode)
  if (query)
    return {
      query,
      read:
        mode === 'web' ||
        /原文|全文|精读|浏览|核查|查证|核实|深入|read the|verify|full text/i.test(text),
    }
}

export function displayCall(call, step, started = false) {
  const type = call.action?.type || call.kind
  const kind =
    type === 'find_in_page'
      ? 'find'
      : ['open_page', 'read_link', 'fetch'].includes(type) ||
          call.type === 'deepseek_read_url' ||
          call.page
        ? 'browse'
        : 'search'
  const refs = refsFrom(kind === 'search' ? call.sources : [call.page || call.action])
  return {
    key: call.id || 'server-' + step + '-' + (call.index ?? 0),
    step,
    kind,
    refs,
    status: started ? 'pending' : call.status === 'failed' || call.error ? 'failed' : 'done',
  }
}

// Keep offsets in the original response, so interleaved and parallel tools
// update in place even when the final chunk repeats the complete call list.
export function recordWeb(m, part) {
  if (part.searchCount) m.searchCount = part.searchCount
  if (part.fetchCount) m.fetchCount = part.fetchCount
  if (part.serverCalls?.length) {
    // Only a signed read_link can restore a previously read page.
    if (part.serverCalls.some((s) => s.calls?.some((call) => call.signature)))
      m.serverCalls = part.serverCalls
    let at = 0
    for (const step of part.serverCalls) {
      at += (step.reasoning_content || '').length
      ;(m.stepOffsets ??= {})[step.index] ??= Math.min(at, m.reason.length)
    }
  }
  if (part.stepDone != null) (m.stepOffsets ??= {})[part.stepDone] = m.reason.length
  for (const event of part.events || []) {
    const events = (m.webEvents ??= [])
    const i = events.findIndex((x) => x.key === event.key)
    const prev = events[i]
    const at = prev?.at ?? m.stepOffsets?.[event.step] ?? m.reason.length
    const refs = event.refs.length ? event.refs : prev?.refs || []
    const next = { ...event, at, refs }
    if (i < 0) events.push(next)
    else events[i] = next
  }
  if (part.sources?.length) {
    // Number parallel results in request order even when the last URL finishes first.
    const calls = m.webEvents || []
    m.sources = refsFrom([
      ...calls.filter((e) => e.status === 'done').flatMap((e) => e.refs),
      ...(m.sources || []),
      ...part.sources,
    ])
  }
}
export function restoreEvents(items, length) {
  if (!Array.isArray(items)) return
  return items.slice(0, 256).flatMap((e, i) => {
    if (!['search', 'browse', 'find'].includes(e?.kind) || !Array.isArray(e.refs)) return []
    return [
      {
        kind: e.kind,
        key: 'saved-' + i,
        step: String(e.step),
        at: Math.max(0, Math.min(length, Number(e.at) || 0)),
        status: e.status === 'done' ? 'done' : 'failed',
        refs: refsFrom(e.refs),
      },
    ]
  })
}
export function timeline(m) {
  const chunks = []
  let offset = 0
  const text = m.reason || ''
  function prose(end) {
    if (end > offset) chunks.push({ kind: 'text', value: text.slice(offset, end), key: 't' + offset })
    offset = Math.max(end, offset)
  }
  const seen = new Set()
  for (const e of m.webEvents || []) {
    prose(e.at)
    const last = chunks.at(-1)
    if (e.status === 'done') e.refs.forEach((x) => seen.add(x.url))
    if (last && last.step === e.step && last.kind === e.kind && last.status === e.status) {
      last.refs = refsFrom([...last.refs, ...e.refs])
    } else chunks.push({ ...e })
  }
  prose(text.length)
  const extra = (m.sources || []).filter((x) => !seen.has(x.url))
  if (extra.length) chunks.push({ kind: 'sources', key: 'extra', status: 'done', refs: extra })
  return chunks
}
