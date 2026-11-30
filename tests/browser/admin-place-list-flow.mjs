import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { createServer } from '../helpers/isolated-vite.mjs'
import { installNaverSdk } from '../helpers/naver-sdk.mjs'

const server = await createServer({
  server: { host: '127.0.0.1', port: 0, open: false },
  define: { 'import.meta.env.VITE_NAVER_MAP_CLIENT_ID': JSON.stringify('synthetic-public-id') },
  plugins: [{ name: 'admin-place-list-flow', configureServer(vite) {
    vite.middlewares.use(async (req, res, next) => {
      if (!req.url?.startsWith('/place-list-flow?')) return next()
      res.setHeader('Content-Type', 'text/html')
      const html = (await readFile('index.html', 'utf8')).replace('/src/main.tsx', '/tests/browser/place-inspector-fixture.jsx')
      res.end(await vite.transformIndexHtml(req.url, html))
    })
  } }],
})

let browser
try {
  await server.listen()
  browser = await chromium.launch()
  const url = `http://127.0.0.1:${server.httpServer.address().port}/place-list-flow?list-flow`
  for (const width of [1280, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 840 }, reducedMotion: 'reduce' })
    page.setDefaultTimeout(8000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.route('**/*', route => {
      const url = new URL(route.request().url())
      if (url.hostname === 'oapi.map.naver.com') return route.fulfill({
        contentType: 'application/javascript',
        body: `(${installNaverSdk.toString()})();window[${JSON.stringify(url.searchParams.get('callback'))}]();`,
      })
      if (url.pathname === '/missing-qa-image.png') return route.fulfill({ status: 404, body: '' })
      return url.hostname === '127.0.0.1' && !url.pathname.startsWith('/api/') ? route.continue() : route.abort()
    })
    const list = page.getByLabel('장소 목록', { exact: true })
    const search = page.getByRole('searchbox', { name: '장소명, 등록자 ID, 주소 검색' })
    const next = page.getByRole('button', { name: '다음 페이지로 이동' })
    const previous = page.getByRole('button', { name: '이전 페이지로 이동' })
    const refresh = page.getByRole('button', { name: '장소 목록 새로고침' })
    const close = page.getByRole('button', { name: '장소 상세 닫기' })
    const inspector = page.locator('aside').filter({ has: close })
    const heading = id => inspector.getByRole('heading', { name: `합성 장소 ${id}`, exact: true })
    const markers = page.locator('.pingdom-map-marker')
    const marker = id => page.getByRole('button', { name: `합성 장소 ${id} · 음식점 위치 선택`, exact: true })
    const item = id => list.getByTitle(`합성 장소 ${id}`, { exact: true })
    const ready = () => page.waitForFunction(() => document.querySelector('[aria-label="장소 목록"]')?.getAttribute('aria-busy') === 'false')
    const hold = key => page.evaluate(key => { window.qaHold = key }, key)
    const pending = key => page.waitForFunction(key => Boolean(window.qaPending[key]), key)
    const release = (key, fail = false) => page.evaluate(([key, fail]) => window.qaPending[key](fail), [key, fail])
    const fitCount = () => page.evaluate(() => window.naverTest.stats.fits.length)
    const expectFit = ids => page.waitForFunction(expected => {
      const fit = window.naverTest?.stats.fits.at(-1)?.map(point => Math.round((point.lat() - 37) * 1000))
      return JSON.stringify(fit) === JSON.stringify(expected)
    }, ids)
    const assertRequest = async (expected, pick = -1) => {
      const calls = await page.evaluate(() => window.qaRequests.filter(item => item.url === '/admin/places').map(item => item.params))
      assert.equal(calls.at(pick).limit, 10)
      for (const [key, value] of Object.entries(expected)) assert.equal(calls.at(pick)[key], value)
    }
    const expectAborted = location => page.waitForFunction(location => window.qaRequests.some(req => req.aborted &&
      (location.startsWith('/') ? req.url === location : req.params?.keyword === location)), location)

    // Keep both requests under test control and observe the UI between cancellation and dispatch.
    await page.addInitScript(() => {
      if (new URLSearchParams(location.search).has('initial-search')) window.qaHold = 'list::1'
    })
    await page.goto(url + '&initial-search')
    await pending('list::1')
    await hold('list:합성 장소 2:1')
    await list.evaluate(element => {
      const states = []
      const observer = new MutationObserver(() => states.push({
        busy: element.getAttribute('aria-busy'),
        empty: element.textContent.includes('선택한 조건에 맞는 장소가 없습니다.'),
      }))
      observer.observe(element, { attributes: true, attributeFilter: ['aria-busy'], childList: true, subtree: true })
      window.qaStopListObserver = () => { observer.disconnect(); return states }
    })
    await search.fill('합성 장소 2')
    await expectAborted('')
    await pending('list:합성 장소 2:1')
    const waitingStates = await page.evaluate(() => window.qaStopListObserver())
    assert.ok(waitingStates.every(state => state.busy === 'true' && !state.empty),
      'the first search does not show an empty list while waiting to dispatch')
    assert.equal(await list.getAttribute('aria-busy'), 'true')
    await release('list:합성 장소 2:1')
    await item(2).waitFor()
    await ready()
    await release('list::1')

    await page.goto(url)
    await expectFit([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    assert.equal(await markers.count(), 10)
    await assertRequest({ page: 1, keyword: '', sortParam: 'LATEST' })
    await next.click()
    await expectFit([11, 12])
    await ready()
    assert.equal(await markers.count(), 2, 'invalid coordinates stay in the list, not on the map')
    await item(13).waitFor()
    const fits = await fitCount()
    await refresh.click()
    await page.waitForFunction(last => window.naverTest.stats.fits.length > last, fits)
    await ready()
    await assertRequest({ page: 2 })
    await previous.click()
    await expectFit([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    await ready()

    await hold('list::2')
    await next.click()
    await pending('list::2')
    await item(1).click()
    await heading(1).waitFor()
    await release('list::2')
    await item(11).waitFor()
    await heading(1).waitFor()
    assert.equal(await page.evaluate(() => window.qaPath), '/places?fixture=1&placeId=1')
    await close.click()
    await expectFit([11, 12])
    assert.equal(await page.evaluate(() => window.qaPath), '/places?fixture=1')
    await marker(11).click()
    await heading(11).waitFor()
    await close.click()

    await previous.click()
    await item(2).waitFor()
    await hold('/admin/places/1')
    await item(1).click()
    await pending('/admin/places/1')
    await item(2).click()
    await heading(2).waitFor()
    await expectAborted('/admin/places/1')
    await release('/admin/places/1', true)
    assert.equal(await inspector.getByRole('alert').count(), 0)
    await heading(2).waitFor()
    await page.evaluate(() => window.qaNavigate(-1))
    await heading(1).waitFor()
    await close.click()

    await hold('list:합성 장소 1:1')
    await search.fill('합성 장소 1')
    await pending('list:합성 장소 1:1')
    await search.fill('합성 장소 2')
    await expectAborted('합성 장소 1')
    await item(1).waitFor({ state: 'detached' })
    await ready()
    await release('list:합성 장소 1:1')
    assert.equal(await item(1).count(), 0)
    await assertRequest({ page: 1, keyword: '합성 장소 2' })
    await page.getByRole('button', { name: '검색어 지우기' }).click()
    await item(10).waitFor()
    await ready()
    await page.getByRole('combobox', { name: '장소 목록 정렬' }).click()
    await page.getByRole('option', { name: '오래된순' }).click()
    await item(13).waitFor()
    await ready()
    await page.getByRole('combobox', { name: '장소 카테고리 필터' }).click()
    await page.getByRole('option', { name: '음식점', exact: true }).click()
    await expectFit([12, 11])
    await ready()
    await assertRequest({ sortParam: 'OLDEST', category: '음식점', page: 1 })

    await search.fill('없는 장소')
    await list.getByText('선택한 조건에 맞는 장소가 없습니다.').waitFor()
    await page.getByText('0개 장소 표시', { exact: true }).waitFor()
    await page.getByRole('button', { name: '검색어 지우기' }).click()
    await expectFit([12, 11])
    await ready()
    const listRequestCount = await page.evaluate(() => window.qaRequests.length)
    const mapOps = await page.evaluate(() => {
      const { stats } = window.naverTest
      stats.maps[0].setCenter(new window.naver.maps.LatLng(36, 128))
      return { centers: stats.centers.length, zoom: stats.maps[0].getZoom() }
    })
    await page.getByRole('button', { name: '지도 확대' }).click()
    await page.waitForFunction(zoom => window.naverTest.stats.maps[0].getZoom() > zoom, mapOps.zoom)
    assert.equal(await page.evaluate(() => window.naverTest.stats.centers.length), mapOps.centers)
    assert.equal(await page.evaluate(() => window.qaRequests.length), listRequestCount)
    await item(11).click()
    await heading(11).waitFor()
    await page.getByRole('button', { name: '장소 목록 접기' }).click()
    await page.setViewportSize({ width, height: 760 })
    await heading(11).waitFor()
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
    await close.click()
    await page.getByRole('button', { name: '장소 목록 열기' }).click()

    await page.getByRole('button', { name: '필터 초기화', exact: true }).click()
    await item(13).waitFor()
    await ready()
    await hold('list::2')
    await next.click()
    await pending('list::2')
    await release('list::2', true)
    await page.getByRole('alert').getByText(/기존 결과/).waitFor()
    await page.getByRole('button', { name: '다시 시도' }).click()
    await item(1).waitFor()
    await ready()
    await assertRequest({ page: 2, sortParam: 'OLDEST' })

    await hold('/admin/places/1')
    await item(1).click()
    await pending('/admin/places/1')
    await release('/admin/places/1', true)
    await inspector.getByRole('alert').waitFor()
    await inspector.getByRole('button', { name: '다시 시도' }).click()
    await heading(1).waitFor()
    await close.click()

    await hold('list::2')
    await refresh.click()
    await pending('list::2')
    await page.evaluate(() => window.qaNavigate('/away'))
    await page.getByText('장소 화면에서 나왔어요.').waitFor()
    await page.waitForFunction(() => {
      const { stats } = window.naverTest
      return window.qaRequests.at(-1).aborted && stats.destroyed === 1 && stats.listeners.size === 0 &&
        stats.overlays.every(overlay => !overlay.map)
    })
    await release('list::2')
    assert.ok(await page.evaluate(() => window.qaRequests.every(request => request.method === 'get')))
    assert.deepEqual(errors, [])
    await page.goto(url + '&opened=11')
    await heading(11).waitFor()
    assert.equal(await page.evaluate(() => window.qaPath), '/places?fixture=1&placeId=11')
    console.log(`PASS admin place list, selection and viewport (${width}px, synthetic API/SDK)`)
    await page.close()
  }
} finally {
  await browser?.close()
  await server.close()
}
