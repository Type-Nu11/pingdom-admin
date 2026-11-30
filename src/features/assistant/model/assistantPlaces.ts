import { isApiError } from '../../../api/customAxios'
import { getAdminPlace, getAdminPlaces } from '../../admin/places/api/adminPlaceApi'
import type { PlaceChoice, ToolDefinition, ToolOutcome } from './chatProtocol'

export const openPlaceTool: ToolDefinition = {
  name: 'openAdminPlace',
  description: '관리자가 특정 장소 상세를 열어 달라고 할 때 사용. ID는 사용자가 직접 지정한 장소 ID만, 그 외에는 장소명 또는 주소로 검색.',
  input_schema: {
    type: 'object', properties: {
      kind: { type: 'string', enum: ['id', 'keyword'] },
      query: { type: 'string', minLength: 1, maxLength: 100 },
    },
    required: ['kind', 'query'], additionalProperties: false,
  },
}

const normalize = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[\s·._-]/gu, '')
const validId = (id: unknown): id is number => typeof id === 'number' && Number.isSafeInteger(id) && id > 0
const shape = (place: PlaceChoice): PlaceChoice => ({
  id: place.id, name: place.name || `장소 #${place.id}`, address: place.address || '주소 정보 없음',
})

export async function findAssistantPlace(input: Record<string, unknown>, userText: string, signal: AbortSignal): Promise<ToolOutcome> {
  if (typeof input.query !== 'string') return { data: { status: 'invalid_place_query' }, isError: true }
  const query = input.query.trim()
  if (!query || query.length > 100) return { data: { status: 'invalid_place_query' }, isError: true }
  try {
    if (input.kind === 'id') {
      const id = Number(query)
      if (!/^[1-9]\d*$/u.test(query) || !validId(id) || !userText.match(/\d+/gu)?.includes(query)) {
        return { data: { status: 'ask_for_place_id' }, isError: true }
      }
      const place = await getAdminPlace(id, signal)
      signal.throwIfAborted()
      if (place.id !== id) return { data: { status: 'lookup_failed' }, isError: true }
      return { data: { status: 'navigation_ready' }, placeMatch: { kind: 'open', place: shape(place) } }
    }
    if (input.kind !== 'keyword' || !normalize(query)) return { data: { status: 'invalid_place_query' }, isError: true }
    const result = await getAdminPlaces({ keyword: query, page: 1, limit: 10 }, signal)
    signal.throwIfAborted()
    const candidates = [...new Map(result.places.filter(place => validId(place.id)).map(place => [place.id, place])).values()]
    const exhaustive = result.hasNext === false && candidates.length === result.totalCount
    if (!candidates.length) return { data: { status: exhaustive ? 'place_not_found' : 'refine_place_query' } }
    const normalized = normalize(query)
    const exact = candidates.filter(place => [place.name, place.englishName, place.address, place.roadAddress, place.jibunAddress]
      .some(value => typeof value === 'string' && normalize(value) === normalized))
    if (exhaustive && candidates.length === 1) {
      return { data: { status: 'navigation_ready' }, placeMatch: { kind: 'open', place: shape(candidates[0]) } }
    }
    const exactIds = new Set(exact.map(place => place.id))
    const shown = [...exact, ...candidates.filter(place => !exactIds.has(place.id))].slice(0, 5).map(shape)
    const hasMore = !exhaustive || candidates.length > shown.length
    return { data: { status: 'choose_place', hasMore }, placeMatch: { kind: 'choose', places: shown, hasMore } }
  } catch (error) {
    signal.throwIfAborted()
    return { data: { status: isApiError(error) && error.response?.status === 404 ? 'place_not_found' : 'lookup_failed' }, isError: true }
  }
}
