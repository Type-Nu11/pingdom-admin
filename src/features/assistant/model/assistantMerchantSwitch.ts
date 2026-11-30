import { getMerchantOwnerProfile, getMerchantPlaceDetail } from '../../merchant/store/api/merchantStoreApi'
import type { PlaceChoice } from './chatProtocol'

const placeNoun = /^(?:내\s*)?(?:가게|매장|지점)(?:을|를)\s*/u
const storeName = /(?:점|매장|지점|가게)$|^(?:카페|식당)\s+\S/u
const otherObject = /(?:을|를)\s+\S/u
const switchAction = /(?:으?로\s*)?(?:바꿔|변경(?:해)?|전환(?:해)?|옮겨|이동(?:해)?|선택(?:해)?|가)(?:\s*(?:주세요|줄래|줘요|줘))?$/u
const wishToSwitch = /(?:으?로\s*)?(?:바꾸|변경하|전환하|옮기|이동하|선택하|가)고\s*싶(?:다고(?:요)?|어요|어|다|습니다)$/u
const genericDestination = /^(?:(?:내|다른|선택한|현재)\s*)?(?:가게|매장|지점|장소)(?:들)?(?:(?:을|를)|\s*중\s*(?:하나|한\s*곳|다른\s*곳)(?:으?로)?)?$/u
const listRequest = /^(?:내\s*)?(?:가게|매장|지점)(?:들(?:\s*중\s*(?:하나|한\s*곳))?|(?:들)?\s*(?:목록|리스트))(?:(?:을|를)?\s*(?:보여\s*(?:줘요?|주세요)|알려\s*(?:줘요?|주세요)|볼래(?:요)?))?$/u
const physicalMove = /주소\s*(?:를\s*)?(?:바꾸|바꿔|변경|옮기|옮겨|수정)|이전\s*(?:하|해|할|신청|등록)|이사(?:\s*(?:하|해|했|할)|\s*때문)/u
const identifier = /^(?:#\s*)?([1-9]\d*)$/u
const normalize = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[\s·-]/gu, '')

export function getMerchantSwitchQuery(question: string, menuNames: readonly string[] = []): string | undefined {
  const text = question.normalize('NFKC').trim().replace(/[.!?]+$/u, '').trimEnd()
  if (physicalMove.test(text)) return
  if (listRequest.test(text)) return ''
  const action = wishToSwitch.exec(text) ?? switchAction.exec(text)
  if (!action) return
  const target = text.slice(0, action.index).trim()
  if (menuNames.some(label => normalize(label) === normalize(target))) return
  const value = target.replace(placeNoun, '').trim()
  if (genericDestination.test(target)) return ''
  if (target !== value && value) return value
  if (otherObject.test(target)) return
  const storeId = target.replace(/^(?:가게|매장|지점)\s+/u, '')
  if (identifier.test(storeId)) return storeId
  if (storeName.test(target)) return target
}

export async function readOwnedMerchantPlaceIds(signal: AbortSignal) {
  const profile = await getMerchantOwnerProfile(signal)
  signal.throwIfAborted()
  if (profile.status !== 'ACTIVE' || !Array.isArray(profile.placeIds)) throw new Error('No active merchant profile')
  return [...new Set(profile.placeIds.filter(id => Number.isSafeInteger(id) && id > 0))]
}

async function readPlaceChoice(id: number, signal: AbortSignal): Promise<PlaceChoice> {
  const detail = await getMerchantPlaceDetail(id, signal).catch(error => {
    signal.throwIfAborted()
    throw error
  })
  if (detail.id !== id || !detail.name?.trim()) throw new Error('Invalid merchant place')
  return { id, name: detail.name, address: detail.roadAddress || detail.address || detail.jibunAddress || '' }
}

export async function findMerchantSwitch(query: string, signal: AbortSignal): Promise<{ text: string; choices?: PlaceChoice[]; target?: PlaceChoice }> {
  const ids = await readOwnedMerchantPlaceIds(signal)
  if (!ids.length) return { text: '계정에 연결된 매장이 없어요.' }
  const numeric = identifier.exec(query)
  if (numeric) {
    const id = Number(numeric[1])
    if (!ids.includes(id)) return { text: '계정에 연결된 매장 중에서 해당 매장을 찾지 못했어요.' }
    const target = await readPlaceChoice(id, signal)
    signal.throwIfAborted()
    return { text: '', target }
  }
  const places: PlaceChoice[] = []
  let incomplete = false
  // Reuse the page detail API and cap parallel lookups for accounts with many stores.
  for (let index = 0; index < ids.length; index += 6) {
    signal.throwIfAborted()
    const results = await Promise.allSettled(ids.slice(index, index + 6).map(id => readPlaceChoice(id, signal)))
    signal.throwIfAborted()
    for (const result of results) {
      if (result.status === 'fulfilled') places.push(result.value)
      else incomplete = true
    }
  }
  const name = normalize(query)
  const exact = places.filter(place => name && normalize(place.name) === name)
  const matches = exact.length ? exact : places.filter(place => !name || normalize(place.name).includes(name))
  if (name && matches.length === 1 && !incomplete) return { text: '', target: matches[0] }
  if (matches.length) return {
    text: incomplete ? '일부 매장은 확인하지 못했어요. 조회된 매장 중에서 선택해주세요.' : '전환할 매장을 선택해주세요.',
    choices: matches,
  }
  return { text: incomplete ? '매장 정보를 모두 확인하지 못했어요. 잠시 후 다시 시도해주세요.'
    : '계정에 연결된 매장 중에서 해당 매장을 찾지 못했어요. 매장 이름이나 번호를 확인해주세요.' }
}
