import styled from 'styled-components'
import { FeedbackMessage } from '../../components/common/FeedbackMessage'
import { typo, adminColors, typography, radius } from '../../styles/theme'

export const MaterialIcon = styled.span`
  width: 1em;
  height: 1em;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  flex-shrink: 0;
  color: currentColor;
  font-family: 'Material Symbols Outlined';
  ${typo.headline1.regular}
  line-height: 1;
  font-variation-settings:
    'FILL' 0,
    'wght' 400,
    'GRAD' 0,
    'opsz' 20;
`

export const Page = styled.main`
  /* Reclaim vertical spacing on shorter screens without shrinking the form or logo. */
  --login-gap-relief: 0px;
  @supports (height: 100dvh) {
    --login-gap-relief: clamp(0px, calc(240px - 30dvh), 30px);
  }
  --login-top-inset: calc(max(12px, env(safe-area-inset-top)) + 72px);
  --login-bottom-inset: max(8px, env(safe-area-inset-bottom), calc(32px - var(--login-gap-relief)));
  min-height: 100vh;
  min-height: 100dvh;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--login-top-inset) 24px var(--login-bottom-inset);
  background:
    radial-gradient(circle at 12% 20%, ${adminColors.primaryTint}, transparent 28%),
    radial-gradient(circle at 88% 82%, ${adminColors.primaryTint}, transparent 24%),
    ${adminColors.background};
  color: ${adminColors.text};
  font-family: inherit;

  @media (max-width: 640px) {
    --login-top-inset: calc(max(12px, env(safe-area-inset-top)) + 96px);
    --login-bottom-inset: max(8px, env(safe-area-inset-bottom), calc(24px - var(--login-gap-relief)));
    padding-inline: 18px;
  }

  @media (min-width: 360px) and (max-width: 640px) and (max-height: 700px) {
    --login-top-inset: calc(max(12px, env(safe-area-inset-top)) + 84px);
  }
`

export const StartShell = styled.div`
  width: min(100%, 960px);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  /* The top lane always exists so dismissing the notice does not shift the form. */
  min-height: calc(100vh - var(--login-top-inset) - var(--login-bottom-inset));
  min-height: calc(100dvh - var(--login-top-inset) - var(--login-bottom-inset));
`

export const BrandHeader = styled.header`
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
`

export const BrandLogo = styled.img`
  width: min(320px, 82vw);
  height: auto;
  margin-top: 0;
  display: block;

  @media (max-width: 640px) {
    margin-top: max(0px, calc(12px - var(--login-gap-relief)));
  }
`

export const WelcomeHeader = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: max(8px, calc(46px - var(--login-gap-relief)));
  text-align: center;

  @media (max-width: 640px) {
    margin-top: max(8px, calc(38px - var(--login-gap-relief)));
  }
`

export const Title = styled.h1`
  margin: 0;
  color: ${adminColors.strongText};
  font-size: ${typography.title1.bold.fontSize}px;
  font-weight: ${typography.title1.bold.fontWeight};
  letter-spacing: 0;
  line-height: ${typography.title1.bold.lineHeight};
`

export const Description = styled.p`
  margin: max(6px, calc(14px - var(--login-gap-relief))) 0 0;
  color: ${adminColors.muted};
  font-size: ${typography.body.regular.fontSize}px;
  font-weight: ${typography.body.regular.fontWeight};
  line-height: ${typography.body.regular.lineHeight};
`

export const LoginPanel = styled.div`
  width: min(100%, 450px);
  margin-top: max(8px, calc(34px - var(--login-gap-relief)));
  padding: 26px;
  border: 1px solid ${adminColors.border};
  border-radius: 22px;
  background: ${adminColors.surface};
  box-shadow: 0 16px 40px ${adminColors.shadow};
`

export const RoleSwitcher = styled.div`
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 6px;
  padding: 5px;
  border-radius: 12px;
  background: ${adminColors.surfaceContainer};
`

export const RoleSwitch = styled.button<{ $active: boolean }>`
  min-height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 0;
  border-radius: 9px;
  background: ${({ $active }) => ($active ? adminColors.surface : 'transparent')};
  color: ${({ $active }) => ($active ? adminColors.text : adminColors.muted)};
  font-size: ${typography.label.bold.fontSize}px;
  font-weight: ${typography.label.bold.fontWeight};
  line-height: ${typography.label.bold.lineHeight};
  cursor: pointer;
  box-shadow: ${({ $active }) => ($active ? `0 4px 10px ${adminColors.shadow}` : 'none')};

  &:focus-visible {
    outline: 2px solid ${adminColors.primary};
    outline-offset: 2px;
  }
