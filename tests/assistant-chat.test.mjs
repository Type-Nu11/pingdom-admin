import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { CanceledError } from 'axios'
import { createServer } from './helpers/isolated-vite.mjs'

const server = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom' })
after(() => server.close())
const { runChatTurn } = await server.ssrLoadModule('/src/features/assistant/model/chatProtocol.ts')
const { getAssistantPrompt, getAssistantTools, executeAssistantTool } = await server.ssrLoadModule('/src/features/assistant/model/assistantTools.ts')
const { getAssistantMenus, getCurrentAssistantMenu, resolveMenuExplanation } = await server.ssrLoadModule('/src/features/assistant/model/assistantMenus.ts')
const { getNoticeCountScope, isPeriodCountQuestion } = await server.ssrLoadModule('/src/features/assistant/model/assistantOperationalReads.ts')
const { findMerchantSwitch, getMerchantSwitchQuery } = await server.ssrLoadModule('/src/features/assistant/model/assistantMerchantSwitch.ts')
const { default: client } = await server.ssrLoadModule('/src/api/customAxios.ts')
const { getMerchantPlaceDetail } = await server.ssrLoadModule('/src/features/merchant/store/api/merchantStoreApi.ts')
const { getAssistantPlaceAction, getCurrentPlaceStatusLabel } = await server.ssrLoadModule('/src/features/assistant/model/assistantPlaceActions.ts')
const { parseReplyMarkdown } = await server.ssrLoadModule('/src/features/assistant/model/replyMarkdown.ts')
const { ADMIN_NAVIGATION_ITEMS, MERCHANT_NAVIGATION_ITEMS } = await server.ssrLoadModule('/src/components/navigation/navigationConfig.ts')
const { isAiProviderAuthFailure } = await server.ssrLoadModule('/src/api/aiChatPolicy.ts')

const tool = (name, input = {}, id = 'tool_1') => ({ type: 'tool_use', name, input, id })
const reply = (...content) => ({ type: 'message', role: 'assistant', content,
  stop_reason: content.some(item => item.type === 'tool_use') ? 'tool_use' : 'end_turn' })
const text = (value = '답변') => ({ type: 'text', text: value })
const options = (overrides = {}) => ({
  history: [], userText: '승인 대기 확인해줘', system: getAssistantPrompt('MERCHANT_OWNER'),
  tools: getAssistantTools('MERCHANT_OWNER'), signal: new AbortController().signal,
  send: async () => reply(text()), execute: async () => { assert.fail('unexpected tool execution') },
  ...overrides,
})

test('uses the app wire format, validates tools, returns a matching tool_result, and keeps finished conversation history', async () => {
  const calls = []
  const done = await runChatTurn(options({
    send: async request => {
      calls.push(request)
      return calls.length === 1 ? reply(tool('getPendingReservations')) : reply(text('승인 대기 3건이에요.'))
    },
    execute: async (name, args) => {
      assert.equal(name, 'getPendingReservations')
      assert.deepEqual(args, {})
      return { data: { pendingReservations: 3 }, facts: [{ label: '승인 대기', value: '3건' }] }
    },
  }))
  assert.equal(calls[0].model, 'claude-haiku-5-5')
  assert.deepEqual(calls[0].tools.map(item => item.name), ['getPendingReservations', 'summarizeCurrentDetail', 'navigateToPage', 'describeMenu', 'getMerchantShopOverview'])
  assert.deepEqual(calls[0].messages, [{ role: 'user', content: '승인 대기 확인해줘' }])
  assert.deepEqual(calls[1].messages.at(-1), {
    role: 'user', content: [{ type: 'tool_result', tool_use_id: 'tool_1', content: '{"pendingReservations":3}' }],
  })
  assert.equal(done.text, '조회 결과를 확인했어요.')
  assert.equal(done.facts[0].value, '3건')
  await runChatTurn(options({
    history: [done], userText: '고마워',
    send: async request => {
      assert.deepEqual(request.messages.slice(0, 4), done.messages)
      assert.equal(request.messages.at(-1).content, '고마워')
      return reply(text())
    },
  }))
})

