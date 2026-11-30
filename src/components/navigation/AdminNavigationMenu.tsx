import { useEffect, useState } from 'react'
import { useSidebarScroll } from './useSidebarScroll'
import { readNavigationState, saveNavigationState } from './adminNavigationState'
import { useLocation, useNavigate } from 'react-router-dom'
import * as S from './AdminNavigationMenu.styles'

import { ADMIN_HOME, ADMIN_PLACES, ADMIN_NAVIGATION_GROUPS as NAVIGATION_GROUPS, PLACE_MANAGEMENT_CHILDREN } from './navigationConfig'

const isCurrentPath = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(`${path}/`)

const isPlaceManagementPath = (pathname: string) =>
  pathname === ADMIN_PLACES.path || PLACE_MANAGEMENT_CHILDREN.some((item) => isCurrentPath(pathname, item.path))

export function AdminNavigationMenu() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { navigationRef } = useSidebarScroll('admin')
  const [navigationState, setNavigationState] = useState(() => readNavigationState({
    closedGroups: NAVIGATION_GROUPS.filter(group => !(group.id === 'places'
      ? isPlaceManagementPath(pathname)
      : group.items.some(item => isCurrentPath(pathname, item.path)))).map(group => group.id),
    placeManagementOpen: isPlaceManagementPath(pathname),
  }))
  const isPlaceManagementOpen = navigationState.placeManagementOpen
  useEffect(() => { saveNavigationState(navigationState) }, [navigationState])

  const dashboardActive = isCurrentPath(pathname, ADMIN_HOME.path)
  const placeManagementActive = isPlaceManagementPath(pathname)

  return (
    <S.Navigation ref={navigationRef} aria-label="세부 관리자 메뉴">
      <S.DashboardButton
        type="button"
        $active={dashboardActive}
        aria-current={dashboardActive ? 'page' : undefined}
        onClick={() => navigate(ADMIN_HOME.path)}
      >
        <S.MaterialIcon aria-hidden="true">{ADMIN_HOME.icon}</S.MaterialIcon>
        <span>{ADMIN_HOME.label}</span>
      </S.DashboardButton>
      {NAVIGATION_GROUPS.map((group) => {
        const isGroupOpen = !navigationState.closedGroups.includes(group.id)
        const groupActive = group.id === 'places' ? placeManagementActive : group.items.some(item => isCurrentPath(pathname, item.path))
        const currentLabel = group.id === 'places'
          ? PLACE_MANAGEMENT_CHILDREN.find(item => isCurrentPath(pathname, item.path))?.label ?? ADMIN_PLACES.label
          : group.items.find(item => isCurrentPath(pathname, item.path))?.label

        return (
          <S.Group key={group.id}>
            <S.GroupTitle
              type="button"
              $active={groupActive && !isGroupOpen}
              aria-label={groupActive && !isGroupOpen ? `${group.title}, 현재 페이지 포함: ${currentLabel}` : group.title}
              title={groupActive && !isGroupOpen ? currentLabel : undefined}
              aria-expanded={isGroupOpen}
              aria-controls={`admin-navigation-group-${group.id}`}
              onClick={() => setNavigationState(current => ({ ...current, closedGroups: current.closedGroups.includes(group.id)
                ? current.closedGroups.filter(id => id !== group.id) : [...current.closedGroups, group.id] }))}
            >
              <span>{group.title}</span>
              <S.MaterialIcon aria-hidden="true">
                {isGroupOpen ? 'expand_less' : 'expand_more'}
              </S.MaterialIcon>
            </S.GroupTitle>
            <S.ItemList id={`admin-navigation-group-${group.id}`} $collapsed={!isGroupOpen}>
              {group.id === 'places' ? (
                <>
                <S.PlaceToolbar $active={placeManagementActive}>
                  <S.PlaceToolbarLink
                    type="button"
                    $active={pathname === ADMIN_PLACES.path}
                    aria-current={pathname === ADMIN_PLACES.path ? 'page' : undefined}
                    onClick={() => {
                      navigate(ADMIN_PLACES.path)
                    }}
                  >
                    <S.MaterialIcon aria-hidden="true">{ADMIN_PLACES.icon}</S.MaterialIcon>
                    <span>{ADMIN_PLACES.label}</span>
                  </S.PlaceToolbarLink>
                  <S.PlaceToolbarToggle
                    type="button"
                    aria-label={`장소 관리 하위 메뉴 ${isPlaceManagementOpen ? '접기' : '펼치기'}`}
                    aria-expanded={isPlaceManagementOpen}
                    aria-controls="place-management-submenu"
                    title={!isPlaceManagementOpen ? PLACE_MANAGEMENT_CHILDREN.find(item => isCurrentPath(pathname, item.path))?.label : undefined}
                    onClick={() => setNavigationState(current => ({ ...current, placeManagementOpen: !current.placeManagementOpen }))}
                  >
                    <S.MaterialIcon aria-hidden="true">
                      {isPlaceManagementOpen ? 'expand_less' : 'expand_more'}
                    </S.MaterialIcon>
                  </S.PlaceToolbarToggle>
                </S.PlaceToolbar>
                {isPlaceManagementOpen ? (
                  <S.ChildList id="place-management-submenu">
                    {PLACE_MANAGEMENT_CHILDREN.map((item) => {
                      const active = isCurrentPath(pathname, item.path)

                      return (
                        <S.ChildButton
                          key={item.path}
                          type="button"
                          $active={active}
                          aria-current={active ? 'page' : undefined}
                          onClick={() => {
                            navigate(item.path)
                          }}
                        >
                          <S.MaterialIcon aria-hidden="true">{item.icon}</S.MaterialIcon>
                          <span>{item.label}</span>
                        </S.ChildButton>
                      )
                    })}
                  </S.ChildList>
                ) : null}
                </>
              ) : null}
              {group.items.map((item) => {
                const active = isCurrentPath(pathname, item.path)

                return (
                  <S.ItemButton
                  key={item.path}
                  type="button"
                  $active={active}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    navigate(item.path)
                  }}
                  >
                    <S.MaterialIcon aria-hidden="true">{item.icon}</S.MaterialIcon>
                    <span>{item.label}</span>
                  </S.ItemButton>
                )
              })}
            </S.ItemList>
          </S.Group>
        )
      })}
    </S.Navigation>
  )
}
