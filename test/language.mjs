import { chromium } from 'playwright-core'
import { server } from '../serve.mjs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' })
const page = await browser.newPage({
  viewport: { width: 360, height: 792 },
  isMobile: true,
  hasTouch: true,
  locale: 'en-US',
})
page.setDefaultTimeout(4200)
const errors = []
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.log(e.message)
})
const named = (t) => page.getByRole('button', { name: t, exact: true }).first().click()
const tap = (t) => page.getByText(t, { exact: true }).first().click()
const back = async () => {
  await page.evaluate(() => window.goBack())
  await page.waitForTimeout(330)
}
const shot = async (name) => {
  await page.waitForTimeout(400)
  await page.screenshot({ path: 'out/' + name + '.png' })
}
const lang = () => page.evaluate(() => document.documentElement.lang)
try {
  await page.goto('http://127.0.0.1:' + server.address().port)
  await named('更多')
  await tap('设置')
  await tap('语言')
  await page.getByRole('dialog', { name: '语言' }).getByText('English', { exact: true }).click()
  await page.getByText('System default', { exact: true }).waitFor()
  assert.equal(await lang(), 'en')
  await back()
  await shot('englishSettings')
  await back()
  await page.reload()
  await shot('englishHome')
  assert.equal(await lang(), 'en')
  assert.ok(
    await page
      .locator('.composer > textarea')
      .evaluate((el) => el.clientWidth >= el.parentElement.clientWidth - 30),
  )
  for (let i = 0; i < 9; i++) {
    await named('More')
    await page.getByRole('dialog', { name: 'More' }).getByText('Try examples').click()
    const examples = page.getByRole('dialog', { name: 'Try examples' }).locator('button.row')
    await examples.nth(i).click()
    await page.getByText('Offline demo', { exact: true }).waitFor()
    await shot(i === 7 ? 'englishDemo' : 'englishDemo' + i)
    assert.doesNotMatch(await page.locator('main').innerText(), /[\u3400-\u9fff]/u)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  await named('More')
  await tap('Settings')
  await tap('Language')
  await tap('System default')
  assert.equal(await lang(), 'en')
  await tap('简体中文')
  await page.getByRole('dialog', { name: '语言' }).getByText('跟随系统', { exact: true }).waitFor()
  assert.equal(await lang(), 'zh-CN')
  await back()
  await back()
  await named('新对话')
  await named('English')
  assert.equal(await lang(), 'en')
  assert.deepEqual(errors, [])
  console.log('English UI, persistence, demo, system language and Chinese OK')
} finally {
  await shot('language-last')
  await browser.close()
  server.close()
}
