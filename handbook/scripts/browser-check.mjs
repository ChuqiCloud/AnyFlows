import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_PACKAGE_ROOT] }))
const base = 'http://127.0.0.1:8712' + process.env.DOCS_BASE
const output = 'handbook-preview'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true })
try {
  for (const [name, width, height] of [['desktop', 1440, 980], ['mobile', 390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, locale: 'zh-CN' })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('response', response => {
      if (response.status() >= 400) console.error(response.status(), response.url())
    })
    await page.goto(base)
    await page.getByRole('heading', { name: 'AnyFlows 使用手册' }).waitFor()
    await page.locator('.manual .start').waitFor()
    await page.evaluate(() => document.fonts.ready)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' 首页超出屏幕')
    await page.screenshot({ path: join(output, name + '.png'), fullPage: true })
    await page.locator('.manual .start').click()
    await page.waitForURL(base + 'guide/first-call.html')
    await page.locator('.vp-doc h1').filter({ hasText: '第一次调用模型' }).waitFor()
    await page.getByText('PowerShell', { exact: true }).first().click()
    await page.locator('.vp-code-group div.active').filter({ hasText: 'Read-Host' }).waitFor()
    await page.goto(base + 'install/linux.html')
    await page.locator('.vp-doc h1').filter({ hasText: '在 Linux 服务器上安装' }).waitFor()
    await page.goto(base + 'reference/')
    await page.getByRole('link', { name: '按功能查接口、权限和字段' }).click()
    await page.getByRole('link', { name: '我的钱包', exact: true }).first().click()
    await page.locator('.vp-doc code').filter({ hasText: /^GET \/api\/account\/wallet$/ }).waitFor()
    assert.match(await page.locator('.vp-doc').innerText(), /billing:read/)
    if (name === 'desktop') {
      await page.getByRole('button', { name: '搜索文档' }).click()
      await page.locator('#localsearch-input').fill('钱包')
      await page.locator('.VPLocalSearchBox a.result').filter({ hasText: '钱包' }).first().waitFor()
      const spec = await page.request.get(base + 'openapi.json')
      assert.equal(spec.status(), 200)
      assert.ok((await spec.json()).paths['/api/account/wallet'])
    }
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
}
