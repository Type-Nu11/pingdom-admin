import { css } from 'styled-components'
import { adminColors as colors, radius, typo } from '../../styles/theme'

export const workspaceSpacing = {
  desktopGutter: 32,
  mobileGutter: 16,
  desktopTop: 36,
  mobileTop: 28,
  desktopBottom: 48,
  mobileBottom: 36,
  stack: 20,
  denseTop: 20,
  denseGutter: 24,
  denseMobileTop: 24,
  denseStack: 16,
  panel: 20,
  dialog: 20,
  map: 12,
} as const

const height = { compact: 34, standard: 40, large: 44 } as const
type ButtonSize = keyof typeof height
type ButtonRole = 'primary' | 'secondary' | 'danger' | 'danger-outline' | 'quiet' | 'icon'

const buttonColors: Record<ButtonRole, { background: string; text: string; border?: string; hover: string; hoverText?: string }> = {
  primary: { background: colors.primaryAction, text: colors.primaryText, hover: colors.primaryActionHover },
  secondary: { background: colors.surfaceLow, text: colors.text, hover: colors.primaryTint, hoverText: colors.primaryForeground },
  danger: { background: colors.errorAction, text: colors.primaryText, hover: colors.errorActionHover },
  'danger-outline': { background: colors.surface, text: colors.errorText, border: colors.error, hover: colors.errorTint },
  quiet: { background: 'transparent', text: colors.muted, hover: colors.primaryTint, hoverText: colors.primaryForeground },
  icon: { background: 'transparent', text: colors.muted, hover: colors.primaryTint, hoverText: colors.primaryForeground },
}

export function workspaceButton(role: ButtonRole, size: ButtonSize = 'standard') {
  const style = buttonColors[role]
  const icon = role === 'icon'
  return css`
    min-height: ${height[size]}px;
    ${icon ? css`inline-size: ${height[size]}px; flex: 0 0 auto;` : ''}
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding-inline: ${icon ? 0 : size === 'compact' ? 10 : 14}px;
    border: 1px solid ${style.border ?? 'transparent'};
    border-radius: ${radius.pill};
    background: ${style.background};
    color: ${style.text};
    font: inherit;
    ${typo.label.bold}
    cursor: pointer;

    @media (hover: hover) {
      &:hover:not(:disabled):not([aria-disabled='true']) {
        background: ${style.hover};
        color: ${style.hoverText ?? style.text};
      }
    }

    /* A filter would create a containing block and shrink stretched card hit areas on pointer-down. */
    &:active:not(:disabled):not([aria-disabled='true']) {
      background: ${style.hover};
      color: ${style.hoverText ?? style.text};
      box-shadow: inset 0 0 0 100vmax rgb(0 0 0 / 5%);
    }
    &:focus-visible { outline: 2px solid ${colors.primaryForeground}; outline-offset: 2px; }
    &:disabled, &[aria-disabled='true'] { opacity: 0.55; cursor: not-allowed; }
    &[aria-busy='true'] { cursor: wait; }
  `
}

export function containedWorkspace(maxWidth: 1100 | 1180 | 1280) {
  return css`
    width: min(${maxWidth}px, calc(100% - ${workspaceSpacing.desktopGutter * 2}px));
    margin-inline: auto;
    padding-block: ${workspaceSpacing.desktopTop}px ${workspaceSpacing.desktopBottom}px;
    @media (max-width: 720px) {
      width: min(${maxWidth}px, calc(100% - ${workspaceSpacing.mobileGutter * 2}px));
      padding-block: ${workspaceSpacing.mobileTop}px ${workspaceSpacing.mobileBottom}px;
    }
  `
}

export const workspacePageInset = css`
  padding: ${workspaceSpacing.desktopTop}px ${workspaceSpacing.desktopGutter}px ${workspaceSpacing.desktopBottom}px;
  @media (max-width: 720px) {
    padding: ${workspaceSpacing.mobileTop}px ${workspaceSpacing.mobileGutter}px ${workspaceSpacing.mobileBottom}px;
  }
`
