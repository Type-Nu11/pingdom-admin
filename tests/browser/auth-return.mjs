import assert from 'node:assert/strict'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'vite'
import { chromium } from 'playwright'

const output = await mkdtemp(join(tmpdir(), 'pingdom-241-'))
const server = await createServer({ cacheDir: join(output, 'cache'), server: { host: '127.0.0.1', port: 0, open: false }, plugins: [{
  name: 'auth-return-fixture', configureServer(vite) { vite.middlewares.use(async (req, res, next) => {
    if (!['/login', '/places', '/dashboard', '/merchant', '/merchant/menus'].includes(req.url.split('?')[0])) return next()
    res.setHeader('Content-Type', 'text/html')
    res.end(await vite.transformIndexHtml(req.url, (await readFile('index.html', 'utf8')).replace('/src/main.tsx', '/tests/browser/auth-return-fixture.jsx')))
  }) },
}] })
let browser, page
const login = async (username = 'synthetic') => {
  await page.getByLabel('관리자 아이디').fill(username)
  await page.getByLabel('비밀번호', { exact: true }).fill('synthetic-password')
  await page.getByLabel('비밀번호', { exact: true }).press('Enter')
}
const query = async mode => {
  await page.evaluate(mode => { window.qaMode = mode }, mode)
  await page.getByRole('button', { name: '조회 검증' }).click()
}
try {
  await server.listen(); browser = await chromium.launch()
  const base = `http://127.0.0.1:${server.httpServer.address().port}`
  console.log(`Screenshots: ${output}`)
  for (const [width, height] of [[1920, 1080], [1280, 715], [390, 660], [320, 600]]) {
    const context = await browser.newContext({ viewport: { width, height } })
    page = await context.newPage(); page.setDefaultTimeout(10000)
    const errors = []; page.on('pageerror', error => errors.push(error.message))
    await page.route('**/*', route => { const url = new URL(route.request().url()); return (url.hostname === '127.0.0.1' && !url.pathname.startsWith('/api')) || ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net'].includes(url.hostname) ? route.continue() : route.abort() })
    await page.goto(`${base}/places?placeId=8&keyword=private-search`)
    await page.getByLabel('미저장 입력').fill('private-unsaved')
    await query('refresh-success')
    await page.getByTestId('result').filter({ hasText: 'success' }).waitFor()
    assert.equal(await page.getByLabel('미저장 입력').inputValue(), 'private-unsaved')
    for (const [mode, result] of [['resource403', 'forbidden'], ['refresh503', 'server'], ['timeout', 'timeout']]) {
      await query(mode)
      await page.getByTestId('result').filter({ hasText: result }).waitFor()
      assert.equal(new URL(page.url()).pathname, '/places')
    }
    await query('expired')
    await page.getByRole('status').filter({ hasText: '로그인 인증' }).waitFor()
    assert.equal(new URL(page.url()).pathname, '/login')
    assert.doesNotMatch(await page.evaluate(() => sessionStorage.getItem('pingdom-login-return')), /private/)
    await login('wrong')
    await page.getByRole('alert').filter({ hasText: '아이디 또는 비밀번호' }).waitFor()
    assert.match(await page.getByRole('status').textContent(), /로그인 인증/)
    await page.screenshot({ path: join(output, `login-error-${width}.png`) })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
    await page.reload()
    const notice = page.getByRole('status').filter({ hasText: '로그인 인증' })
    await notice.waitFor()
    const username = page.getByLabel('관리자 아이디')
    const loginButton = page.getByRole('button', { name: '로그인', exact: true })
    const logo = page.getByRole('img', { name: 'PingDom', exact: true })
    await logo.evaluate(image => image.decode())
    await page.evaluate(() => window.scrollTo(0, 0))
    const fieldsBefore = await Promise.all([username.boundingBox(), loginButton.boundingBox(), logo.boundingBox()])
    assert.equal(fieldsBefore[0].height, 52)
    assert.equal(fieldsBefore[1].height, 52)
    assert.ok(Math.abs(fieldsBefore[2].width - Math.min(320, width * 0.82)) < 1)
    if (width >= 390) {
      assert.equal(await page.evaluate(() => document.scrollingElement.scrollHeight), height,
        `${width}×${height}: the full login page fits without vertical scroll`)
    }
    const noticeBox = await notice.boundingBox()
    assert.equal(await notice.evaluate(element => getComputedStyle(element).position), 'fixed')
    assert.ok(noticeBox && noticeBox.y >= 0 && noticeBox.y <= 24 && noticeBox.x >= 0 && noticeBox.x + noticeBox.width <= width)
    assert.ok(noticeBox.width <= Math.min(600, width - 24))
    const spacing = await notice.evaluate(element => {
      const [icon, content, close] = [...element.children].map(child => child.getBoundingClientRect())
      const frame = element.getBoundingClientRect()
      return { left: icon.left - frame.left, right: frame.right - close.right, gaps: [content.left - icon.right, close.left - content.right],
        closeWidth: close.width, closeHeight: close.height }
    })
    assert.deepEqual(spacing, { left: 15, right: 15, gaps: [4, 4], closeWidth: 36, closeHeight: 36 })
    const { lineCount, centered, extraSpace } = await notice.locator(':scope > span:not([aria-hidden])').evaluate(element => {
      const range = document.createRange()
      range.selectNodeContents(element)
      const lines = [...range.getClientRects()]
      const { left, width } = element.parentElement.getBoundingClientRect()
      return {
        lineCount: new Set(lines.map(rect => rect.top)).size,
        centered: lines.every(rect => Math.abs(rect.left + rect.width / 2 - (left + width / 2)) < 1),
        extraSpace: element.getBoundingClientRect().width - Math.max(...lines.map(rect => rect.width)),
      }
    })
    assert.ok(centered, 'each text line is centered relative to the notice')
    assert.ok(width > 640 ? lineCount === 1 : lineCount > 1, `${width}px: unexpected notice line count ${lineCount}`)
    if (width > 640) assert.ok(extraSpace < 1, 'the single-line message does not leave extra room beside the text')
    assert.ok(noticeBox.y + noticeBox.height < fieldsBefore[2].y, `${width}px: the notice does not cover the logo`)
    const align = await notice.evaluate(element => [...element.children].map(child => {
      const box = child.getBoundingClientRect()
      return box.y + box.height / 2
    }))
    assert.ok(Math.max(...align) - Math.min(...align) < 1, 'icon, copy, and close button are vertically centered')
    await notice.getByRole('button', { name: '안내 닫기' }).click()
    await notice.waitFor({ state: 'hidden' })
    assert.deepEqual(await Promise.all([username.boundingBox(), loginButton.boundingBox(), logo.boundingBox()]), fieldsBefore)
    assert.equal(await username.evaluate(element => document.activeElement === element), true)
    await login()
    await page.getByTestId('route').filter({ hasText: '/places?placeId=8' }).waitFor()
    assert.equal(new URL(page.url()).search, '?placeId=8')
    assert.equal(await page.getByLabel('미저장 입력').inputValue(), '')
    assert.equal(await page.evaluate(() => sessionStorage.getItem('pingdom-login-return')), null)
    await query('mismatch')
    await page.getByRole('status').filter({ hasText: '계정 정보' }).waitFor()
    await page.evaluate(() => { window.qaLogin = { id: 2, role: 'ADMIN' } })
    await login()
    await page.getByTestId('route').filter({ hasText: '/dashboard' }).waitFor()
    await page.getByRole('button', { name: '로그아웃 검증' }).click()
    await page.getByRole('heading', { name: '관리자 로그인' }).waitFor()
    assert.equal(await page.getByRole('status').count(), 0)
    await login()
    await page.getByTestId('route').filter({ hasText: '/dashboard' }).waitFor()
    await query('refresh403')
    await page.getByRole('status').filter({ hasText: '로그인 인증' }).waitFor()
    await page.getByRole('button', { name: '상점주', exact: true }).click()
    assert.equal(await page.getByRole('status').count(), 0)
    await page.reload()
    await page.getByRole('heading', { name: '관리자 로그인' }).waitFor()
    assert.equal(await page.getByRole('status').count(), 0)
    assert.deepEqual(errors, [])
    await context.close()
  }
  const recovery = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  page = await recovery.newPage()
  page.setDefaultTimeout(10000)
  await page.goto(`${base}/login?qaRecovery=1`)
  const fallback = page.getByRole('alert').filter({ hasText: '로그인 상태를 확인하지 못했습니다.' })
  await fallback.waitFor()
  for (const label of ['다시 확인', '직접 로그인']) {
    const button = fallback.getByRole('button', { name: label, exact: true })
    await page.mouse.move(1, 1)
    const before = await button.evaluate(element => getComputedStyle(element).backgroundColor)
    await button.hover()
    assert.notEqual(await button.evaluate(element => getComputedStyle(element).backgroundColor), before)
  }
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  const signIn = fallback.getByRole('button', { name: '직접 로그인' })
  assert.equal(await signIn.evaluate(element => element.matches(':focus-visible') && getComputedStyle(element).outlineStyle === 'solid'), true)
  await page.keyboard.press('Enter')
  await page.getByRole('heading', { name: '관리자 로그인' }).waitFor()
  await recovery.close()
} catch (error) {
  if (page && !page.isClosed()) await page.screenshot({ path: join(output, 'failure.png') })
  throw error
} finally { await browser?.close(); await server.close() }
