import type { AdminPlaceDiscoveryStatus, AdminPlaceOperatingStatus } from '../types/adminPlace.types'

export const OPERATING_STATUS_LABELS: Record<AdminPlaceOperatingStatus, string> = {
  OPERATING: '운영 중',
  TEMPORARILY_CLOSED: '임시 휴업',
  PERMANENTLY_CLOSED: '영구 폐업',
}

export const DISCOVERY_STATUS_LABELS: Record<AdminPlaceDiscoveryStatus, string> = {
  VISIBLE: '탐색 노출',
  HIDDEN: '탐색 숨김',
}