test('rejects the entire unsafe batch before executing any tool', async () => {
  const unsafe = [
    tool('getPendingWork', {}, 'tool_2'),
    tool('navigateToPage', { page: '/admin/users' }, 'tool_2'),
    tool('navigateToPage', { page: 'offers', url: '/admin/users' }, 'tool_2'),
    tool('getPendingReservations', { placeId: 5 }, 'tool_2'),
    tool('openAdminPlace', { kind: 'id', query: '8' }, 'tool_2'),
    tool('getMerchantShopOverview', { scope: 'reviews', placeId: 5 }, 'tool_2'),
    tool('getPendingReservations', {}, 'tool_1'),
  ]
  for (const item of unsafe) {
    await assert.rejects(runChatTurn(options({ send: async () => reply(tool('getPendingReservations'), item) })), { code: 'invalid' })
  }
  await assert.rejects(runChatTurn(options({ send: async () => ({ choices: [{ message: 'old format' }] }) })), { code: 'invalid' })
})

test('assistant navigation covers each role sidebar without exposing another role’s pages', () => {
  for (const [role, sidebar] of [['ADMIN', ADMIN_NAVIGATION_ITEMS], ['MERCHANT_OWNER', MERCHANT_NAVIGATION_ITEMS]]) {
    const menus = getAssistantMenus(role)
    const navigation = getAssistantTools(role).find(tool => tool.name === 'navigateToPage')
    assert.deepEqual(menus.filter(menu => !menu.path.includes('?')).map(({ path, label }) => ({ path, label })),
      sidebar.map(({ path, label }) => ({ path, label })))
    assert.deepEqual(navigation.input_schema.properties.page.enum, menus.map(menu => menu.key))
    assert.deepEqual(getAssistantTools(role).find(tool => tool.name === 'describeMenu').input_schema.properties.page.enum,
      ['current', ...menus.map(menu => menu.key)])
    assert.equal(new Set(menus.map(menu => menu.key)).size, menus.length)
    assert.ok(menus.every(menu => menu.description.trim().length >= 20))
  }
  assert.match(getAssistantTools('ADMIN').find(tool => tool.name === 'navigateToPage').description, /방문자 제보·정정 심사/)
  assert.equal(getAssistantMenus('ADMIN').find(menu => menu.key === 'visitorCorrections').path, '/visitor-verifications?tab=corrections')
  assert.ok(!getAssistantMenus('MERCHANT_OWNER').some(menu => menu.path.startsWith('/visitor-verifications')))
})

test('explains registered menus and the current tab without mistaking navigation or a count for an explanation', () => {
  const explain = (question, path = '/merchant/operating-notices') => resolveMenuExplanation('MERCHANT_OWNER', question, path)
  const notice = getCurrentAssistantMenu('MERCHANT_OWNER', '/merchant/operating-notices')
  assert.equal(explain('운영 공지 뭐하는 페이지야?'), notice.description)
  assert.equal(explain('이 화면은 뭐야?'), notice.description)
  assert.match(explain('장소 정보 재확인 설명', '/merchant'), /장소.*정보/)
  assert.match(explain('운영 공지랑 혜택·쿠폰은 뭐하는 곳?'), /어느 메뉴/)
  assert.equal(explain('운영 공지 뭐야? 화면 열어줘'), undefined)
  assert.equal(explain('운영 공지 기능이고 지금 몇 건이야?'), undefined)
  assert.equal(explain('관리자 장소 관리는 뭐하는 페이지야?'), undefined)
  assert.equal(getCurrentAssistantMenu('ADMIN', '/visitor-verifications', '?tab=corrections&other=1').key, 'visitorCorrections')
})