`

export const Form = styled.form`
  display: flex;
  flex-direction: column;
  margin-top: 28px;
`

export const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;

  & + & {
    margin-top: 18px;
  }
`

export const Label = styled.label`
  color: ${adminColors.text};
  font-size: ${typography.label.bold.fontSize}px;
  font-weight: ${typography.label.bold.fontWeight};
  line-height: ${typography.label.bold.lineHeight};
`

export const InputWrap = styled.div`
  position: relative;
  display: flex;
  align-items: center;
`

export const InputIcon = styled(MaterialIcon)`
  position: absolute;
  left: 14px;
  color: ${adminColors.muted};
  pointer-events: none;
`

export const Input = styled.input<{ $hasEndAction?: boolean }>`
  width: 100%;
  height: 52px;
  padding: 0 ${({ $hasEndAction }) => ($hasEndAction ? '48px' : '16px')} 0 44px;
  box-sizing: border-box;
  border: 1px solid ${adminColors.border};
  border-radius: 12px;
  outline: 0;
  background: ${adminColors.surfaceHighest};
  color: ${adminColors.text};
  font-size: 16px;
  transition:
    border-color 160ms ease,
    box-shadow 160ms ease,
    background 160ms ease;

  &::placeholder {
    color: ${adminColors.muted};
  }

  &:focus {
    border-color: ${adminColors.primary};
    background: ${adminColors.surface};
    box-shadow: 0 0 0 4px ${adminColors.primaryTint};
  }
`

export const PasswordToggleButton = styled.button`
  position: absolute;
  right: 6px;
  width: 40px;
  height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: ${adminColors.muted};
  cursor: pointer;

  &:hover {
    background: ${adminColors.surfaceHigh};
    color: ${adminColors.text};
  }

  &:focus-visible {
    outline: 2px solid ${adminColors.primary};
    outline-offset: 2px;
  }
`

export const ErrorMessage = styled.p`
  margin: 0;
  padding: 12px 14px;
  border: 1px solid ${adminColors.error};
  border-radius: 10px;
  background: ${adminColors.errorTint};
  color: ${adminColors.errorText};
  font-size: 14px;
  line-height: 1.4;
`

export const ErrorMessageSlot = styled.div`
  margin-top: 18px;

  &:empty {
    display: none;
  }
`

export const SubmitButton = styled.button`
  width: 100%;
  min-height: 52px;
  margin-top: 18px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: 0;
  border-radius: ${radius.pill};
  background: ${adminColors.primaryAction};
  color: ${adminColors.primaryText};
  font-size: ${typography.label.bold.fontSize}px;
  font-weight: ${typography.label.bold.fontWeight};
  line-height: ${typography.label.bold.lineHeight};
  cursor: pointer;
  box-shadow: 0 8px 18px ${adminColors.primary}33;
  transition:
    background 160ms ease,
    opacity 160ms ease,
    transform 120ms ease;

  &:hover:not(:disabled) {
    background: ${adminColors.primaryForeground};
  }

  &:active:not(:disabled) {
    transform: scale(0.985);
  }

  &:focus-visible {
    outline: 2px solid ${adminColors.primaryForeground};
    outline-offset: 3px;
  }

  &:disabled {
    cursor: default;
    opacity: 0.72;
  }
`

export const SessionNotice = styled(FeedbackMessage)`
  position: fixed;
  z-index: 10;
  inset-block-start: max(12px, env(safe-area-inset-top));
  inset-inline: 0;
  margin-inline: auto;
  width: fit-content;
  max-width: min(600px, calc(100% - 24px));
  box-sizing: border-box;
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr) 36px;
  align-items: center;
  column-gap: 4px;
  border: 1px solid ${adminColors.warningBorder};
  background: linear-gradient(${adminColors.warningTint}, ${adminColors.warningTint}), ${adminColors.surface};
  box-shadow: 0 6px 18px ${adminColors.shadow};
  padding-block: 8px;
  word-break: keep-all;
  & > span[aria-hidden] { margin-block-start: 0; text-align: center; }
  & > span:not([aria-hidden]) { text-align: center; text-wrap: balance; }
  & > button { min-inline-size: 36px; min-block-size: 36px; }
`

export const FooterText = styled.p`
  margin: max(8px, calc(28px - var(--login-gap-relief))) 0 0;
  color: ${adminColors.muted};
  ${typo.label.regular}
  line-height: ${typography.label.regular.lineHeight};
  text-align: center;
`

export const FooterLink = styled.a`
  color: ${adminColors.muted};
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 3px;
`
