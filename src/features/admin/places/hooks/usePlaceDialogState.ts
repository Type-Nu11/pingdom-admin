import { useCallback, useState } from 'react'
import type { AdminPlaceDetail } from '../types/adminPlace.types'
import type { PlaceOperation } from '../components/PlaceOperationPanel'
import type { PlaceDataCorrectionAction } from '../components/PlaceDataCorrectionDialog'
import type { AdminPlaceNoticeAction } from './useAdminPlaceOperatingNotices'

export function usePlaceDialogState() {
  const [deleteConfirmPlace, setDeleteConfirmPlace] =
    useState<AdminPlaceDetail | null>(null)
  const [placeOperation, setPlaceOperation] = useState<{
    action: PlaceOperation
    place: AdminPlaceDetail
  } | null>(null)
  const [touristInfoEditPlace, setTouristInfoEditPlace] =
    useState<AdminPlaceDetail | null>(null)
  const [operatingNoticePlace, setOperatingNoticePlace] =
    useState<AdminPlaceDetail | null>(null)
  const [initialNoticeAction, setInitialNoticeAction] = useState<AdminPlaceNoticeAction>('create')
  const [dataCorrectionPlace, setDataCorrectionPlace] =
    useState<AdminPlaceDetail | null>(null)
  const [initialCorrectionMode, setInitialCorrectionMode] = useState<PlaceDataCorrectionAction>('basic-information')
  const resetDialogs = useCallback(() => {
    setDeleteConfirmPlace(null)
    setPlaceOperation(null)
    setTouristInfoEditPlace(null)
    setOperatingNoticePlace(null)
    setDataCorrectionPlace(null)
  }, [])
  return { resetDialogs,
    deleteConfirmPlace, setDeleteConfirmPlace, placeOperation, setPlaceOperation, touristInfoEditPlace, setTouristInfoEditPlace,
    operatingNoticePlace, setOperatingNoticePlace, initialNoticeAction, setInitialNoticeAction, dataCorrectionPlace, setDataCorrectionPlace, initialCorrectionMode, setInitialCorrectionMode,
  }
}
