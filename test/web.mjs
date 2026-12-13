import { chromium } from 'playwright-core'
import { server } from '../serve.mjs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' })
const page = await browser.newPage({
  viewport: { width: 360, height: 792 },
  isMobile: true,
  hasTouch: true,
})
page.setDefaultTimeout(5000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const named = (name) => page.getByRole('button', { name, exact: true }).first().click()
const send = async (text) => {
  await page.locator('textarea[aria-label="消息"]').fill(text)
  await named('发送')
}
async function part(delta = {}, event) {
  await page.evaluate(([d, e]) => window.chunk({ delta: d, server_tool_event: e }), [delta, event])
  await page.waitForTimeout(110)
}
const shot = (name) => page.screenshot({ path: 'out/' + name + '.png' })
try {
  await page.addInitScript(() => {
    localStorage.searchMode = '"auto"'
    localStorage.effort = '0.75'
    window.calls = []
    window.Mobile = {
      configured: () => true,
      speak() {},
      stop(id) {
        window.stopped = id
      },
      open(url) {
        window.visited = url
      },
      service(id, kind, payload) {
        const data = JSON.parse(payload)
        window.calls.push([kind, data])
        if (data.url?.includes('/wait')) return
        queueMicrotask(() =>
          window.receive(
            id,
            'result',
            JSON.stringify(
              data.url?.includes('/empty') ? {} : { title: '新闻原文', content: '独立接口返回的正文' },
            ),
          ),
        )
      },
      chat(id, json) {
        window.body = JSON.parse(json)
        window.chunk = (c) => window.receive(id, 'line', 'data: ' + JSON.stringify({ choices: [c] }))
        window.done = () => window.receive(id, 'line', 'data: [DONE]')
      },
    }
  })
  await page.goto('http://127.0.0.1:' + server.address().port)
  const head = page.locator('.thoughtHead').first()
  await send('阅读 https://example.org/article?a=1，核对文中说法')
  await page.waitForFunction(() => window.body)
  assert.deepEqual(await page.evaluate(() => window.calls), [
    ['fetch', { url: 'https://example.org/article?a=1' }],
  ])
  assert.match(await page.evaluate(() => window.body.messages.at(-1).content), /独立接口返回的正文/)
  const trace = page.locator('.traceProse').first()
  await part({ reasoning_content: '先**看原' })
  await trace.locator('strong').waitFor()
  assert.equal(await trace.innerText(), '先看原')
  await part({ reasoning_content: '文**，再查找其他公开来源。' })
  assert.equal(await trace.locator('strong').innerText(), '看原文')

  await page.waitForTimeout(350)
  assert.equal(await page.locator('.peek.clipped').count(), 0)
  await shot('web-first')
  const sources = [
    { url: 'https://news.example.com/post', title: '公开报道' },
    { url: 'https://example.net/', title: '公告' },
  ]
  const search = { id: 'a', action: { type: 'search' }, status: 'completed', sources }
  const browse = {
    id: 'b',
    action: { type: 'open_page', url: sources[0].url },
    status: 'completed',
    page: sources[0],
  }
  await part({}, { type: 'step_reasoning_done', step: 0 })
  await part({}, { type: 'call_started', step: 0, call: { id: 'a', action: search.action } })
  await page.getByText('正在联网检索…').waitFor()
  for (const call of [search, browse]) await part({}, { type: 'call_completed', step: 0, call })
  const rich =
    '### 核对**“原文”**信息\n\n- **日期**与 *出处*\n- 数学公式 \\(x^2\\) 与代码 `a ** 2`\n\n> 保留引用\n\n```js\nconst x = 2 ** 3\n```\n\n'
  await part({ reasoning_content: rich + '两份材料的发布时间不同，需要核对。'.repeat(40) })
  await page.locator('.peek.clipped').waitFor()
  await head.click()
  await page.waitForTimeout(300)
  async function formatted() {
    const step = page.locator('.traceProse').nth(1)
    assert.equal(await step.locator('h3 strong').innerText(), '“原文”')
    assert.equal(await step.locator('li strong').innerText(), '日期')
    assert.equal(await step.locator('li em').innerText(), '出处')
    assert.equal(await step.locator('.katex').count(), 1)
    assert.equal(await step.locator('li code').innerText(), 'a ** 2')
    assert.equal(await step.locator('blockquote').innerText(), '保留引用')
    assert.equal(await step.locator('pre').innerText(), 'const x = 2 ** 3')
  }
  await formatted()
  await shot('web-open')
  const actions = page.locator('.toolStep')
  assert.equal(await actions.count(), 3)
  await actions.nth(1).click()
  await page.locator('details[open] .traceLink').first().click()
  assert.equal(await page.evaluate(() => window.visited), sources[0].url)
  await page.locator('.scroll').evaluate((x) => (x.scrollTop = 520))
  await part({ reasoning_content: '核对日期。' })
  async function pinned() {
    const [top, scroll] = await page.evaluate(() => [
      document.querySelector('.thoughtHead').getBoundingClientRect().top,
      document.querySelector('.scroll').getBoundingClientRect().top,
    ])
    assert.ok(Math.abs(top - scroll) < 2, [top, scroll].join('/'))
  }
  await pinned()
  await shot('web-sticky')
  await part({ content: '已经核对原文。'.repeat(160) })
  await part({
    server_tool_calls: [
      { index: 0, calls: [search, browse], reasoning_content: '先看原文，再查找其他公开来源。' },
    ],
  })
  await page.evaluate(() => window.done())
  assert.equal(await actions.count(), 3)
  await pinned()
  await head.click()
  await page.waitForTimeout(250)
  assert.equal(await actions.count(), 0)
  await pinned()
  await page.reload()
  await head.click()
  await formatted()
  assert.equal(await actions.count(), 3)
  await head.click()
  await send('看 https://example.org/empty')
  await page.waitForFunction(() => window.body?.messages.at(-1).content.includes('fetchFailed'))
  await page.getByText('浏览失败').waitFor()
  await part({ reasoning_content: '可以再试\\*\\*其他来源\\*\\*。' })
  await page.locator('.peek strong').waitFor()
  assert.equal(await page.locator('.peek strong').innerText(), '其他来源')
  await part({ content: '该页面暂时无法打开。' })
  await page.evaluate(() => window.done())
  assert.equal(await page.locator('.traceBody').count(), 0)
  await send('查看 https://example.org/wait')
  await page.getByText('正在浏览…').waitFor()
  await named('停止生成')
  assert.ok(await page.evaluate(() => !!window.stopped))
  assert.deepEqual(errors, [])
  console.log(
    'Fetch request, interleaved events, preview, sticky fold, restore, failure and cancellation OK',
  )
} finally {
  await browser.close()
  server.close()
}
