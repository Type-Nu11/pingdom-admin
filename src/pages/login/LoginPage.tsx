import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { type LoginMode } from '../../api/authApi'
import { useAuth } from '../../hooks/useAuth'
import { useLogin } from '../../hooks/useLogin'
import { clearStoredAuth, dismissAuthSessionNotice, getAuthSessionNotice } from '../../utils/authStorage'
import { consumeLoginReturn, readLoginReturn } from '../../utils/authReturn'
import * as S from './LoginPage.styles'

const ROLE_OPTIONS: Array<{
  mode: LoginMode
  icon: string
  title: string
}> = [
  {
    mode: 'admin',
    icon: 'admin_panel_settings',
    title: '관리자',
  },
  {
    mode: 'merchant',
    icon: 'storefront',
    title: '상점주',
  },
]

function LoginPage() {
  const navigate = useNavigate()
  const { clearAuth, isAuthenticated, isAuthReady, user } = useAuth()
  const [selectedMode, setSelectedMode] = useState<LoginMode>(() => {
    const role = readLoginReturn()?.role
    return role === 'MERCHANT_OWNER' || role === 'USER' ? 'merchant' : 'admin'
  })
  const [showPassword, setShowPassword] = useState(false)
  const [isRedirecting, setIsRedirecting] = useState(false)
  const [sessionNotice, setSessionNotice] = useState(getAuthSessionNotice)
  const usernameInputRef = useRef<HTMLInputElement>(null)
  const passwordInputRef = useRef<HTMLInputElement>(null)
  const destinationRef = useRef<string | null>(null)
  const activeMode = selectedMode
  const {
    username,
    setUsername,
    password,
    setPassword,
    isLoading,
    isError,
    errorMessage,
    handleLogin,
  } = useLogin(activeMode)
  const isSubmitting = isLoading || isRedirecting

  useEffect(() => {
    if (!isAuthReady || !isAuthenticated || !user) return
    if (user.role === 'ADMIN' || user.role === 'MERCHANT_OWNER' || user.role === 'USER') {
      destinationRef.current ??= consumeLoginReturn(user)
      navigate(destinationRef.current, { replace: true })
    } else {
      clearAuth()
    }
  }, [clearAuth, isAuthReady, isAuthenticated, navigate, user])

  const selectMode = (mode: LoginMode) => {
    if (mode === selectedMode) return
    dismissAuthSessionNotice()
    setSessionNotice('')
    if (isAuthenticated) {
      clearStoredAuth(undefined, 'logout')
    }

    setShowPassword(false)
    setSelectedMode(mode)
  }

  return (
    <S.Page>
      {sessionNotice ? <S.SessionNotice tone="warning" onDismiss={() => {
        // Hide the banner without losing the destination saved for the next login.
        setSessionNotice('')
        usernameInputRef.current?.focus({ preventScroll: true })
      }}>{sessionNotice}</S.SessionNotice> : null}
      <S.StartShell>
        <S.BrandHeader>
          <S.BrandLogo src={`${import.meta.env.BASE_URL}pingdom-logo.png`} alt="PingDom" />
        </S.BrandHeader>

        <S.WelcomeHeader>
          <S.Title>{activeMode === 'admin' ? '관리자 로그인' : '상점주 로그인'}</S.Title>
          <S.Description>
            {`${activeMode === 'admin' ? '관리자' : '상점주'} 계정으로 안전하게 로그인하세요.`}
          </S.Description>
        </S.WelcomeHeader>

        <S.LoginPanel>
          <S.RoleSwitcher aria-label="로그인 역할 전환">
            {ROLE_OPTIONS.map((role) => (
              <S.RoleSwitch
                key={role.mode}
                type="button"
                $active={activeMode === role.mode}
                onClick={() => selectMode(role.mode)}
              >
                <S.MaterialIcon aria-hidden="true">{role.icon}</S.MaterialIcon>
                {role.title}
              </S.RoleSwitch>
            ))}
          </S.RoleSwitcher>
          <S.Form
            onKeyDownCapture={(event) => {
              if (event.key !== 'Enter' || event.nativeEvent.isComposing) {
                return
              }

              event.preventDefault()

              if (!isSubmitting) {
                event.currentTarget.requestSubmit()
              }
            }}
            onSubmit={async (event) => {
              event.preventDefault()

              if (isSubmitting) {
                return
              }

              const result = await handleLogin()

              if (result === 'success') {
                setIsRedirecting(true)
                return
              }

              if (result === 'username-required') {
                usernameInputRef.current?.focus()
                return
              }

              if (result === 'password-required' || result === 'credential-error') {
                passwordInputRef.current?.focus()
              }
            }}
          >
            <S.Field>
              <S.Label htmlFor="username">
                {activeMode === 'admin' ? '관리자 아이디' : '상점주 아이디'}
              </S.Label>
              <S.InputWrap>
                <S.InputIcon aria-hidden="true">person</S.InputIcon>
                <S.Input
                  id="username"
                  ref={usernameInputRef}
                  type="text"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  autoComplete="username"
                  placeholder="아이디를 입력해주세요"
                />
              </S.InputWrap>
            </S.Field>

            <S.Field>
              <S.Label htmlFor="password">비밀번호</S.Label>
              <S.InputWrap>
                <S.InputIcon aria-hidden="true">key</S.InputIcon>
                <S.Input
                  id="password"
                  ref={passwordInputRef}
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  placeholder="비밀번호를 입력해주세요"
                  $hasEndAction
                />
                <S.PasswordToggleButton
                  type="button"
                  aria-label={showPassword ? '비밀번호 숨기기' : '비밀번호 보기'}
                  aria-pressed={showPassword}
                  title={showPassword ? '비밀번호 숨기기' : '비밀번호 보기'}
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  <S.MaterialIcon aria-hidden="true">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </S.MaterialIcon>
                </S.PasswordToggleButton>
              </S.InputWrap>
            </S.Field>

            <S.ErrorMessageSlot aria-live="polite">
              {isError && errorMessage ? (
                <S.ErrorMessage role="alert">{errorMessage}</S.ErrorMessage>
              ) : null}
            </S.ErrorMessageSlot>

            <S.SubmitButton type="submit" disabled={isSubmitting}>
              <span>
                {isRedirecting
                  ? '로그인 정보를 불러오는 중...'
                  : isLoading
                    ? '로그인 중...'
                    : '로그인'}
              </span>
            </S.SubmitButton>
          </S.Form>
        </S.LoginPanel>

        <S.FooterText>
          도움이 필요하신가요?{' '}
          <S.FooterLink
            href="https://mail.google.com/mail/?view=cm&fs=1&to=azunox9%40gmail.com"
            target="_blank"
            rel="noopener noreferrer"
          >
            고객센터에 문의하기
          </S.FooterLink>
        </S.FooterText>
      </S.StartShell>
    </S.Page>
  )
}

export default LoginPage
