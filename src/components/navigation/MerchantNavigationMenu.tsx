import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import * as S from './MerchantNavigationMenu.styles'
import { useSidebarScroll } from './useSidebarScroll'

import { MERCHANT_HOME, MERCHANT_NAVIGATION_GROUPS as NAVIGATION_GROUPS } from './navigationConfig'

const isCurrentPath = (pathname: string, path: string) =>
  path === MERCHANT_HOME.path ? pathname === path : pathname === path || pathname.startsWith(`${path}/`)

const getActiveNavigationPath = (pathname: string) =>
  NAVIGATION_GROUPS.flatMap((group) => group.items)
    .filter((item) => isCurrentPath(pathname, item.path))
    .sort((first, second) => second.path.length - first.path.length)[0]?.path

export function MerchantNavigationMenu() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { navigationRef, sessionKey } = useSidebarScroll('merchant')
  const activeItemRef = useRef<HTMLButtonElement>(null)
  const activeNavigationPath = getActiveNavigationPath(pathname)
  const previousNavigation = useRef({ sessionKey, pathname })

  useEffect(() => {
    const previous = previousNavigation.current
    previousNavigation.current = { sessionKey, pathname }
    // Login/deep-link entry starts at the top; reveal the active item only on later navigation.
    if (previous.sessionKey === sessionKey && previous.pathname !== pathname) {
      activeItemRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }, [pathname, sessionKey])

  const storeActive = isCurrentPath(pathname, MERCHANT_HOME.path)

  return (
    <S.Navigation ref={navigationRef} aria-label="세부 상점주 메뉴">
      <S.StoreButton
        type="button"
        $active={storeActive}
        aria-current={storeActive ? 'page' : undefined}
        ref={storeActive ? activeItemRef : undefined}
        onClick={() => navigate(MERCHANT_HOME.path)}
      >
        <S.MaterialIcon aria-hidden="true">{MERCHANT_HOME.icon}</S.MaterialIcon>
        <span>{MERCHANT_HOME.label}</span>
      </S.StoreButton>
      {NAVIGATION_GROUPS.map((group) => (
        <S.Group key={group.title}>
          <S.GroupTitle>{group.title}</S.GroupTitle>
          <S.ItemList>
            {group.items.map((item) => {
              const active = activeNavigationPath === item.path

              return (
                <S.ItemButton
                  key={item.path}
                  ref={active ? activeItemRef : undefined}
                  type="button"
                  $active={active}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => navigate(item.path)}
                >
                  <S.MaterialIcon aria-hidden="true">{item.icon}</S.MaterialIcon>
                  <span>{item.label}</span>
                </S.ItemButton>
              )
            })}
          </S.ItemList>
        </S.Group>
      ))}
    </S.Navigation>
  )
}
