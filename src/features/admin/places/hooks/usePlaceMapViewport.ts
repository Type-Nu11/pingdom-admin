import { useCallback, useEffect, useMemo, useRef } from 'react'
import { isValidMapCoordinate, type MapHandle, type MapMarker } from '../../../../components/map/map.types'
import type { AdminPlaceItem } from '../types/adminPlace.types'

export function usePlaceMapViewport(places: AdminPlaceItem[], selected: AdminPlaceItem | null, refreshRevision: number) {
  const mapRef = useRef<MapHandle | null>(null)
  const mapPanelRef = useRef<HTMLElement | null>(null)
  const detailPanelRef = useRef<HTMLElement | null>(null)
  const camera = useRef('')
  const markers = useMemo<MapMarker[]>(() => places.filter(isValidMapCoordinate).map(place => ({
    id: place.id, latitude: place.latitude, longitude: place.longitude,
    label: place.name, category: place.category, categoryName: place.categoryName,
  })), [places])
  const fitBoundsKey = useMemo(() => `${refreshRevision}:` + markers
    .map(marker => `${marker.id}:${marker.latitude}:${marker.longitude}`).join('|'), [markers, refreshRevision])

  const center = useCallback((coordinate: Pick<AdminPlaceItem, 'id' | 'latitude' | 'longitude'>, force: boolean) => {
    const map = mapRef.current
    const mapPanel = mapPanelRef.current
    if (!map || !mapPanel || !isValidMapCoordinate(coordinate)) return false
    const bounds = mapPanel.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return false
    const detailBounds = detailPanelRef.current?.getBoundingClientRect()
    const covered = detailBounds ? Math.min(bounds.width, Math.max(0, detailBounds.right - bounds.left)) : 0
    const offsetX = bounds.width - covered < 240 ? 0 : covered / 2
    const key = [coordinate.id, coordinate.latitude, coordinate.longitude, bounds.width, bounds.height, offsetX].join(':')
    if (force || camera.current !== key) {
      camera.current = key
      map.relayout()
      map.moveTo(coordinate.latitude, coordinate.longitude, { offsetX })
    }
    return true
  }, [])

  const id = selected?.id
  const latitude = selected?.latitude
  const longitude = selected?.longitude
  useEffect(() => {
    if (id === undefined || latitude === undefined || longitude === undefined || !isValidMapCoordinate({ latitude, longitude })) {
      camera.current = ''
      return
    }
    let frame: number | null = null
    // Grid transitions and the inspector can resize in the same frame. Measure once.
    const schedule = () => {
      if (frame !== null) return
      frame = window.requestAnimationFrame(() => { frame = null; center({ id, latitude, longitude }, false) })
    }
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule)
    if (mapPanelRef.current) observer?.observe(mapPanelRef.current)
    if (detailPanelRef.current) observer?.observe(detailPanelRef.current)
    schedule()
    return () => {
      observer?.disconnect()
      if (frame !== null) window.cancelAnimationFrame(frame)
    }
  }, [center, id, latitude, longitude])

  return {
    mapRef, mapPanelRef, detailPanelRef, markers, fitBoundsKey,
    focusPlace: (place: AdminPlaceItem) => center(place, true),
    onReady: () => { if (selected) center(selected, true) },
  }
}