test('recognizes administrator place panels without treating mutations or how-to questions as navigation', () => {
  for (const [question, action, query] of [
    ['장소 상세 호텔 인터불고 엑스코의 운영 상태 상태 변경 창 켜줘', 'operating-status', '호텔 인터불고 엑스코'],
    ['운영 상태 변경 창 켜줘', 'operating-status', ''],
    ['운영 상태 변경 창 보여줘', 'operating-status', ''],
    ['운영 상태 탭 보여줘', 'operating-status', ''],
    ['장소 #23 영업시간 수정 화면 열어줘', 'operating-schedule', '#23'],
    ['탐색 상태 변경 창 열어줘', 'discovery-status', ''],
    ['운영 공지 관리 열어줘', 'notice-create', ''],
    ['공지 수정 탭으로 이동해줘', 'notice-update', ''],
    ['공지 취소 창 열어줘', 'notice-cancel', ''],
    ['만료 정리 탭 보여줘', 'notice-expire', ''],
    ['관광 정보 수정 창 열어줘', 'tourist-info', ''],
    ['장소 정보 보정 창 열어줘', 'basic-information', ''],
    ['주소·좌표 수정 탭 열어줘', 'geocoding', ''],
    ['좌표만 수정 탭 열어줘', 'coordinates', ''],
    ['장소 삭제 확인창 열어줘', 'delete', ''],
    ['지도 위치 보여줘', 'map', ''],
  ]) {
    const result = getAssistantPlaceAction(question)
    assert.equal(result?.action, action, question)
    assert.equal(result?.query, query, question)
  }
  for (const question of [
    '장소 삭제해줘', '삭제해', '삭제 열어줘', '어떻게 운영 상태 변경 창 열어?', '임시 휴업으로 변경해줘', '장소 삭제 창 열지 마',
    '운영 상태 보여줘', '운영 상태 변경 보여줘', '영업시간을 보여줘', '합성 장소 1의 탐색 상태 보여줘', '방문객 안내 정보 보여줘', '운영 공지 보여줘',
  ]) {
    assert.equal(getAssistantPlaceAction(question), undefined, question)
  }
})

test('recognizes read-only status questions about the current place, not another place or an edit panel', () => {
  assert.equal(getCurrentPlaceStatusLabel('운영 상태 보여줘'), '운영 상태')
  assert.equal(getCurrentPlaceStatusLabel('현재 열린 장소의 탐색 상태 알려줘'), '탐색 상태')
  assert.equal(getCurrentPlaceStatusLabel('합성 장소 2 운영 상태 보여줘'), undefined)
  assert.equal(getCurrentPlaceStatusLabel('운영 상태 변경 창 보여줘'), undefined)
})

test('recognizes requested merchant switches without taking over menu navigation or data lookups', () => {
  const menuNames = getAssistantMenus('MERCHANT_OWNER').map(menu => menu.label)
  for (const [prompt, expected] of [
    ['핑덤 중앙점으로 바꿔줘', '핑덤 중앙점'],
    ['매장을 핑덤으로 전환해줘', '핑덤'],
    ['매장을 용짬뽕으로 바꿔줘', '용짬뽕'],
    ['가게를 #8로 옮겨줘', '#8'],
    ['매장 #8로 바꿔줘', '#8'],
    ['다른 매장으로 바꿔줘', ''],
    ['가게 옮기고 싶어', ''],
    ['장소 옮기고 싶어', ''],
    ['내 가게들', ''],
    ['내 가게들 중 하나로 이동하고 싶다고', ''],
    ['매장 목록 보여줘', ''],
    ['카페 라온으로 이동하고 싶어요', '카페 라온'],
    ['이사해서 매장 주소를 바꾸고 싶어', undefined],
    ['운영 공지로 이동하고 싶어', undefined],
    ['내 가게로 가줘', undefined],
    ['운영 공지로 이동해줘', undefined],
    ['지금 매장 예약이 몇 건이야?', undefined],
    ['예약 상태를 승인 대기로 바꿔줘', undefined],
    ['승인 대기로 바꿔줘', undefined],
    ['매장 운영 상태를 임시 휴업으로 바꾸고 싶어', undefined],
    ['쿠폰을 주말 한정 매장으로 변경해줘', undefined],
  ]) assert.equal(getMerchantSwitchQuery(prompt, menuNames), expected, prompt)
})

