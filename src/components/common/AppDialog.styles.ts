import styled from 'styled-components'
import { typo, typography, adminColors, elevation, radius } from '../../styles/theme'
import { workspaceButton, workspaceSpacing } from '../../shared/ui/workspaceControls.styles'

export const Overlay = styled.div`
  position: fixed;
  z-index: 100;
  inset: 0;
  display: grid;
  place-items: center;
  padding: ${workspaceSpacing.dialog}px;
  background: ${adminColors.overlay};
`

export const Dialog = styled.section`
  width: min(100%, 520px);
  max-height: min(720px, calc(100dvh - ${workspaceSpacing.dialog * 2}px));
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid ${adminColors.border};
  border-radius: ${radius.lg};
  background: ${adminColors.surface};
  box-shadow: ${elevation.high};
`

export const Header = styled.header`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: ${workspaceSpacing.dialog}px ${workspaceSpacing.dialog}px 0;
`

export const Heading = styled.div`
  min-width: 0;
`

export const Title = styled.h2`
  margin: 0;
  color: ${adminColors.strongText};
  ${typo.headline2.bold}
`

export const Description = styled.p`
  margin: 6px 0 0;
  overflow-wrap: anywhere;
  color: ${adminColors.muted};
  font-size: ${typography.label.regular.fontSize}px;
  line-height: 1.5;
`

export const CloseButton = styled.button`
  ${workspaceButton('icon', 'compact')}
`

export const Icon = styled.span`
  font-family: 'Material Symbols Outlined';
  font-size: 20px;
  line-height: 1;
`

export const Body = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
  overflow-wrap: anywhere;
  min-height: 0;
  overflow-y: auto;
  padding: 20px;
`

export const Footer = styled.footer`
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  min-width: 0;
  overflow-wrap: anywhere;
  justify-content: flex-end;
  gap: 8px;
  padding: 0 20px 20px;
`
