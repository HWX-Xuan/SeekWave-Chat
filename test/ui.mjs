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
page.setDefaultTimeout(3500)
fs.mkdirSync('out', { recursive: true })
const errors = []
page.on('pageerror', (e) => {
  console.log('page error', e.message)
  errors.push(e.message)
})
page.on('console', (msg) => {
  if (msg.type() === 'error') console.log(msg.text().slice(0, 180))
})
const tap = (t) => page.getByText(t, { exact: true }).first().click()
const named = (t) => page.getByRole('button', { name: t, exact: true }).click()
const shot = async (name) => {
  await page.waitForTimeout(450)
  await page.screenshot({ path: 'out/' + name + '.png' })
}
try {
  await page.goto('http://127.0.0.1:' + server.address().port)
  await page.waitForTimeout(700)
  await shot('welcome')
  for (const [i, name] of [
    '函数实验室',
    '随堂小测',
    '数值计算',
    '空间模型',
    '数据与清单',
    '齿轮实验',
    '配对游戏',
    '线性变换',
    '动手选方向',
  ].entries()) {
    await named('更多')
    await tap('互动示例')
    await tap(name)
    await page.waitForTimeout(500)
    const detail = await page.locator('article').innerText()
    console.log(name, detail.slice(0, 175))
    await shot('demo' + i)
    assert.ok(!detail.includes('卡片格式不完整'))
    if (!i) {
      await named('放大图像')
      await tap('↔ X')
      await named('退回')
      await named('收起图像')
    }
    if (i === 2) {
      await page.locator('article input').first().fill('7')
      await page.getByText('28', { exact: true }).waitFor()
    }
    if (i === 5) {
      await named('播放传动')
      await tap('下一步')
      await named('暂停传动')
    }
    if (i === 6) {
      await tap('mist')
      await tap('薄雾')
      await page.waitForTimeout(600)
      assert.equal(await page.locator('.solved').count(), 2)
    }
    if (i === 7) {
      assert.equal(await page.locator('td img').count(), 2)
      const src = await page.locator('.live img').getAttribute('src')
      assert.ok(decodeURIComponent(src).includes("cx='170'"))
    }
    if (i === 8) {
      await tap('三视图')
      await tap('开始学习')
      await page.getByLabel('API Key', { exact: true }).waitFor()
      await named('返回')
    }
    if (i === 1) {
      await page.locator('article button').filter({ hasText: '6' }).first().click()
      await shot('quiz')
      assert.ok((await page.locator('article').innerText()).includes('代入'))
    }
  }
  await named('新对话')
  let posted
  await page.route('https://api.deepseek.com/**', async (route) => {
    posted = route.request().postDataJSON()
    const parts = [
      { reasoning_content: '思考中' },
      { content: '回答 **流式**\n\n' },
      {
        content: '```dsh-ui\n{"items":[{"type":"button","label":"继续问","action":"请继续解释"}]}\n```',
      },
    ]
    await route.fulfill({
      contentType: 'text/event-stream',
      headers: { 'access-control-allow-origin': '*' },
      body:
        parts.map((delta) => 'data: ' + JSON.stringify({ choices: [{ delta }] }) + '\r\n\r\n').join('') +
        'data: [DONE]\r\n\r\n',
    })
  })
  await page.locator('textarea[aria-label="消息"]').fill('你好')
  await named('发送')
  await page.getByLabel('API Key', { exact: true }).fill('sk-local-only-test')
  await tap('保存并发送')
  await page.getByText('继续问', { exact: true }).waitFor()
  assert.equal(posted.model, 'deepseek-flash')
  await tap('继续问')
  await page.waitForTimeout(400)
  assert.equal(posted.messages.at(-1).content, '请继续解释')
  await shot('stream')
  await page.reload()
  await page.getByText('请继续解释', { exact: true }).waitFor()
  await named('更多')
  await page
    .locator('input[type=file]')
    .last()
    .setInputFiles({
      name: 'conversations.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify([{ title: '物理', messages: [{ role: 'user', content: '作用力' }] }]),
      ),
    })
  await tap('确认导入')
  await tap('物理')
  await page.getByText('作用力', { exact: true }).waitFor()
  assert.equal(errors.length, 0)
  await named('历史对话')
  await named('管理对话').catch(() => page.getByLabel('管理对话').first().click())
  await tap('置顶')
  await page.getByText('置顶', { exact: true }).waitFor()
  await page.locator('.shade').click()
  await named('更多')
  await tap('设置')
  await tap('外观')
  await tap('浅色')
  await named('返回')
  await page.getByRole('dialog', { name: '设置' }).waitFor()
  await named('返回')
  await page.locator('.backdrop').waitFor({ state: 'hidden' })
  await named('新对话')
  await shot('light')
  console.log('UI OK')
} finally {
  await shot('last')
  await browser.close()
  server.close()
}
