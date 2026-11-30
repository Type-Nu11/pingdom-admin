import { getAuthErrorMessage } from '../../../../api/authError'
import { isApiError } from '../../../../api/customAxios'
import type { AdminPlaceDeleteErrorResponse, AdminPlaceDetailErrorResponse, AdminPlaceListErrorResponse, AdminPlaceUpdateErrorResponse } from '../types/adminPlace.types'

const ADMIN_PLACE_ERROR_MESSAGE = '장소 목록을 불러오는 중 오류가 발생했습니다.'
export const ADMIN_PLACE_UPDATE_ERROR_MESSAGE = '장소 운영 정보를 수정하는 중 오류가 발생했습니다.'
const ADMIN_PLACE_CATEGORY_MESSAGES = {
  unauthorized: '로그인이 필요합니다. 다시 로그인해주세요.',
  forbidden: '관리자 권한이 필요합니다.',
  network: '서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.',
  'request-blocked':
    '정보를 불러오지 못했습니다. 다시 시도하고, 계속되면 담당자에게 문의해주세요.',
  timeout: '응답이 지연되고 있습니다. 잠시 후 다시 시도해주세요.',
  server: '서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.',
}
const ADMIN_PLACE_CODE_MESSAGES = {
  INVALID_TOKEN: '로그인이 필요합니다. 다시 로그인해주세요.',
  ACCESS_DENIED: '관리자 권한이 필요합니다.',
  PLACE_NOT_FOUND: '장소를 찾을 수 없습니다.',
  PLACE_EVENT_CONNECTED:
    '연결된 기간형 이벤트가 있어 장소를 삭제할 수 없습니다.',
  PLACE_CHECK_IN_CONNECTED:
    '연결된 체크인 이력이 있어 장소를 삭제할 수 없습니다.',
  PLACE_SCOUT_FIELD_REPORT_CONNECTED:
    '연결된 Scout 현장 제보가 있어 장소를 삭제할 수 없습니다.',
}

type AdminPlaceApiErrorResponse =
  | AdminPlaceListErrorResponse
  | AdminPlaceDetailErrorResponse
  | AdminPlaceDeleteErrorResponse
  | AdminPlaceUpdateErrorResponse

export function getAdminPlaceErrorMessage(
  error: unknown,
  fallbackMessage = ADMIN_PLACE_ERROR_MESSAGE
) {
  if (!isApiError<AdminPlaceApiErrorResponse>(error)) {
    return fallbackMessage
  }

  return getAuthErrorMessage(error, {
    fallbackMessage,
    codeMessages: ADMIN_PLACE_CODE_MESSAGES,
    categoryMessages: ADMIN_PLACE_CATEGORY_MESSAGES,
  })
}
