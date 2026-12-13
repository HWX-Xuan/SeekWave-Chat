import { chromium } from 'playwright-core'
import { server } from '../serve.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' })
const page = await browser.newPage({
  viewport: { width: 360, height: 792 },
  isMobile: true,
  hasTouch: true,
})
page.setDefaultTimeout(6500)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (msg) => {
  if (msg.type() === 'error') console.log(msg.text().slice(0, 150))
})
const named = (t) => page.getByRole('button', { name: t, exact: true }).first().click()
const example = [
  '### 🔬 如何验证？',
  '先说明**重点**，再对比 $x^2$。',
  '---',
  '> 引用内容',
  '1. **检查数据**\n2. 验证结果',
  '```dsh-ui\n' +
    JSON.stringify({
      items: [
        {
          type: 'timeline',
          items: [
            { time: '2024-10', title: '首次发布', desc: '公开样例', status: 'done' },
            { time: '2026-09', title: '后续评估', desc: '对照多个模型', status: 'pending' },
          ],
        },
      ],
    }) +
    '\n```',
  '```dsh-ui\n{"items":[{"type":"matrix2","values":[2,1,0,2]}]}\n```',
  '```js\nconst x = 2 ** 3\n```',
].join('\n\n')
try {
  await page.addInitScript(() => {
    window.Mobile = {
      configured: () => true,
      copy: (s) => {
        window.copied = s
      },
      chat: (id) => {
        window.reply = (s) => {
          window.receive(
            id,
            'line',
            'data: ' +
              JSON.stringify({
                choices: [{ delta: { content: s, reasoning_content: 'PRIVATE_REASON' } }],
              }),
          )
          window.receive(id, 'line', 'data: [DONE]')
        }
      },
      speak() {},
      stop() {},
    }
  })
  await page.goto('http://127.0.0.1:' + server.address().port)
  await page.locator('textarea[aria-label="消息"]').fill('如何验证模型的回答？')
  await named('发送')
  await page.evaluate((s) => window.reply(s), example)
  await named('复制回答')
  const text = await page.evaluate(() => window.copied)
  console.log(text)
  assert.match(text, /2024-10 · 首次发布 · 公开样例/)
  assert.doesNotMatch(text, /dsh-ui|PRIVATE_REASON|###|---|> 引用|\*\*重点|items|```/)
  assert.match(text, /2 \*\* 3/)
  await named('分享')
  await named('复制文本')
  assert.ok((await page.evaluate(() => window.copied)).includes(text))
  await named('生成图片')
  const poster = page.locator('.shareBody img')
  await poster.waitFor()
  const url = await poster.getAttribute('src')
  fs.writeFileSync('out/shared-card.png', Buffer.from(url.split(',')[1], 'base64'))
  const [green, orange, blue] = await poster.evaluate(async (img) => {
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.naturalWidth
    c.height = img.naturalHeight
    const ctx = c.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const pix = ctx.getImageData(0, 0, c.width, c.height).data
    let counts = [0, 0, 0]
    for (let i = 0; i < pix.length; i += 4) {
      const r = pix[i],
        g = pix[i + 1],
        b = pix[i + 2]
      if (g > r + 90 && g > b + 35) counts[0]++
      if (r > 220 && g < 185 && g > 105 && b < 100) counts[1]++
      if (i > pix.length * 0.5 && b > r + 65 && b > g + 30) counts[2]++
    }
    return counts
  })
  console.log(green, orange, blue)
  assert.ok(green > 20 && orange > 20 && blue > 50)
  assert.deepEqual(errors, [])
  console.log('Clean text and visual timeline, matrix export OK')
} finally {
  await page.screenshot({ path: 'out/share-check.png' })
  await browser.close()
  server.close()
}
