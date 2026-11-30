import { Fragment, useState, type PropsWithChildren } from 'react'
import { useAuth } from '../../../hooks/useAuth'
import { getAuthSessionId } from '../../../utils/authStorage'
import { useMerchantPlaceSelection } from '../../../app/providers/MerchantPlaceContext'
import { AssistantDetailContext, createAssistantDetailRegistry } from '../model/AssistantDetailContext'
import type { AssistantRole } from '../model/assistantTools'
import type { PlaceChoice } from '../model/chatProtocol'
import { PingDomAssistant } from './PingDomAssistant'

const enabled = import.meta.env.VITE_ENABLE_PINGDOM_AI === 'true'

type WorkspaceProps = PropsWithChildren<{ role: AssistantRole; placeId?: number | null; selectPlace?: (id: number) => void }>

function AssistantScope({ children, role, placeId = null, selectPlace }: WorkspaceProps) {
  const [details] = useState(createAssistantDetailRegistry)
  const [pageRevision, setPageRevision] = useState(0)
  const [switchedPlace, setSwitchedPlace] = useState<PlaceChoice | null>(null)
  const [previousPlaceId, setPreviousPlaceId] = useState(placeId)
  if (previousPlaceId !== placeId) {
    setPreviousPlaceId(placeId)
    if (switchedPlace?.id !== placeId) setSwitchedPlace(null)
  }
  const switchPlace = selectPlace ? (place: PlaceChoice) => {
    setSwitchedPlace(place)
    // Some store screens load data only on mount or their own selector change.
    setPageRevision(value => value + 1)
    selectPlace(place.id)
  } : undefined
  return <AssistantDetailContext.Provider value={details}>
    <Fragment key={pageRevision}>{children}</Fragment>
    <PingDomAssistant key={placeId ?? 'no-place'} role={role} selectedPlaceId={placeId} readDetail={details.read}
      switchPlace={switchPlace} initialNotice={switchedPlace?.id === placeId ? `${switchedPlace.name} 매장으로 전환했어요.` : undefined} />
  </AssistantDetailContext.Provider>
}

function AuthenticatedAssistantWorkspace({ children, role, placeId = null, selectPlace }: WorkspaceProps) {
  const { user } = useAuth()
  const accountScope = `${getAuthSessionId()}:${user?.id ?? ''}:${user?.username ?? ''}:${role}`
  return <AssistantScope key={accountScope} role={role} placeId={placeId} selectPlace={selectPlace}>{children}</AssistantScope>
}

export function AdminAssistantWorkspace({ children }: PropsWithChildren) {
  return enabled ? <AuthenticatedAssistantWorkspace role="ADMIN">{children}</AuthenticatedAssistantWorkspace> : children
}

export function MerchantAssistantWorkspace({ children }: PropsWithChildren) {
  const { selectedPlaceId, selectPlace } = useMerchantPlaceSelection()
  return enabled ? <AuthenticatedAssistantWorkspace role="MERCHANT_OWNER" placeId={selectedPlaceId} selectPlace={selectPlace}>{children}</AuthenticatedAssistantWorkspace> : children
}
