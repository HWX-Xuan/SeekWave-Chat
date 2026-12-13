import { chromium } from 'playwright-core'
import { server } from '../serve.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge', headless: true })
const page = await browser.newPage({
  viewport: { width: 360, height: 792 },
  isMobile: true,
  hasTouch: true,
})
page.setDefaultTimeout(4200)
const errors = [],
  payloads = []
const named = (t) => page.getByRole('button', { name: t, exact: true }).first().click()
const tap = (t) => page.getByText(t, { exact: true }).first().click()
const wait = (ms) => page.waitForTimeout(ms)
const shot = async (name) => {
  await wait(330)
  await page.screenshot({ path: 'out/' + name + '.png' })
}
const back = async () => {
  await page.evaluate(() => window.goBack())
  await wait(310)
}
const input = page.locator('textarea[aria-label="消息"]')
const box = page.locator('.scroll')
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.log(e.message)
})
const stream = async (route) => {
  const body = route.request().postDataJSON()
  if (route.request().url().includes('/tools/fetch')) {
    assert.equal(body.url, 'https://example.com/ref')
    return route.fulfill({ json: { title: '来源测试', content: '原文测试' } })
  }
  if (route.request().url().includes('/tools/search')) {
    await route.fulfill({
      json: { results: [{ title: '来源测试', url: 'https://example.com/ref', snippet: '来自测试' }] },
    })
    return
  }
  payloads.push(body)
  const parts = [
    { choices: [{ delta: { content: '回答 ' + payloads.length } }] },
    {
      choices: [],
      usage: {
        total_tokens: 60,
        prompt_tokens: 40,
        completion_tokens: 20,
        prompt_cache_hit_tokens: 10,
        prompt_cache_miss_tokens: 30,
      },
    },
  ]
  await route.fulfill({
    contentType: 'text/event-stream',
    headers: { 'access-control-allow-origin': '*' },
    body: parts.map((x) => 'data: ' + JSON.stringify(x) + '\n\n').join('') + 'data: [DONE]\n\n',
  })
}
try {
  await page.addInitScript(() => (window.forceCanvas = true))
  await page.route('https://api.deepseek.com/**', stream)
  await page.goto('http://127.0.0.1:' + server.address().port)
  await input.fill('草稿')
  await named('新对话')
  await page.getByText('已经在新对话中').waitFor()
  assert.equal(await input.inputValue(), '草稿')
  await input.fill('')
  await named('更多')
  await tap('互动示例')
  await tap('空间模型')
  await named('复位')
  await shot('software')
  const colored = await page
    .locator('canvas')
    .first()
    .evaluate((c) =>
      c
        .getContext('2d')
        .getImageData(0, 0, c.width, c.height)
        .data.some((v) => v > 0),
    )
  assert.ok(colored)
  await named('俯视')
  await named('新对话')
  await named('思考强度')
  await tap('Ultra')
  await shot('ultra')
  await page.locator('.customBtn').click()
  await page.getByLabel('effort', { exact: true }).fill('0.62')
  await tap('确定')
  await page.getByRole('button', { name: '搜索关闭' }).click({ delay: 510 })
  const standalone = page.getByRole('switch', { name: '额外调用独立 API' })
  assert.equal(await standalone.getAttribute('aria-checked'), 'false')
  await shot('webMenu')
  await standalone.click()
  assert.equal(await standalone.getAttribute('aria-checked'), 'true')
  await page.locator('.modeOption').last().click()
  await named('更多')
  await tap('交互卡片频率')
  await tap('按需')
  await tap('设置')
  await tap('显示 Token 用量')
  await page.getByText('应用更新', { exact: true }).click()
  assert.equal(
    await page.locator('[aria-label=应用更新] [role=switch]').getAttribute('aria-checked'),
    'false',
  )
  await back()
  await shot('settings')
  await back()
  await input.fill('问题一')
  await named('发送')
  await page.getByLabel('API Key', { exact: true }).fill('sk-only-for-mock')
  await tap('保存并发送')
  await page.locator('.usage').waitFor()
  assert.equal(payloads[0].reasoning_effort, 'medium')
  assert.ok(payloads[0].messages.at(-1).content.includes('来自测试'))
  assert.ok(payloads[0].messages.at(-1).content.includes('原文测试'))
  await named('联网搜索')
  await named('搜索关闭')
  await input.fill('问题二')
  await named('发送')
  await tap('回答 2')
  assert.equal(payloads[1].tools[0].type, 'deepseek_web_search')
  await shot('two')
  await named('分享')
  await tap('全选')
  await tap('生成图片')
  await shot('picture')
  await back()
  await back()
  await named('创建分支')
  await tap('返回原对话')
  await page.locator('.userText').first().click()
  await shot('edit')
  await input.fill('问题一修改')
  await named('发送')
  await tap('回答 3')
  assert.equal(payloads[2].messages.filter((m) => m.role === 'user').length, 1)
  await named('上一版本')
  await tap('回答 2')
  await named('下一版本')
  await tap('回答 3')
  await named('上一版本')
  await named('本轮消耗额度')
  await shot('bill')
  await back()
  await page.locator('.userText').last().click()
  await named('取消修改')
  const gear = {
    items: [
      {
        type: 'card',
        title: '齿轮比计算器',
        items: [
          ...['主动轮齿数', '从动轮齿数', '主动轮转速 (rpm)'].map((label, i) => ({
            type: 'slider',
            id: 'x' + i,
            label,
            value: [49, 60, 120][i],
            min: 1,
            max: 150,
            step: 1,
          })),
          { type: 'stat', label: '减速比', value: '{{i}}' },
          { type: 'stat', label: '从动轮转速', value: '{{speed}}' },
        ],
      },
    ],
    computed: [
      { id: 'i', expr: 'invalid()' },
      { id: 'speed', expr: 'rpm / bad' },
    ],
  }
  await named('更多')
  await page
    .locator('input[type=file]')
    .last()
    .setInputFiles({
      name: 'chat.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify([
          {
            title: '齿轮样例',
            messages: [
              { role: 'user', content: '计算测试' },
              { role: 'assistant', content: '```dsh-ui\n' + JSON.stringify(gear) + '\n```' },
            ],
          },
        ]),
      ),
    })
  await tap('确认导入')
  await tap('齿轮样例')
  await shot('repaired')
  const answer = await page.locator('article').innerText()
  console.log(answer)
  assert.match(answer, /1\.224/)
  assert.match(answer, /98/)
  assert.doesNotMatch(answer, /无效输入/)
  await page.locator('article input[type=range]').first().press('ArrowRight')
  await wait(200)
  assert.match(await page.locator('article').innerText(), /100/)
  // Drive split SSE chunks through the Android bridge without using a real key.
  await page.addInitScript(() => {
    window.Mobile = {
      configured: () => true,
      chat: (id) => {
        window.sendPart = (value) =>
          window.receive(
            id,
            'line',
            'data: ' + JSON.stringify({ choices: [{ delta: { content: value } }] }),
          )
        window.done = () => window.receive(id, 'line', 'data: [DONE]')
      },
      stop: () => {},
      speak: () => {},
    }
  })
  await page.reload()
  await named('新对话')
  await input.fill('长回答测试')
  await named('发送')
  await page.evaluate(() => window.sendPart('开始\n\n' + '内容\n\n'.repeat(45)))
  await wait(300)
  assert.equal(await box.evaluate((el) => el.scrollTop), 0)
  await box.evaluate((el) => (el.scrollTop = 330))
  await wait(110)
  await page.evaluate(() => window.sendPart('更多内容\n\n'.repeat(20)))
  await wait(200)
  await page.evaluate(() => window.done())
  await wait(220)
  assert.equal(await box.evaluate((el) => el.scrollTop), 330)
  assert.deepEqual(errors, [])
  console.log('mobile regression OK')
} finally {
  await shot('regression-last')
  await browser.close()
  server.close()
}