test('canceling a merchant lookup aborts the active batch and does not cancel the shared screen request', { timeout: 5000 }, async () => {
  const originalAdapter = client.defaults.adapter
  for (const [query, numberOfDetails] of [['', 6], ['#42', 1]]) {
    const controller = new AbortController()
    const screenStarted = Promise.withResolvers()
    const screenData = { id: 42, name: '합성 매장' }
    const reads = [], aborted = []
    client.defaults.adapter = config => {
      const respond = data => ({ config, data, status: 200, statusText: 'OK', headers: {} })
      if (config.url === '/merchant-owner/me') {
        return Promise.resolve(respond({ status: 'ACTIVE', placeIds: [42, 43, 44, 45, 46, 47, 48] }))
      }
      return new Promise((resolve, reject) => {
        const id = Number(config.url.split('/').at(-1))
        const finish = () => resolve(respond({ id, name: screenData.name }))
        reads.push({ id, signal: config.signal, finish })
        if (reads.length === 1) screenStarted.resolve()
        config.signal?.addEventListener('abort', () => {
          aborted.push(id)
          reject(new CanceledError())
        }, { once: true })
      })
    }
    const screen = getMerchantPlaceDetail(42)
    assert.equal(getMerchantPlaceDetail(42), screen, 'screen requests still share one in-flight promise')
    await screenStarted.promise
    const lookup = findMerchantSwitch(query, controller.signal)
    const rejected = assert.rejects(lookup, { name: 'AbortError' })
    try {
      // Let the mock adapter receive every request dispatched in this batch.
      await new Promise(resolve => setImmediate(resolve))
      assert.equal(reads.length, numberOfDetails + 1)
      assert.equal(reads[0].signal, undefined)
      assert.ok(reads.slice(1).every(read => read.signal === controller.signal))
      controller.abort()
      await rejected
      assert.deepEqual(aborted, reads.slice(1).map(read => read.id))
      assert.equal(reads.length, numberOfDetails + 1, 'no further batches start')
      reads[0].finish()
      assert.deepEqual(await screen, screenData)
    } finally {
      controller.abort()
      reads.forEach(read => read.finish())
      await Promise.allSettled([screen, lookup, rejected])
      client.defaults.adapter = originalAdapter
    }
  }
})

test('keeps model Markdown intact through the protocol and parses only supported formatting', async () => {
  const markdown = '### 안내\n* **매장 전환**: __장소 #123__을 선택해주세요.\n> `확인`\n\n<img src="/unexpected">\n\n3. 다음 단계'
  const done = await runChatTurn(options({
    send: async () => reply(text(markdown)),
  }))
  assert.equal(done.text, markdown)
  assert.equal(done.messages.at(-1).content[0].text, done.text)
  const [heading, list, quote, html, steps] = parseReplyMarkdown(done.text)
  assert.equal(heading.type, 'heading')
  assert.deepEqual(list.items[0].filter(token => token.style === 'strong').map(token => token.value), ['매장 전환', '장소 #123'])
  assert.equal(quote.content[0].style, 'code')
  assert.deepEqual(html.content, [{ style: 'text', value: '<img src="/unexpected">' }])
  assert.equal(steps.start, 3)
})

test('distinguishes supported notice counts, unspecified scope, and period counts', () => {
  assert.equal(getNoticeCountScope('노출 중인 운영 공지 몇 건이야?'), 'activeNotices')
  assert.equal(getNoticeCountScope('현재 등록된 운영 공지 총 몇 개야?'), 'allNotices')
  assert.equal(getNoticeCountScope('운영 공지 몇 건이야?'), 'clarify')
  for (const question of [
    '만료된 운영 공지 몇 건이야?',
    '취소된 운영 공지 총 몇 건이야?',
    '지금 노출되지 않는 운영 공지는 몇 건이야?',
    '노출 안 된 공지 몇 건이야?',
    '비활성 운영 공지는 현재 몇 개야?',
    '노출 중인 공지를 제외하면 운영 공지가 몇 건이야?',
  ]) assert.equal(getNoticeCountScope(question), 'unsupportedStatus', question)
  assert.equal(getNoticeCountScope('전체 운영 공지 중 지금 노출 중인 건 몇 건이야?'), 'activeNotices')
  assert.equal(getNoticeCountScope('오늘 노출 중인 운영 공지 몇 건이야?'), undefined)
  assert.equal(isPeriodCountQuestion('지난 7일간 들어온 신청 몇 건이야?'), true)
  assert.equal(isPeriodCountQuestion('이번 주에 장사하는 방법 알려줘'), false)
})

