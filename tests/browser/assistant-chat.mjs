import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { createServer } from '../helpers/isolated-vite.mjs'
import { installNaverSdk } from '../helpers/naver-sdk.mjs'

process.env.VITE_ENABLE_PINGDOM_AI = 'true'
const server = await createServer({
  server: { host: '127.0.0.1', port: 0, open: false },
  define: { 'import.meta.env.VITE_NAVER_MAP_CLIENT_ID': JSON.stringify('synthetic-public-id') },
  plugins: [{
    name: 'assistant-fixture',
    configureServer(vite) {
      vite.middlewares.use(async (req, res, next) => {
        const path = req.url?.split('?')[0]
        if (path !== '/assistant-fixture' && path !== '/assistant-map') return next()
        const fixture = path === '/assistant-map' ? 'place-inspector-fixture' : 'assistant-chat-fixture'
        res.setHeader('Content-Type', 'text/html')
        res.end(await vite.transformIndexHtml(req.url, (await readFile('index.html', 'utf8'))
          .replace('/src/main.tsx', `/tests/browser/${fixture}.jsx`)))
      })
    },
  }],
})
let browser
try {
  await server.listen()
  browser = await chromium.launch()
  const url = 'http://127.0.0.1:' + server.httpServer.address().port + '/assistant-fixture'
  for (const role of ['admin', 'merchant']) {
    const page = await browser.newPage({ viewport: role === 'admin' ? { width: 1440, height: 900 } : { width: 390, height: 844 },
      reducedMotion: 'reduce', hasTouch: role === 'merchant' })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const networkApiPaths = []
    await page.route(path => path.pathname.startsWith('/api/'), route => {
      networkApiPaths.push(new URL(route.request().url()).pathname)
      return route.abort()
    })
    await page.goto(url + '?role=' + role)
    const launcher = page.getByRole('button', { name: '핑덤 AI', exact: true })
    const dialog = page.getByRole('dialog', { name: 'Pingdom AI', exact: true })
    const hint = launcher.locator('..').locator(':scope > span').getByText('핑덤 AI', { exact: true })
    const question = dialog.getByRole('textbox', { name: '질문' })
    const send = async value => { await question.fill(value); await dialog.getByRole('button', { name: '보내기' }).click() }
    await launcher.waitFor()
    assert.equal(await launcher.innerText(), '')
    await hint.waitFor({ state: 'hidden' })
    if (role === 'admin') {
      const beforeHover = await launcher.evaluate(element => {
        const style = getComputedStyle(element)
        return [style.borderColor, style.backgroundColor]
      })
      await launcher.hover()
      await hint.waitFor()
      const onHover = await launcher.evaluate(element => {
        const style = getComputedStyle(element)
        return [style.borderColor, style.backgroundColor]
      })
      assert.equal(onHover[0], beforeHover[0], 'the hover keeps the launcher border unchanged')
      assert.notEqual(onHover[1], beforeHover[1])
      const [buttonBounds, hintBounds] = await Promise.all([launcher.boundingBox(), hint.boundingBox()])
      assert.ok(hintBounds.y + hintBounds.height < buttonBounds.y, 'hint appears above the button')
      assert.equal(await dialog.isVisible(), false, 'hover does not open the chat panel')
      await page.mouse.move(5, 5)
      await hint.waitFor({ state: 'hidden' })
      await page.keyboard.press('Tab')
      assert.equal(await launcher.evaluate(element => document.activeElement === element), true)
      await hint.waitFor()
      await page.keyboard.press('Enter')
    } else await launcher.tap()
    await dialog.waitFor()
    const close = page.getByRole('button', { name: '핑덤 AI 닫기', exact: true })
    assert.equal(await close.getAttribute('aria-expanded'), 'true')
    const logo = dialog.locator('header img')
    await logo.evaluate(image => image.decode())
    assert.deepEqual(await logo.evaluate(image => [image.naturalWidth, image.naturalHeight, image.width, image.height]), [24, 24, 24, 24])
    assert.equal(await dialog.locator('img').count(), 1)
    assert.equal(await dialog.locator('header').innerText(), 'Pingdom AI')
    assert.equal(await dialog.locator('header').evaluate(element => getComputedStyle(element).backgroundImage), 'none')
    assert.equal(await dialog.evaluate(element => element.matches(':modal')), false)
    assert.equal(await dialog.evaluate(element => getComputedStyle(element).transitionDuration), '0s')
    assert.equal(await question.evaluate(element => document.activeElement === element), true)
    const bounds = await dialog.boundingBox()
    const closeBounds = await close.boundingBox()
    assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= page.viewportSize().width)
    assert.ok(closeBounds && bounds.y >= 0 && closeBounds.y - (bounds.y + bounds.height) >= 8, 'panel opens above the toggle')
    assert.equal(bounds.x + bounds.width, closeBounds.x + closeBounds.width)
    assert.equal(bounds.height, 640, 'the full-height chat opens before the first message')
    assert.equal(bounds.width, role === 'admin' ? 460 : 354)
    const { focused, idle } = await question.evaluate(element => {
      function readStyles() {
        const style = getComputedStyle(element.parentElement)
        return { border: style.borderColor, background: style.backgroundColor }
      }
      const focused = readStyles()
      element.blur()
      const idle = readStyles()
      element.focus()
      return { focused, idle }
    })
    assert.equal(focused.border, idle.border, 'typing never adds a colored border')
    assert.notEqual(focused.background, idle.background)
    const composerAlignment = await question.evaluate(element => {
      const composer = element.parentElement
      const send = composer.querySelector('button')
      const hint = document.getElementById(element.getAttribute('aria-describedby'))
      const inputBox = element.getBoundingClientRect()
      const sendBox = send.getBoundingClientRect()
      const hintBox = hint.getBoundingClientRect()
      const inputStyle = getComputedStyle(element)
      const text = document.createRange()
      text.selectNodeContents(hint)
      const firstLine = text.getClientRects()[0]
      const textBox = text.getBoundingClientRect()
      const middle = box => box.top + box.height / 2
      return {
        inputToSend: Math.abs(middle(inputBox) - middle(sendBox)),
        inputTextToSend: Math.abs(inputBox.top + parseFloat(inputStyle.paddingTop) + parseFloat(inputStyle.lineHeight) / 2 - middle(sendBox)),
        hintVertical: Math.abs(middle(textBox) - middle(hintBox)),
        hintHorizontal: Math.abs(firstLine.left + firstLine.width / 2 - (hintBox.left + hintBox.width / 2)),
      }
    })
    for (const [part, difference] of Object.entries(composerAlignment)) {
      assert.ok(difference <= 2, `${part} is centered: ${difference}px`)
    }
    const options = dialog.getByRole('button', { name: '채팅 옵션' })
    const newChat = dialog.locator('header').getByRole('button', { name: '새 채팅' })
    assert.equal(await options.getAttribute('aria-expanded'), 'false')
    assert.equal(await newChat.isVisible(), false)
    const examples = dialog.getByRole('group', { name: '추천 질문' }).getByRole('button')
    const prompts = role === 'admin'
      ? ['상점주 장소 신청 심사 대기 몇 건이야?', '장소 정보 신고 대기 몇 건이야?', '장소 관리 열어줘']
      : ['승인 대기 예약 몇 건이야?', '노출 중인 운영 공지 몇 건이야?', '혜택·쿠폰 화면 열어줘']
    assert.deepEqual(await examples.allTextContents(), prompts)
    const [firstExample, secondExample] = await Promise.all([examples.nth(0).boundingBox(), examples.nth(1).boundingBox()])
    assert.ok(firstExample && secondExample && firstExample.x === secondExample.x && firstExample.y < secondExample.y)
    if (role === 'admin') {
      await options.focus()
      await page.keyboard.press('Enter')
      await newChat.waitFor()
      assert.equal(await newChat.evaluate(element => document.activeElement === element), true)
      await page.keyboard.press('Escape')
      await newChat.waitFor({ state: 'hidden' })
      assert.equal(await options.evaluate(element => document.activeElement === element), true)
      assert.equal(await dialog.isVisible(), true)
    }
    await options.click()
    await newChat.waitFor()
    await question.click()
    assert.equal(await options.getAttribute('aria-expanded'), 'false')
    assert.equal(await newChat.isVisible(), false)
    await send('문의 010-1234-5678')
    await dialog.getByText('연락처, 이메일, 인증 정보는 빼고 다시 보내주세요.').waitFor()
    assert.equal(await page.evaluate(() => window.chatRequests.length), 0)
    await question.fill('대기')
    await question.press('Shift+Enter')
    assert.equal(await question.inputValue(), '대기\n')
    await question.dispatchEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true })
    assert.equal(await page.evaluate(() => window.chatRequests.length), 0)
    await question.fill('대기 건수 알려줘')
    await question.press('Enter')
    await dialog.getByText('조회 결과를 확인했어요.').waitFor()
    const [userBubble, aiBubble] = await Promise.all([
      dialog.getByText('대기 건수 알려줘', { exact: true }).evaluate(el => {
        const css = getComputedStyle(el)
        return ['fontSize', 'fontWeight', 'lineHeight', 'padding', 'borderRadius', 'backgroundColor'].map(key => css[key])
      }),
      dialog.getByText('조회 결과를 확인했어요.', { exact: true }).evaluate(el => {
        const css = getComputedStyle(el.closest('[data-assistant-reply]').parentElement)
        return ['fontSize', 'fontWeight', 'lineHeight', 'padding', 'borderRadius', 'backgroundColor'].map(key => css[key])
      }),
    ])
    assert.deepEqual(userBubble.slice(0, -1), aiBubble.slice(0, -1), 'message typography and bubble shape match')
    assert.equal(userBubble.at(-1), 'rgba(255, 25, 86, 0.06)', 'user messages use the category badge pink tint')
    assert.notEqual(userBubble.at(-1), aiBubble.at(-1), 'user messages have a distinct background')
    assert.deepEqual(await dialog.boundingBox(), bounds, 'messages do not resize the panel')
    assert.equal(await page.evaluate(() => window.chatRequests.length), 2)
    const currentPath = page.getByLabel('검증 경로')
    assert.equal(await currentPath.textContent(), '/initial', 'a lookup does not navigate')
    if (role === 'admin') {
      await dialog.getByText('6건', { exact: true }).waitFor()
      await dialog.getByText('0건', { exact: true }).waitFor()
      await dialog.getByText('조회하지 못함').waitFor()
      await page.evaluate(() => window.switchAccount())
      await dialog.waitFor({ state: 'hidden' })
      await launcher.click()
      assert.equal(await dialog.getByText('6건', { exact: true }).count(), 0)
      await page.evaluate(() => window.setDirty(true))
      await send('커뮤니티 신고 화면 열어줘')
      const guard = page.getByRole('dialog', { name: '저장하지 않은 변경 사항이 있습니다' })
      await guard.waitFor()
      assert.equal(await currentPath.textContent(), '/initial')
      await guard.getByRole('button', { name: '계속 작성' }).click()
      await guard.waitFor({ state: 'hidden' })
      assert.equal(await currentPath.textContent(), '/initial')
      if (await launcher.isVisible()) await launcher.click()
      await dialog.getByText('화면 이동을 취소했어요.', { exact: true }).waitFor()
      assert.equal(await dialog.getByText('커뮤니티 신고 심사 화면으로 이동했어요.', { exact: true }).count(), 0)
      await send('커뮤니티 신고 화면 열어줘')
      await guard.getByRole('button', { name: '변경 버리고 이동' }).click()
      await currentPath.filter({ hasText: /^\/community-reports$/ }).waitFor()
      await page.evaluate(() => window.setDirty(false))
      if (await launcher.isVisible()) await launcher.click()
      await dialog.getByText('커뮤니티 신고 심사 화면으로 이동했어요.', { exact: true }).waitFor()
      assert.equal(await dialog.getByRole('link').count(), 0)
    } else {
      await dialog.getByText('4건', { exact: true }).waitFor()
      const reads = await page.evaluate(() => window.chatReads)
      assert.deepEqual(reads, [{ url: '/merchant-owner/reservations', params: { placeId: 7, status: 'PENDING', page: 1, limit: 1 } }])
      const payload = await page.evaluate(() => JSON.stringify(window.chatRequests))
      assert.doesNotMatch(payload, /NOT_FOR_AI|010-1234-5678|DO_NOT_SHARE|placeId/)
      await send('이 예약 요약해줘')
      await dialog.getByText('확정', { exact: true }).waitFor()
      await send('잘못된 도구')
      await dialog.getByRole('alert').waitFor()
      assert.equal(await question.inputValue(), '잘못된 도구', 'a failed request restores the submitted draft')
      assert.equal(await page.evaluate(() => window.chatReads.length), 1)
      await send('두 화면으로 이동해줘')
      await dialog.getByText('어느 화면으로 이동할까요? 한 곳만 골라주세요.').waitFor()
      assert.equal(await currentPath.textContent(), '/initial')
      await page.evaluate(() => { window.holdNavigationTo = '/merchant/offers' })
      await send('쿠폰 어디야?')
      await page.waitForFunction(() => typeof window.releaseNavigation === 'function')
      const moving = dialog.getByRole('status').filter({ hasText: '이동 중' })
      const arrived = dialog.getByText(/혜택\s*·\s*쿠폰 화면으로 이동했어요\./)
      await moving.waitFor()
      assert.equal(await question.inputValue(), '', 'the composer is empty while navigation is pending')
      assert.equal(await currentPath.textContent(), '/initial')
      assert.equal(await arrived.count(), 0)
      assert.equal(await dialog.getByText('요청한 화면으로 이동할게요.').count(), 0)
      await page.evaluate(() => window.releaseNavigation())
      await currentPath.filter({ hasText: /^\/merchant\/offers$/ }).waitFor()
      await arrived.waitFor()
      await moving.waitFor({ state: 'hidden' })
      assert.equal(await dialog.getByRole('link').count(), 0)
      await send('쿠폰 화면 다시 열어줘')
      await dialog.getByText(/이미 혜택\s*·\s*쿠폰 화면에 있어요\./).waitFor()
      for (const [prompt, label, value] of [
        ['리뷰 몇 건이야?', '선택 매장 리뷰 수', '9건'],
        ['이벤트 몇 건이야?', '선택 매장 등록한 이벤트 수', '2건'],
        ['혜택 몇 건이야?', '선택 매장 등록한 혜택·쿠폰 수', '8건'],
        ['운영 상태 알려줘', '선택 매장 운영 상태', '운영 중'],
      ]) {
        await send(prompt)
        await dialog.locator('dl > div').filter({ has: page.getByText(label, { exact: true }) }).getByText(value, { exact: true }).waitFor()
        assert.equal(await currentPath.textContent(), '/merchant/offers')
      }
      await send('기다려')
      await page.waitForFunction(() => typeof window.chatRelease === 'function')
      const loading = dialog.getByRole('status').filter({ hasText: '답변을 준비하고 있어요.' })
      assert.ok(await loading.locator('span > span').evaluateAll(dots => dots.length === 3 && dots.every(dot => getComputedStyle(dot).animationName === 'none')))
      await page.evaluate(() => { window.switchStore(); window.chatRelease() })
      await dialog.waitFor({ state: 'hidden' })
      await launcher.click()
      assert.equal(await dialog.getByText('이전 매장 답변').count(), 0)
      assert.equal(await dialog.getByText('4건', { exact: true }).count(), 0)
    }
    const expectedPath = role === 'admin' ? '/community-reports' : '/merchant/offers'
    await send('다른 역할 메뉴 열어줘')
    await dialog.getByRole('alert').waitFor()
    assert.equal(await currentPath.textContent(), expectedPath)
    await send('다시 조회')
    await dialog.getByText('조회 결과를 확인했어요.').waitFor()
    await close.click()
    await dialog.waitFor({ state: 'hidden' })
    assert.equal(await launcher.getAttribute('aria-expanded'), 'false')
    assert.deepEqual(await launcher.boundingBox(), closeBounds, 'opening and closing does not move the launcher')
    await launcher.click()
    await dialog.getByText('조회 결과를 확인했어요.').waitFor()
    await question.fill('지울 초안')
    if (role === 'admin') await page.mouse.click(5, 5)
    else await page.touchscreen.tap(5, 5)
    await dialog.waitFor({ state: 'hidden' })
    await launcher.click()
    await dialog.getByText('조회 결과를 확인했어요.').waitFor()
    assert.equal(await question.inputValue(), '지울 초안', 'an outside click preserves the draft and history')
    await options.click()
    await newChat.click()
    assert.equal(await options.getAttribute('aria-expanded'), 'false')
    assert.equal(await question.inputValue(), '')
    assert.equal(await dialog.getByText('조회 결과를 확인했어요.').count(), 0)
    assert.equal(await question.evaluate(element => document.activeElement === element), true)
    await question.fill('작성 중인 질문')
    const beforeSuggestion = await page.evaluate(() => {
      window.holdNextChat = true
      return window.chatRequests.length
    })
    const suggestion = examples.nth(0)
    const suggestionText = await suggestion.innerText()
    if (role === 'admin') assert.equal(suggestionText, '상점주 장소 신청 심사 대기 몇 건이야?')
    if (role === 'admin') await suggestion.dblclick()
    else await suggestion.tap()
    await page.waitForFunction(() => typeof window.releaseHeldChat === 'function')
    assert.equal(await question.inputValue(), '작성 중인 질문')
    await question.fill('다음 질문 미리 작성')
    await question.press('Enter')
    const sentBubble = dialog.locator('[role="log"] > div').and(dialog.getByText(suggestionText, { exact: true }))
    await sentBubble.evaluate(element => { window.pendingBubbleNode = element })
    assert.deepEqual(await examples.evaluateAll(buttons => buttons.map(button => button.disabled)), [true, true, true])
    await examples.evaluateAll(buttons => buttons.forEach(button => button.click()))
    assert.deepEqual(await page.evaluate(start =>
      window.chatRequests.slice(start).map(request => request.messages.at(-1).content), beforeSuggestion), [suggestionText])
    await page.evaluate(() => window.releaseHeldChat())
    await dialog.getByText('추천 질문을 받았어요.').waitFor()
    assert.equal(await sentBubble.evaluate(element => element === window.pendingBubbleNode),
      true, 'the outgoing bubble stays mounted when the answer arrives')
    assert.equal(await question.inputValue(), '다음 질문 미리 작성')
    assert.equal(await page.evaluate(() => window.chatRequests.length), beforeSuggestion + 1)
    if (role === 'admin') {
      const beforeApplicationCount = await page.evaluate(() => window.chatReads.length)
      const beforeApplicationPath = await currentPath.textContent()
      await send(suggestionText)
      await dialog.locator('dl').last().getByText('상점주 장소 신청 심사', { exact: true }).waitFor()
      await dialog.locator('dl').last().getByText('6건', { exact: true }).waitFor()
      assert.equal(await currentPath.textContent(), beforeApplicationPath)
      assert.deepEqual(await page.evaluate(start => window.chatReads.slice(start), beforeApplicationCount),
        [{ url: '/admin/merchant-place-applications', params: { status: 'PENDING', page: 1, limit: 1 } }])
      async function expectPath(path) {
        await currentPath.filter({ hasText: path }).waitFor()
        assert.equal(await currentPath.textContent(), path)
      }
      await send('방문자 제보 정정 심사 열어줘')
      await expectPath('/visitor-verifications')
      await send('방문자 정정 요청 열어줘')
      await expectPath('/visitor-verifications?tab=corrections')
      await send('제보 탭 열어줘')
      await expectPath('/visitor-verifications?tab=reports')
      await send('방문자 제보 정정 대기 몇 건이야?')
      const results = dialog.locator('dl').last()
      await results.getByText('5건', { exact: true }).waitFor()
      await results.getByText('조회하지 못함', { exact: true }).waitFor()
      assert.equal(await currentPath.textContent(), '/visitor-verifications?tab=reports')
      const before = await page.evaluate(() => window.chatReads.length)
      await send('방문자 제보만 몇 건이야?')
      await page.waitForFunction(() => document.querySelectorAll('dl').length === 3)
      assert.deepEqual(await page.evaluate(start => window.chatReads.slice(start), before),
        [{ url: '/admin/visitor-verification-reports', params: { status: 'SUBMITTED', page: 1, limit: 1 } }])
      await send('정보 검증 몇 건이야?')
      await dialog.getByText('3건', { exact: true }).waitFor()
      await send('중복 후보 몇 건이야?')
      await dialog.getByText('2건', { exact: true }).waitFor()
      await send('장소 상세 조용한 카페')
      await expectPath('/places?placeId=23')
      await send('장소 상세 #24')
      await expectPath('/places?placeId=24')
      await send('장소 상세 없는 곳')
      await dialog.getByText('장소를 찾지 못했어요.').waitFor()
      assert.equal(await currentPath.textContent(), '/places?placeId=24')
      await send('장소 상세 넓은 검색')
      await dialog.getByText('다른 후보도 있어요.', { exact: false }).waitFor()
      assert.equal(await currentPath.textContent(), '/places?placeId=24')
      await send('장소 상세 핑덤 카페')
      const candidates = dialog.getByRole('group', { name: '장소 후보' }).last()
      await candidates.getByRole('button', { name: /북구 2번길/ }).waitFor()
      assert.equal(await candidates.getByRole('button').count(), 2)
      assert.equal(await currentPath.textContent(), '/places?placeId=24')
      const candidate = candidates.getByRole('button', { name: /북구 2번길/ })
      const background = button => button.evaluate(element => getComputedStyle(element).backgroundColor)
      const rest = await background(candidate)
      await candidate.hover()
      assert.equal(await background(candidate), userBubble.at(-1), 'the hovered candidate uses the same pink as user messages')
      assert.equal(await candidate.locator('small').evaluate(el => getComputedStyle(el).color), 'rgb(0, 0, 0)')
      assert.equal(await background(candidates.getByRole('button', { name: /동구|중구/ })), rest)
      await candidate.click()
      await expectPath('/places?placeId=62')
      await dialog.getByText('핑덤 카페 상세 화면으로 이동했어요.', { exact: true }).waitFor()
    }
    assert.doesNotMatch(await page.evaluate(() => JSON.stringify(window.chatRequests)), /NOT_FOR_AI|DO_NOT_SHARE|북구 2번길/)
    await question.focus()
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
    assert.equal(await launcher.evaluate(element => document.activeElement === element), true)
    assert.deepEqual(errors, [])
    assert.deepEqual(networkApiPaths, [])
    await page.reload()
    await launcher.click()
    await examples.nth(1).click()
    if (role === 'admin') await dialog.locator('dl').getByText('3건', { exact: true }).waitFor()
    else {
      await dialog.getByText('현재 선택한 매장의 노출 중인 운영 공지는 2건이에요.', { exact: true }).waitFor()
      await send('운영 공지 뭐하는 페이지야?')
      await dialog.getByText(/임시 휴업.*영업시간 변경/).waitFor()
      await send('전체 운영 공지 몇 건이야?')
      await dialog.getByText('현재 선택한 매장의 전체 운영 공지는 5건이에요.', { exact: true }).waitFor()
      for (const [index, question] of ['취소된 운영 공지 총 몇 건이야?', '지금 노출되지 않는 운영 공지는 몇 건이야?'].entries()) {
        await send(question)
        await dialog.getByText(/다른 상태의 공지는 운영 공지 화면에서 확인해주세요/).nth(index).waitFor()
      }
      await send('어제 운영 공지 몇 건이야?')
      await dialog.getByText(/기간을 지정한 건수는 아직/).waitFor()
      assert.equal(await page.evaluate(() => window.chatRequests.length), 0)
      assert.deepEqual(await page.evaluate(() => window.chatReads.map(read => read.url)), Array(2).fill('/merchant-owner/places/7/operating-notices'))
      assert.equal(await currentPath.textContent(), '/initial')
      await send('운영 공지 화면 열어줘')
      await dialog.getByText('운영 공지 화면으로 이동했어요.', { exact: true }).waitFor()
      assert.equal(await currentPath.textContent(), '/merchant/operating-notices')
      const before = await page.evaluate(() => window.chatRequests.length)
      await send('이 화면은 뭐야?')
      await dialog.getByText(/임시 휴업.*영업시간 변경/).last().waitFor()
      await page.evaluate(() => { window.emptyNotices = true })
      await send('지금 운영 공지 몇 건이야?')
      await dialog.getByText('현재 선택한 매장의 노출 중인 운영 공지는 0건이에요.', { exact: true }).waitFor()
      await page.evaluate(() => { window.failNoticeRead = true })
      await send('지금 운영 공지 몇 건이야?')
      await dialog.getByText(/노출 중인 운영 공지 건수를 확인하지 못했어요/).waitFor()
      assert.equal(await page.evaluate(() => window.chatRequests.length), before)
      assert.doesNotMatch(await page.evaluate(() => JSON.stringify(window.chatRequests)), /NOT_FOR_AI/)
      await page.evaluate(() => window.switchStore(null))
      await dialog.waitFor({ state: 'hidden' })
      await launcher.click()
      await send('지금 운영 공지 몇 건이야?')
      await dialog.getByText('먼저 운영 공지를 확인할 매장을 선택해주세요.', { exact: true }).waitFor()
      assert.equal(await page.evaluate(() => window.chatReads.length), 4)
    }
    assert.equal(await currentPath.textContent(), role === 'admin' ? '/initial' : '/merchant/operating-notices')
    await options.click()
    await newChat.click()
    await examples.nth(2).click()
    await currentPath.filter({ hasText: role === 'admin' ? /^\/places$/ : /^\/merchant\/offers$/ }).waitFor()
    if (role === 'merchant') {
      await page.reload()
      await launcher.click()
      const loaded = page.getByLabel('화면이 불러온 매장')
      const readsBefore = await page.evaluate(() => window.chatReads.length)
      await send('예약 상태를 승인 대기로 바꿔줘')
      await dialog.getByText('채팅에서는 예약 상태를 변경할 수 없어요.', { exact: true }).waitFor()
      assert.equal(await page.evaluate(() => window.chatReads.length), readsBefore, 'a reservation edit request does not search owned stores')
      assert.equal(await dialog.getByRole('group', { name: '전환할 매장' }).count(), 0)
      assert.equal(await loaded.textContent(), '7')
      await send('승인 대기 예약 몇 건이야?')
      await dialog.getByText('4건', { exact: true }).waitFor()
      await send('마크다운 응답 확인')
      const markdown = dialog.locator('[data-assistant-reply]').last()
      await markdown.getByRole('heading', { name: '매장 안내' }).waitFor()
      assert.equal(await markdown.locator('li').count(), 2)
      assert.equal(await markdown.locator('strong').textContent(), '전환할 매장')
      assert.match(await markdown.textContent(), /장소 #123/)
      assert.equal(await markdown.locator('img').count(), 0)
      assert.doesNotMatch(await markdown.textContent(), /\*\*|###/)
      const calls = await page.evaluate(() => window.chatRequests.length)
      for (const [index, prompt] of ['가게 옮기고 싶어', '장소 옮기고 싶어', '내 가게들', '내 가게들 중 하나로 이동하고 싶다고'].entries()) {
        await send(prompt)
        const stores = dialog.getByRole('group', { name: '전환할 매장' }).nth(index)
        await stores.waitFor()
        assert.equal(await stores.getByRole('button').count(), 3)
        assert.equal(await loaded.textContent(), '7')
      }
      await send('매장을 #99로 바꿔줘')
      await dialog.getByText(/해당 매장을 찾지 못했어요/).waitFor()
      assert.equal(await loaded.textContent(), '7')
      assert.ok(!await page.evaluate(() => window.chatReads.some(read => read.url.endsWith('/99'))))
      await send('핑덤 중앙점으로 바꿔줘')
      const choices = dialog.getByRole('group', { name: '전환할 매장' }).nth(4)
      const branch8 = choices.getByRole('button', { name: /합성 주소 8/ })
      await branch8.waitFor()
      assert.equal(await choices.getByRole('button').count(), 2)
      assert.equal(await loaded.textContent(), '7')
      const guard = page.getByRole('dialog', { name: '저장하지 않은 변경 사항이 있습니다' })
      await page.evaluate(() => window.setDirty(true))
      await branch8.click()
      await guard.getByRole('button', { name: '계속 작성' }).click()
      await dialog.getByText('매장 전환을 취소했어요.', { exact: true }).waitFor()
      assert.equal(await loaded.textContent(), '7')
      await page.evaluate(() => { window.chatOwnedPlaceIds = [7, 9] })
      await branch8.click()
      await dialog.getByText('현재 계정에 연결된 매장으로만 전환할 수 있어요.', { exact: true }).waitFor()
      assert.equal(await loaded.textContent(), '7')
      await page.evaluate(() => { window.chatOwnedPlaceIds = [7, 8, 9] })
      await branch8.click()
      await guard.getByRole('button', { name: '변경 버리고 이동' }).click()
      await dialog.getByText('핑덤 중앙점 매장으로 전환했어요.', { exact: true }).waitFor()
      assert.equal(await dialog.getByRole('group', { name: '추천 질문' }).count(), 0)
      assert.equal(await loaded.textContent(), '8')
      assert.equal(await currentPath.textContent(), '/initial')
      assert.equal(await dialog.getByText('4건', { exact: true }).count(), 0)
      assert.equal(await page.evaluate(() => window.chatRequests.length), calls)
      await send('승인 대기 예약 몇 건이야?')
      await dialog.getByText('11건', { exact: true }).waitFor()
      assert.deepEqual(await page.evaluate(() => window.chatRequests.at(-2).messages),
        [{ role: 'user', content: '승인 대기 예약 몇 건이야?' }])
      await send('핑덤 산격점으로 바꿔줘')
      await dialog.getByText('핑덤 산격점 매장으로 전환했어요.', { exact: true }).waitFor()
      assert.equal(await loaded.textContent(), '7')
      await options.click()
      await newChat.click()
      await dialog.getByRole('group', { name: '추천 질문' }).waitFor()
    }
    await page.close()
  }
  for (const width of [1440, 390]) {
    // Leave room above the expanded chat so the map controls aren't physically covered.
    const height = 1024
    const map = await browser.newPage({ viewport: { width, height } })
    await map.route('**/*', route => {
      const url = new URL(route.request().url())
      if (url.hostname === 'oapi.map.naver.com') return route.fulfill({
        contentType: 'application/javascript',
        body: `(${installNaverSdk.toString()})();window[${JSON.stringify(url.searchParams.get('callback'))}]();`,
      })
      return url.hostname === '127.0.0.1' && !url.pathname.startsWith('/api/') ? route.continue() : route.abort()
    })
    await map.goto(url.replace('/assistant-fixture', '/assistant-map?assistant=1'))
    const launcher = map.getByRole('button', { name: '핑덤 AI', exact: true })
    await launcher.waitFor()
    await map.waitForFunction(() => window.naverTest?.stats.maps.length === 1)
    const launcherBounds = await launcher.boundingBox()
    assert.equal(launcherBounds.x + launcherBounds.width, width - 24)
    assert.equal(launcherBounds.y + launcherBounds.height, height - 24)
    const canvas = map.getByLabel('네이버 지도')
    const scale = canvas.locator('[data-test-naver-scale="bottom-left"]')
    const placeCount = map.getByText(/개 장소 표시$/)
    const zoomIn = map.getByRole('button', { name: '지도 확대', exact: true })
    const zoomOut = map.getByRole('button', { name: '지도 축소', exact: true })
    await scale.waitFor({ state: 'attached' })
    await placeCount.waitFor()
    const [canvasBounds, scaleBounds, placeCountBounds, zoomInBounds, zoomOutBounds] = await Promise.all(
      [canvas, scale, placeCount.locator('..').locator('..'), zoomIn, zoomOut].map(locator => locator.boundingBox()))
    assert.ok(scaleBounds.x - canvasBounds.x >= 0 && scaleBounds.x - canvasBounds.x < 24, 'scale stays near the left edge')
    const scaleBottomGap = canvasBounds.y + canvasBounds.height - (scaleBounds.y + scaleBounds.height)
    assert.ok(scaleBottomGap >= 0 && scaleBottomGap < 24, 'scale stays near the bottom edge')
    assert.ok(Math.abs(placeCountBounds.y - canvasBounds.y - 16) <= 1, 'map tools reclaim the top inset')
    assert.ok(Math.abs(zoomInBounds.y - (placeCountBounds.y + placeCountBounds.height) - 8) <= 1)
    assert.ok(Math.abs(zoomOutBounds.y - (zoomInBounds.y + zoomInBounds.height) - 8) <= 1)
    assert.ok(canvasBounds.x + canvasBounds.width - (zoomOutBounds.x + zoomOutBounds.width) <= 20)
    const initial = await map.evaluate(() => window.naverTest.stats.maps[0].getZoom())
    await zoomOut.click()
    await map.waitForFunction(zoom => window.naverTest.stats.maps[0].getZoom() < zoom, initial)
    await zoomIn.click()
    await map.waitForFunction(zoom => window.naverTest.stats.maps[0].getZoom() === zoom, initial)
    await launcher.click()
    const dialog = map.getByRole('dialog', { name: 'Pingdom AI', exact: true })
    await dialog.waitFor()
    await zoomOut.click()
    await map.waitForFunction(zoom => window.naverTest.stats.maps[0].getZoom() < zoom, initial)
    await dialog.waitFor({ state: 'hidden' })
    assert.equal(await zoomOut.evaluate(element => document.activeElement === element), true, 'closing the chat does not steal focus from the clicked control')
    await launcher.click()
    const question = dialog.getByRole('textbox', { name: '질문' })
    await question.fill('운영 상태 보여줘')
    await question.press('Enter')
    await dialog.getByText('운영 상태를 확인할 장소의 상세 화면을 먼저 열어주세요.', { exact: true }).waitFor()
    assert.equal(await map.getByRole('dialog', { name: '운영 상태 변경', exact: true }).count(), 0)
    // The first detail request resolves the typed ID; the second loads the destination panel.
    await map.evaluate(() => { window.qaHoldDetail = { id: 1, skip: 1 } })
    await question.fill('장소 #1 상세 열어줘')
    await question.press('Enter')
    const selectedPlace = map.locator('aside').filter({ has: map.getByRole('button', { name: '장소 상세 닫기' }) })
    const locationSuccess = dialog.getByText('합성 장소 1 상세 화면으로 이동했어요.', { exact: true })
    const detailFailure = dialog.getByText('장소 상세를 불러오지 못했어요. 상세 패널에서 다시 시도해주세요.', { exact: true })
    await map.waitForFunction(() => typeof window.qaResolveDetail === 'function')
    await dialog.getByRole('status').filter({ hasText: '장소 상세를 불러오는 중' }).waitFor()
    assert.equal(await locationSuccess.count(), 0)
    await map.evaluate(status => window.qaResolveDetail(status), width === 1440 ? 'failed' : 'ready')
    if (width === 1440) {
      await detailFailure.waitFor()
      assert.equal(await locationSuccess.count(), 0)
      await question.fill('장소 #1 상세 열어줘')
      await question.press('Enter')
      await detailFailure.nth(1).waitFor()
      await selectedPlace.getByRole('button', { name: '다시 시도', exact: true }).click()
      await launcher.click()
    } else await locationSuccess.waitFor()
    await selectedPlace.getByRole('heading', { name: '합성 장소 1' }).waitFor()
    await question.fill('장소 #1 상세 열어줘')
    await question.press('Enter')
    await dialog.getByText('이미 합성 장소 1 상세 화면을 보고 있어요.', { exact: true }).waitFor()
    await question.fill('지금 열린 장소 요약해줘')
    await question.press('Enter')
    await dialog.locator('dd').getByText('합성 주소 123', { exact: true }).waitFor()
    const requestsBeforeStatus = await map.evaluate(() => window.qaRequests.length)
    for (const [prompt, reply] of [
      ['운영 상태 보여줘', '현재 열린 장소의 운영 상태: 운영 중'],
      ['탐색 상태 보여줘', '현재 열린 장소의 탐색 상태: 탐색 노출'],
    ]) {
      await question.fill(prompt)
      await question.press('Enter')
      await dialog.getByText(reply, { exact: true }).waitFor()
      assert.equal(await map.getByRole('dialog', { name: /^(운영|탐색) 상태 변경$/ }).count(), 0)
    }
    assert.equal(await map.evaluate(() => window.qaRequests.length), requestsBeforeStatus, 'showing the loaded place status neither calls the model nor fetches again')
    const openingChecks = [
      ['운영 상태 변경 창 켜줘', '운영 상태 변경', '운영 상태 변경 닫기'],
      ['장소 상세 합성 장소 1의 운영 상태 상태 변경 창 켜줘', '운영 상태 변경', '운영 상태 변경 닫기'],
    ]
    if (width === 1440) openingChecks.push(
      ['탐색 상태 변경 창 열어줘', '탐색 상태 변경', '탐색 상태 변경 닫기'],
      ['영업시간 수정 창 열어줘', '영업시간 수정', '영업시간 수정 닫기'],
      ['운영 공지 관리 열어줘', '합성 장소 1 공지 관리', '운영 공지 관리 닫기', '새 공지'],
      ['공지 수정 탭 열어줘', '합성 장소 1 공지 관리', '운영 공지 관리 닫기', '공지 수정'],
      ['공지 취소 창 열어줘', '합성 장소 1 공지 관리', '운영 공지 관리 닫기', '공지 취소'],
      ['만료 정리 탭 열어줘', '합성 장소 1 공지 관리', '운영 공지 관리 닫기', '만료 정리'],
      ['방문객 안내 정보 수정 창 열어줘', '방문객 안내 정보 수정', '방문객 안내 정보 수정 닫기'],
      ['장소 정보 보정 창 열어줘', '합성 장소 1 정보 보정', '장소 정보 보정 닫기', '기본 정보'],
      ['주소·좌표 수정 탭 열어줘', '합성 장소 1 정보 보정', '장소 정보 보정 닫기', '주소·좌표'],
      ['좌표만 수정 탭 열어줘', '합성 장소 1 정보 보정', '장소 정보 보정 닫기', '좌표만'],
      ['장소 삭제 확인창 열어줘', '장소를 삭제할까요?', null],
    )
    const aiCallsBefore = await map.evaluate(() => window.qaRequests.filter(request => request.url === '/ai/chat').length)
    for (const [prompt, title, close, initialTab] of openingChecks) {
      await question.fill(prompt)
      await question.press('Enter')
      const operation = map.getByRole('dialog', { name: title, exact: title !== '방문객 안내 정보 수정' })
      await operation.waitFor({ timeout: 6000 }).catch(async error => {
        const transcript = await map.locator('[role="log"]').textContent({ timeout: 2000 })
        throw new Error(`${width}px, ${prompt}: ${transcript}`, { cause: error })
      })
      if (initialTab) assert.equal(await operation.getByRole('tab', { name: initialTab, exact: true }).getAttribute('aria-selected'), 'true')
      if (title === '운영 상태 변경') assert.ok(await operation.getByRole('button', { name: '상태 저장', exact: true }).isDisabled())
      if (close) await operation.getByRole('button', { name: close, exact: true }).click()
      else {
        assert.equal(await operation.getByRole('textbox', { name: '삭제할 장소 ID 확인' }).inputValue(), '')
        assert.ok(await operation.getByRole('button', { name: '삭제하기', exact: true }).isDisabled())
        await operation.getByRole('button', { name: '취소', exact: true }).click()
      }
      await operation.waitFor({ state: 'hidden' })
      if (!(await dialog.isVisible())) await launcher.click()
    }
    if (width === 1440) {
      await question.fill('장소 #2 운영 상태 변경 창 열어줘')
      await question.press('Enter')
      const operation = map.getByRole('dialog', { name: '운영 상태 변경', exact: true })
      await operation.waitFor()
      await selectedPlace.getByRole('heading', { name: /합성 장소 2/ }).waitFor()
      await operation.getByRole('button', { name: '운영 상태 변경 닫기' }).click()
      if (!(await dialog.isVisible())) await launcher.click()
    }
    const sent = await map.evaluate(() => window.qaRequests.filter(request => request.method !== 'get'))
    assert.equal(sent.length, aiCallsBefore, 'opening panels does not invoke the model or send mutations')
    await question.focus()
    await map.keyboard.press('Escape')
    assert.equal(await launcher.evaluate(element => document.activeElement === element), true)
    await map.close()
  }
  const motion = await browser.newPage({ reducedMotion: 'no-preference' })
  await motion.goto(url + '?role=admin')
  const trigger = motion.getByRole('button', { name: '핑덤 AI', exact: true })
  const panel = motion.locator('dialog')
  await trigger.focus()
  await trigger.press('Enter')
  await panel.evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)))
  assert.equal(await panel.evaluate(el => getComputedStyle(el).transitionDuration), '0.22s, 0.22s, 0.22s')
  assert.equal(await panel.evaluate(el => getComputedStyle(el).opacity), '1')
  const more = panel.getByRole('button', { name: '채팅 옵션' })
  await more.press('Enter')
  assert.notEqual(await panel.getByRole('button', { name: '새 채팅' })
    .evaluate(el => getComputedStyle(el.parentElement).animationName), 'none')
  await panel.getByRole('button', { name: '새 채팅' }).press('Escape')
  await more.press('Escape')
  assert.equal(await panel.evaluate(el => el.inert), true)
  assert.equal(await panel.evaluate(el => getComputedStyle(el).transitionDuration), '0.125s, 0.125s, 0.125s')
  await panel.waitFor({ state: 'hidden' })
  await trigger.press('Enter')
  const typingQuestion = panel.getByRole('textbox', { name: '질문' })
  await typingQuestion.fill('대기 건수 알려줘')
  await typingQuestion.press('Enter')
  const replyText = '조회 결과를 확인했어요.'
  const prefix = await motion.waitForFunction(full => {
    const partial = document.querySelector('[role="log"] p')?.textContent
    return partial && partial !== full && full.startsWith(partial) ? partial : false
  }, replyText, { polling: 'raf' })
  assert.ok((await prefix.jsonValue()).length < replyText.length)
  await panel.getByText(replyText, { exact: true }).waitFor()
  await typingQuestion.fill('마크다운 응답 확인')
  await typingQuestion.press('Enter')
  await motion.waitForFunction(() => {
    const markdown = [...document.querySelectorAll('[data-assistant-reply]')].at(-1)
    const partial = markdown?.querySelector('strong')?.textContent
    return partial && partial !== '전환할 매장' && '전환할 매장'.startsWith(partial) && !markdown.textContent.includes('**')
  }, undefined, { polling: 'raf' })
  await panel.locator('strong').filter({ hasText: /^전환할 매장$/ }).waitFor()
  await motion.evaluate(() => { window.holdNextChat = true })
  await typingQuestion.fill('취소할 질문')
  await typingQuestion.press('Enter')
  await motion.waitForFunction(() => typeof window.releaseHeldChat === 'function')
  assert.equal(await typingQuestion.inputValue(), '', 'the composer clears before a reply arrives')
  await panel.getByText('취소할 질문', { exact: true }).waitFor()
  await panel.getByRole('button', { name: '요청 취소', exact: true }).click()
  await panel.getByRole('button', { name: '보내기', exact: true }).waitFor()
  assert.equal(await typingQuestion.inputValue(), '취소할 질문')
  await motion.evaluate(() => window.releaseHeldChat())
  await motion.evaluate(() => { window.releaseHeldChat = null; window.holdNextChat = true })
  await typingQuestion.press('Enter')
  await motion.waitForFunction(() => typeof window.releaseHeldChat === 'function')
  await typingQuestion.fill('취소 뒤에도 남길 새 질문')
  await panel.getByRole('button', { name: '요청 취소', exact: true }).click()
  assert.equal(await typingQuestion.inputValue(), '취소 뒤에도 남길 새 질문')
  await motion.evaluate(() => window.releaseHeldChat())
  await motion.close()
  console.log('PASS: desktop/mobile chat, motion preferences, chat options, fixed launcher, and map controls.')
} finally {
  await browser?.close()
  await server.close()
}
