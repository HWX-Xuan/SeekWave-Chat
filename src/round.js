export const pics = (m) => (m.images?.length ? m.images : m.image ? [m.image] : [])
export function replaceTurn(messages, i, next) {
  const { versions, ...old } = messages[i]
  const paths = versions ? [...versions.paths] : []
  paths[versions?.index ?? 0] = [old, ...messages.slice(i + 1)]
  return [
    ...messages.slice(0, i),
    { ...next, versions: { index: paths.length, paths: [...paths, null] } },
  ]
}
export function switchTurn(messages, i, index) {
  const { versions, ...old } = messages[i]
  if (!versions?.paths[index]) return messages
  const paths = [...versions.paths]
  const [target, ...tail] = paths[index]
  paths[versions.index] = [old, ...messages.slice(i + 1)]
  paths[index] = null
  return [...messages.slice(0, i), { ...target, versions: { index, paths } }, ...tail]
}
export function lookup(messages, mode, now = new Date()) {
  if (mode === 'off') return ''
  const history = messages
    .filter((m) => m.role === 'user' && m.content?.trim())
    .map((m) => m.content.trim())
  let q = history.pop() || ''
  const retry =
    /^(?:[？！?！\s]*)(?:你|怎么|请|不能|能不能|再|重新|我给你开了|帮我|不是|可以|到底|已经|用|开启|了|一下|试试|智能|搜索|搜|联网|检索|查|吗|啊|吧|呢|呀|[？?！!，,。\s])+$/i
  if (retry.test(q)) q = history.filter((s) => !retry.test(s)).at(-1) || ''
  if (!q) return ''
  const weather = /天气|气温|降雨|下雨|weather|forecast/i
  const prior = history.filter((s) => !retry.test(s)).at(-1) || ''
  const follow = /^(那|那么|还有|这|它|他|她|明天|后天|今天呢|再查|what about)|呢[?？]?$/i.test(q)
  if ((follow || (weather.test(prior) && q.length <= 8 && !weather.test(q))) && prior && prior !== q)
    q = prior.slice(-65) + ' ' + q
  if (
    mode !== 'web' &&
    !weather.test(q) &&
    !/(联网|搜索|查一下|搜一下|帮我查|最新|实时|新闻|今日|今天|现在的|股价|汇率|search|latest|current|today)/i.test(
      q,
    )
  )
    return ''
  q = q
    .replace(/^(?:我给你开了[，, ]*|请|帮我|再|联网|智能搜索|搜索|查一下|搜一下|查询|看看)+/, '')
    .trim()
  if (weather.test(q)) {
    if (
      !q.replace(
        /今天|明天|后天|的|天气|预报|气温|怎么样|如何|现在|当地|这里|今天呢|[?？。！\s]|weather|today|forecast/gi,
        '',
      )
    ) {
      const place = history.findLast(
        (s) =>
          weather.test(s) &&
          s !== q &&
          s.length < 70 &&
          !s.includes('我给你开了') &&
          s.replace(/天气|今天|搜索|查询|[?？]/g, '').length >= 2,
      )
      if (!place) return ''
      q = place + ' ' + q
    }
    if (!/\d{4}[-年]/.test(q)) {
      const date = new Date(
        now.getTime() + (/后天/.test(q) ? 2 : /明天|tomorrow/i.test(q) ? 1 : 0) * 86400000,
      )
      q = date.toLocaleDateString('sv-SE') + ' ' + q
    }
  }
  return Array.from(q).slice(0, 128).join('')
}
export function price(m) {
  const u = m.usage
  if (!u || !Number.isFinite(u.prompt_tokens) || !Number.isFinite(u.completion_tokens)) return
  const d = new Date((m.sentAt || 0) + 8 * 3600000)
  const h = d.getUTCHours(),
    day = d.getUTCDay()
  const peak = day >= 1 && day <= 5 && ((h >= 9 && h < 12) || (h >= 14 && h < 18))
  const factor = peak ? 2 : 1
  const hit =
    u.prompt_cache_hit_tokens ??
    u.prompt_tokens_details?.cached_tokens ??
    Math.max(0, u.prompt_tokens - (u.prompt_cache_miss_tokens ?? u.prompt_tokens))
  const rows = [
    ['输入 · 未命中', u.prompt_tokens - hit, factor],
    ['输入 · 已命中', hit, 0.02 * factor],
    ['输出', u.completion_tokens, 4 * factor],
  ]
  if (m.searchCount) rows.push(['独立搜索', m.searchCount, 0.005, true])
  if (m.fetchCount) rows.push(['独立抓取', m.fetchCount, 0.005, true])
  return {
    rows,
    peak,
    total: rows.reduce((sum, [, n, p, call]) => sum + (n * p) / (call ? 1 : 1e6), 0),
    percent: ((u.total_tokens ?? u.prompt_tokens + u.completion_tokens) / 10000).toFixed(2),
  }
}