test('menu help returns only verified copy even when the model also proposes navigation', async () => {
  let sends = 0
  const turn = await runChatTurn(options({
    send: async () => {
      sends++
      return reply(text('공지 전부 삭제할 수 있어요.'), tool('navigateToPage', { page: 'offers' }),
        tool('describeMenu', { page: 'current' }, 'tool_2'))
    },
    execute: (name, input, signal) => executeAssistantTool({
      role: 'MERCHANT_OWNER', selectedPlaceId: null, detail: null, tool: name, input, signal, pathname: '/merchant/operating-notices',
    }),
  }))
  assert.equal(sends, 1)
  assert.equal(turn.text, getCurrentAssistantMenu('MERCHANT_OWNER', '/merchant/operating-notices').description)
  assert.deepEqual(turn.targets, [])
})

test('validates place tool input length and rejects a guessed numeric ID before lookup', async () => {
  for (const query of [' ', '가'.repeat(101)]) {
    await assert.rejects(runChatTurn(options({ tools: getAssistantTools('ADMIN'),
      send: async () => reply(tool('openAdminPlace', { kind: 'keyword', query })) })), { code: 'invalid' })
  }
  const result = await executeAssistantTool({ role: 'ADMIN', selectedPlaceId: null, detail: null, tool: 'openAdminPlace',
    input: { kind: 'id', query: '22' }, userText: '장소 122 상세', signal: new AbortController().signal })
  assert.deepEqual(result, { data: { status: 'ask_for_place_id' }, isError: true })
})

test('bounded tool rounds and duplicate intents never repeat the operation', async () => {
  let sends = 0, reads = 0
  await assert.rejects(runChatTurn(options({
    send: async () => reply(tool('getPendingReservations', {}, 'tool_' + ++sends)),
    execute: async () => { reads++; return { data: { pendingReservations: 0 } } },
  })), { code: 'limit' })
  assert.equal(sends, 4)
  assert.equal(reads, 1)
})

test('canceling a pending tool prevents result transmission', async () => {
  let started, finish, sends = 0
  const controller = new AbortController()
  const toolStarted = new Promise(resolve => { started = resolve })
  const result = runChatTurn(options({
    signal: controller.signal,
    send: async () => { sends++; return reply(tool('getPendingReservations')) },
    execute: async () => { started(); await new Promise(resolve => { finish = resolve }); return { data: { pendingReservations: 1 } } },
  }))
  await toolStarted
  controller.abort()
  finish()
  await assert.rejects(result, { name: 'AbortError' })
  assert.equal(sends, 1)
})

test('projects tool scope without allowing the model to choose the store or approve anything', async () => {
  const scope = {
    role: 'MERCHANT_OWNER', selectedPlaceId: null, detail: null,
    input: {}, signal: new AbortController().signal,
  }
  assert.deepEqual(await executeAssistantTool({ ...scope, tool: 'getPendingReservations' }), {
    data: { status: 'select_place_first' }, isError: true,
  })
  assert.deepEqual((await executeAssistantTool({ ...scope, tool: 'approveReservation' })).data, { status: 'unsupported' })
  const detail = { role: 'MERCHANT_OWNER', placeId: 2, facts: [{ label: '상태', value: '승인 대기' }] }
  assert.deepEqual((await executeAssistantTool({ ...scope, tool: 'summarizeCurrentDetail', selectedPlaceId: 1, detail })).data,
    { status: 'no_detail_selected' })
  assert.deepEqual((await executeAssistantTool({ ...scope, tool: 'summarizeCurrentDetail', selectedPlaceId: 2, detail })).data,
    { status: 'done', facts: detail.facts })
})

test('rejects obvious personal inputs and distinguishes a provider 401 from the web session', async () => {
  for (const userText of ['문의 010-1234-5678', '메일 sample@example.test', 'x'.repeat(501)]) {
    await assert.rejects(runChatTurn(options({ userText, send: async () => { assert.fail('sent blocked input') } })))
  }
  assert.equal(isAiProviderAuthFailure('{"type":"error","error":{"type":"authentication_error"}}'), true)
  assert.equal(isAiProviderAuthFailure({ code: 'INVALID_TOKEN' }), false)
})
