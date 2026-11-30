import { createContext, useContext, useLayoutEffect, useSyncExternalStore } from 'react'
import type { AssistantDetail } from './assistantTools'
import type { AssistantPlaceAction } from './assistantPlaceActions'

type PlaceDetailResult = { locationKey: string; placeId: number; status: 'ready' | 'failed' }
type OpenPlaceAction = (action: AssistantPlaceAction, locationKey: string, placeId: number) => boolean
const noPlaceResult = () => null
const noopSubscribe = () => () => {}

export const AssistantDetailContext = createContext<ReturnType<typeof createAssistantDetailRegistry> | null>(null)

export function useAssistantDetail(detail: AssistantDetail | null) {
  const context = useContext(AssistantDetailContext)
  useLayoutEffect(() => {
    if (context && detail) return context.register(detail)
  }, [context, detail])
}

export function useReportAssistantPlaceResult(locationKey: string, placeId: number | undefined, status: PlaceDetailResult['status'] | null) {
  const context = useContext(AssistantDetailContext)
  useLayoutEffect(() => {
    if (context && placeId && status) return context.registerPlaceResult({ locationKey, placeId, status })
  }, [context, locationKey, placeId, status])
}

export function useAssistantPlaceResult() {
  const context = useContext(AssistantDetailContext)
  return useSyncExternalStore(context?.subscribeToPlaceResult ?? noopSubscribe, context?.readPlaceResult ?? noPlaceResult, noPlaceResult)
}

export function useRegisterAssistantPlaceActions(open: OpenPlaceAction) {
  const context = useContext(AssistantDetailContext)
  useLayoutEffect(() => context?.registerPlaceActions(open), [context, open])
}

export function useOpenAssistantPlaceAction() {
  return useContext(AssistantDetailContext)?.openPlaceAction
}

export function createAssistantDetailRegistry() {
  let current: { detail: AssistantDetail } | null = null
  let placeResult: PlaceDetailResult | null = null
  let placeActions: OpenPlaceAction | null = null
  const listeners = new Set<() => void>()
  const publish = (value: PlaceDetailResult | null) => {
    placeResult = value
    listeners.forEach(listener => listener())
  }
  return {
    register(detail: AssistantDetail) {
      const registration = { detail }
      current = registration
      return () => { if (current === registration) current = null }
    },
    read: () => current?.detail ?? null,
    registerPlaceResult(result: PlaceDetailResult) {
      publish(result)
      return () => { if (placeResult === result) publish(null) }
    },
    readPlaceResult: () => placeResult,
    registerPlaceActions(open: OpenPlaceAction) {
      placeActions = open
      return () => { if (placeActions === open) placeActions = null }
    },
    openPlaceAction: (...args: Parameters<OpenPlaceAction>) => placeActions?.(...args) ?? false,
    subscribeToPlaceResult(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
}
