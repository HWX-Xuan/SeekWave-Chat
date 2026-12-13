import test from 'node:test'
import assert from 'node:assert/strict'
import { delta, request } from '../src/model.js'
import { timeline, webPlan, recordWeb, restoreEvents } from '../src/web.js'
import { price } from '../src/round.js'
const ask = (content) => ({ role: 'user', content })
const url = 'https://example.com/a_(b)?n=2'
const page = { url, title: '原文' }
const read = {
  id: 'r',
  action: { type: 'read_link', url },
  type: 'deepseek_read_url',
  status: 'completed',
  page,
}
const search = { id: 's', action: { type: 'search' }, status: 'completed', sources: [page] }
function feed(m, choice) {
  const part = delta('data: ' + JSON.stringify({ choices: [choice] }))
  m.reason += part.reason
  recordWeb(m, part)
}
test('URL routing preserves query and balanced punctuation, respects off, deduplicates and bounds fan-out', () => {
  const messages = [ask('精读[这个](' + url + ')，' + url + '#top。')]
  assert.equal(webPlan(messages, 'off'), undefined)
  assert.deepEqual(
    webPlan(messages, 'auto').pages.map((r) => r.url),
    [url],
  )
  assert.equal(
    webPlan([ask('https://a.com https://b.com https://c.com https://d.com')], 'web').pages.length,
    3,
  )
  assert.equal(webPlan([ask('https://a:b@site.test')], 'web'), undefined)
  assert.ok(webPlan([ask('搜索最新论文并读原文')], 'auto').read)
  assert.equal(webPlan([ask('最新论文')], 'auto').read, false)
  assert.equal(webPlan([ask('你好')], 'auto'), undefined)
  assert.deepEqual(
    webPlan(
      [{ role: 'assistant', sources: [{ url: 'https://example.org' }, page] }, ask('打开第2条链接')],
      'auto',
    ).pages,
    [page],
  )
})
test('server tools never add a standalone fee to usage or trigger when search is off', () => {
  const messages = [
    ask('查资料'),
    { role: 'assistant', content: '结果', sources: [page] },
    ask('打开第1条来源'),
  ]
  const enabled = request(messages, 0.25, 'off', 'auto')
  assert.ok(enabled.messages.at(-1).content.includes(url))
  const disabled = request(messages, 0.25, 'off', 'off')
  assert.equal(disabled.messages.at(-1).content, '打开第1条来源')
  assert.equal(disabled.tools, undefined)
  const usage = {
    prompt_tokens: 1000,
    completion_tokens: 250,
    server_tool_use: { tool_search: 4, tool_fetch: 3 },
  }
  const m = { reason: '', usage }
  feed(m, { delta: { server_tool_calls: [{ index: 0, calls: [search, read] }] } })
  assert.equal(price(m).total, 0.002)
  assert.equal(price(m).rows.length, 3)
})
test('concurrent reads retain citation order even when responses arrive backwards', () => {
  const m = { reason: '' }
  const calls = [page, { url: 'https://example.org/', title: '第二页' }].map((ref, i) => ({
    key: 'fetch' + i,
    kind: 'browse',
    step: 'local-fetch',
    status: 'pending',
    refs: [ref],
  }))
  recordWeb(m, { events: calls })
  for (const e of [...calls].reverse())
    recordWeb(m, { events: [{ ...e, status: 'done' }], sources: e.refs })
  assert.equal(m.sources[0].url, url)
  assert.equal(timeline(m)[0].refs[1].title, '第二页')
})
test('server events at reasoning boundaries survive duplicate summaries, restore and follow-up', () => {
  const m = { role: 'assistant', reason: '', content: '回答' }
  const event = (type, call) => feed(m, { server_tool_event: { step: 0, type, call } })
  feed(m, { delta: { reasoning_content: '先查' } })
  event('step_reasoning_done')
  event('call_started', { ...search, sources: [] })
  assert.equal(timeline(m)[1].status, 'pending')
  event('call_completed', search)
  event('call_completed', read)
  feed(m, { delta: { reasoning_content: '后读' } })
  const steps = [
    { index: 0, reasoning_content: '先查', calls: [search, { ...read, signature: 'test' }] },
  ]
  feed(m, { delta: { server_tool_calls: steps, annotations: [{ url_citation: page }] } })
  assert.deepEqual(
    timeline(m).map((x) => x.value || x.kind),
    ['先查', 'search', 'browse', '后读'],
  )
  assert.equal(m.sources.length, 1)
  assert.deepEqual(
    timeline({ ...m, webEvents: restoreEvents(m.webEvents, 4) }).map((x) => x.value || x.kind),
    ['先查', 'search', 'browse', '后读'],
  )
  const prior = [ask('查'), m, ask('继续')]
  const replay = request(prior, 0.75, 'off', 'web').messages.at(-2)
  assert.deepEqual(replay.server_tool_calls, steps)
  assert.equal(replay.reasoning_content, '后读')
  assert.equal(request(prior, 0.75, 'off', 'off').messages.at(-2).server_tool_calls, undefined)
})
test('group only contiguous successful opens, separate find and failures, bill only standalone requests', () => {
  const m = { reason: '甲乙', usage: { prompt_tokens: 0, completion_tokens: 0 } }
  const calls = [
    read,
    { id: 'a', action: { type: 'open_page' }, page: { url: 'https://example.org' } },
    { id: 'b', action: { type: 'find_in_page', url } },
    { id: 'c', action: { type: 'open_page', url }, status: 'failed' },
  ]
  feed(m, { delta: { server_tool_calls: [{ index: 0, reasoning_content: '甲', calls }] } })
  const rows = timeline(m)
  assert.deepEqual(
    rows.map((x) => x.value || x.kind),
    ['甲', 'browse', 'find', 'browse', '乙'],
  )
  assert.equal(rows[1].refs.length, 2)
  assert.equal(rows[3].status, 'failed')
  assert.equal(price(m).total, 0)
  recordWeb(m, { searchCount: 1, fetchCount: 2 })
  assert.equal(price(m).total, 0.015)
})
