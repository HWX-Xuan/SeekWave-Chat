import { chromium } from 'playwright-core'
import { server } from '../serve.mjs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' })
const page = await browser.newPage({
  viewport: { width: 360, height: 792 },
  isMobile: true,
  hasTouch: true,
})
page.setDefaultTimeout(4500)
const errors = []
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.log(e.message)
})
const named = (t) => page.getByRole('button', { name: t, exact: true }).first().click()
const input = page.locator('textarea[aria-label="消息"]')
const shot = async (name) => {
  await page.waitForTimeout(350)
  await page.screenshot({ path: 'out/' + name + '.png' })
}
const part = async (delta) => {
  await page.evaluate((x) => window.part(x), delta)
  await page.waitForTimeout(200)
}
try {
  await page.addInitScript(() => {
    window.Mobile = {
      configured: () => true,
      speak() {},
      stop() {},
      chat(id, json) {
        window.body = JSON.parse(json)
        window.part = (delta) =>
          window.receive(id, 'line', 'data: ' + JSON.stringify({ choices: [{ delta }] }))
        window.done = () => window.receive(id, 'line', 'data: [DONE]')
      },
    }
  })
  await page.goto('http://127.0.0.1:' + server.address().port)
  await page.locator('input[accept="image/*"]').setInputFiles(['out/software.png', 'out/repaired.png'])
  const thumb = page.locator('.pending img')
  await thumb.first().click()
  await named('裁剪')
  await shot('crop')
  await named('完成裁剪')
  assert.equal(await thumb.count(), 2)
  await input.fill('复习线性代数')
  await named('发送')
  assert.equal(await page.evaluate(() => window.body.messages.at(-1).content.length), 3)
  await part({ reasoning_content: '这是思考预览。'.repeat(20) })
  await page.locator('.peek').waitFor()
  await shot('thought')
  await part({
    content:
      '用矩阵表示线性变换。\\(A^2\\)\n\n\\[\\sum_{i=1}^n a_i + ' +
      'x+'.repeat(40) +
      'y\\]\n\n```dsh-ui\n{"items":[{"type":"text","content":"第一部分"},',
  })
  await page.getByText('第一部分').waitFor()
  assert.equal(await page.locator('.prose .katex').count(), 2)
  assert.ok(await page.locator('.katex-display').evaluate((x) => x.scrollWidth > x.clientWidth))
  await shot('stream-part')
  const svg = "<svg viewBox='0 0 100 72'><circle cx='42' cy='35' r='26' fill='#679aff'/></svg>"
  const more = [
    { type: 'no-such-type' },
    { type: 'table', columns: ['示意图', '公式'], rows: [[{ type: 'svg', code: svg }, '$r^2$']] },
    {
      type: 'grid',
      columns: 2,
      items: [
        { type: 'svg', code: svg },
        { type: 'svg', code: svg },
      ],
    },
    { type: 'liveSvg', label: '移动', code: svg.replace('42', '{{value}}'), value: 30 },
    {
      type: 'quiz',
      question: '选择图形',
      options: ['A', 'B', 'C'].map((label, i) => ({ label, correct: i === 1, svg })),
    },
    {
      type: 'timeline',
      items: [
        { title: '完成', status: 'done' },
        { title: '进行中', status: 'pending' },
      ],
    },
    { type: 'progress', label: '进度', value: 75, color: '#ffaa11' },
  ]
  await part({ content: JSON.stringify(more).slice(1) + '}\n```' })
  await page.evaluate(() => window.done())
  await page.getByText('已移除 1 个组件').waitFor()
  await page.locator('td img').first().scrollIntoViewIfNeeded()
  await shot('grid')
  assert.ok(
    await page
      .locator('td img')
      .first()
      .evaluate((x) => x.naturalWidth > 0),
  )
  const img = page.locator('.live img')
  const url = await img.getAttribute('src')
  await page.locator('.live input').press('ArrowRight')
  assert.notEqual(await img.getAttribute('src'), url)
  await page.locator('.answers button').nth(1).click()
  await page.getByText('回答正确', { exact: false }).waitFor()
  await page.locator('.discard').scrollIntoViewIfNeeded()
  await shot('live')
  assert.equal(await page.locator('.viewer').count(), 0)
  await named('新对话')
  await input.fill('复习线性代数')
  await named('发送')
  await part({
    content:
      '先试一试面积变化。\n\n```dsh-ui\n{"items":[{"type":"matrix2","values":[2,1,0,2]}]}\n```\n\n```dsh-ui\n{"items":[{"type":"text","content":"其他内容"}]}\n```',
  })
  await page.evaluate(() => window.done())
  await page.getByText('det A = 4').waitFor()
  await page.locator('.matrixLab input').first().press('ArrowLeft')
  await page.getByText('det A = 3.8').waitFor()
  await shot('matrix')
  assert.equal(await page.getByText('其他内容').isVisible(), false)
  await page.getByText('展开补充交互').click()
  await page.getByText('其他内容').waitFor()
  // Target the reply, independent of scrolling when the second card opened.
  // A swipe over the matrix should move the vectors instead.
  const paragraph = page.getByText('先试一试面积变化。', { exact: true })
  await paragraph.scrollIntoViewIfNeeded()
  const rect = await paragraph.boundingBox()
  const y = rect.y + rect.height / 2
  const session = await page.context().newCDPSession(page)
  for (const [type, x] of [
    ['touchStart', 120],
    ['touchMove', 210],
    ['touchMove', 265],
    ['touchEnd', 0],
  ])
    await session.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y }] : [] })
  await page.locator('.shell.open').waitFor()
  assert.deepEqual(errors, [])
  console.log('multi image, crop, partial cards, math, mixed layout, gesture OK')
} finally {
  await shot('next-last')
  await browser.close()
  server.close()
}
