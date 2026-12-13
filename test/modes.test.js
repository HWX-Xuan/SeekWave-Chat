import { plainReply } from '../src/plain.js'
test('copy retains code, numbered steps and timeline but omits markup and machine data', () => {
  const ui =
    '```dsh-ui\n{"items":[{"type":"timeline","items":[{"time":"2024-10","title":"首次发布","desc":"开放测试","status":"done"}]}]}\n```'
  const raw = ['### 标题', '**结论**', '---', '> 文字', '1. 第一步\n2. 第二步', ui].join('\n\n')
  const clean = '标题\n\n结论\n\n文字\n\n1. 第一步\n2. 第二步\n\n2024-10 · 首次发布 · 开放测试'
  assert.equal(plainReply(raw), clean)
  assert.equal(plainReply(raw.replace(/[*#`>\-\n]/g, (s) => '\\' + s)), clean)
  assert.equal(plainReply('```py\nx = 2 ** 3 # a\n```'), 'x = 2 ** 3 # a')
  assert.equal(plainReply('```dsh-ui\n{"items":[{"type":'), '交互卡片')
})
import { replaceTurn, switchTurn, price, lookup } from '../src/round.js'
import { previewJSON } from '../src/progressive.js'
import test from 'node:test'
test('context search and pricing', () => {
  const turns = ['北京今天天气', '？你不能智能搜索吗'].map((content) => ({ role: 'user', content }))
  assert.match(lookup(turns, 'web'), /北京/)
  assert.match(lookup(turns, 'auto'), /天气/)
  assert.equal(lookup(turns, 'off'), '')
  assert.equal(lookup([{ role: 'user', content: '我给你开了，搜索天气' }], 'auto'), '')
  assert.equal(
    price({
      sentAt: Date.parse('2026-12-12T07:00Z'),
      usage: { prompt_tokens: 60, completion_tokens: 142 },
    }).total.toFixed(6),
    '0.000628',
  )
  assert.match(instruction('复习线性代数', 'natural'), /学习任务/)
})
test('versions restore complete independent paths', () => {
  const m = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }]
  const a = replaceTurn(m, 2, { id: 5 })
  const b = replaceTurn(a, 0, { id: 6 })
  const c = switchTurn(b, 0, 0)
  assert.deepEqual(
    switchTurn(c, 2, 0).map((t) => t.id),
    [1, 2, 3, 4],
  )
  assert.equal(switchTurn(c, 0, 1)[0].id, 6)
})
test('partial nested component and multiple images', () => {
  assert.equal(
    JSON.parse(previewJSON('{"items":[{"type":"card","items":[{"type":"text","content":"[]}"},{"ty'))
      .items[0].items.length,
    1,
  )
  assert.equal(
    request([{ role: 'user', images: ['a', 'b'], content: '' }], 0, false).messages[0].content.length,
    3,
  )
})
test('natural cards consider intent, avoid repeated interruptions and respect opt-outs', () => {
  const study = [{ role: 'user', content: '复习线性代数' }]
  assert.equal(request(study, 0, 'natural', 'auto').tools, undefined)
  assert.match(instruction('复习线性代数', 'natural'), /matrix2/)
  assert.ok(request([{ role: 'user', content: '搜索线性代数资料' }], 0, 'natural', 'auto').tools)
  const last = [{ role: 'assistant', content: '```dsh-ui\n{"items":[]}\n```' }]
  for (const t of ['复习线性代数', '教我怎么用矩阵', '帮我练习导数'])
    assert.match(instruction(t, 'natural'), /学习任务/)
  for (const t of [
    '一句话解释线性代数',
    '不要用卡片，复习矩阵',
    '你好',
    '翻译这篇几何论文',
    '今天的天气',
    '只要答案',
  ])
    assert.doesNotMatch(instruction(t, 'natural'), /```/)
  assert.match(instruction('每月预算如何分配', 'natural'), /试算/)
  assert.match(instruction('系数翻倍会如何影响函数', 'natural'), /调参/)
  assert.doesNotMatch(instruction('为什么这里是负数', 'natural', last), /```/)
  assert.doesNotMatch(
    instruction('这个例子还能再讲讲吗', 'natural', [...last, { role: 'assistant', content: '解释' }]),
    /```/,
  )
  assert.match(instruction('再来一道', 'natural', last), /quiz/)
  assert.match(instruction('给我画个图', 'natural', last), /plot/)
  assert.doesNotMatch(
    request([...last, { role: 'user', content: '接着说' }], 0, 'natural').messages[0].content,
    /```/,
  )
})
import assert from 'node:assert/strict'
import { request, instruction, effortFor, delta } from '../src/model.js'
import { repair } from '../src/repair.js'
test('effort and search switches map to documented API modes', () => {
  assert.deepEqual([0, 0.25, 0.5, 0.75, 1].map(effortFor), ['none', 'low', 'medium', 'high', 'max'])
  assert.equal(effortFor(0.62), 'medium')
  const text = [{ role: 'user', content: 'hi' }]
  assert.equal(request(text, 0, 'natural', 'off').thinking.type, 'disabled')
  assert.equal(request(text, 0, 'natural', 'off').tools, undefined)
  assert.equal(request(text, 0.75, 'natural', 'auto').tools[0].type, 'deepseek_web_search')
  assert.equal(request(text, 1, 'natural', 'web').reasoning_effort, 'max')
})
test('English learning requests use local interaction and preserve the language of the question', () => {
  const text = [{ role: 'user', content: 'Help me review linear algebra' }]
  const reply = request(text, 0, 'natural', 'auto', 'en')
  assert.equal(reply.tools, undefined)
  assert.equal(reply.messages.at(-1).content, text[0].content)
  assert.match(reply.messages[0].content, /matrix2/)
  assert.match(reply.messages[0].content, /Use English when ambiguous/)
  assert.doesNotMatch(instruction('Review linear algebra, text only', 'natural'), /matrix2/)
})
test('ordinary queries avoid the interactive catalog', () => {
  assert.ok(instruction('你好', 'natural').length < 120)
  assert.ok(instruction('帮我讲讲汽车原理', 'natural').length < 120)
  assert.ok(instruction('三视图交互演示', 'natural').includes('scene3d'))
  assert.ok(instruction('你好', 'high').includes('scene3d'))
  assert.ok(!instruction('三视图', 'off').includes('scene3d'))
})
test('usage-only chunks and search annotations', () => {
  const d = delta('data: ' + JSON.stringify({ choices: [], usage: { total_tokens: 61 } }))
  assert.equal(d.usage.total_tokens, 61)
  const c = delta(
    'data: ' +
      JSON.stringify({
        choices: [
          { delta: { annotations: [{ url_citation: { title: 'one', url: 'https://example.org' } }] } },
        ],
      }),
  )
  assert.equal(c.sources[0].title, 'one')
})
test('recover broken gear calculator field references without changing inputs', () => {
  const inputs = ['主动轮齿数', '从动轮齿数', '主动轮转速 (rpm)'].map((label, i) => ({
    type: 'slider',
    id: 'n' + i,
    label,
    value: [49, 60, 120][i],
  }))
  const stats = ['减速比', '从动轮转速'].map((label) => ({ type: 'stat', label, value: '无效输入' }))
  const result = repair({ items: [{ type: 'card', items: [...inputs, ...stats] }] })
  assert.deepEqual(
    result.computed.map((c) => c.expr),
    ['n1/n0', 'n2*n0/n1'],
  )
  assert.deepEqual(
    inputs.map((i) => i.value),
    [49, 60, 120],
  )
})
