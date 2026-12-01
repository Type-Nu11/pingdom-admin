import styled from 'styled-components'
import { typo, adminColors, radius } from '../../../styles/theme'
import { workspaceButton, workspacePageInset, workspaceSpacing } from '../workspaceControls.styles'

const neutral = adminColors

export const Content = styled.main`
  min-height: 0;
  flex: 1;
  overflow-y: auto;
  ${workspacePageInset}
  background: ${neutral.background};

`

export const PageStack = styled.div`
  width: min(1280px, 100%);
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: ${workspaceSpacing.stack}px;
`

export const PageHeader = styled.header`
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;

  > div:first-child {
    min-width: 0;
    flex: 1 1 420px;
  }

  @media (max-width: 720px) {
    flex-direction: column;
    align-items: stretch;

    > div:first-child {
      flex: initial;
    }
  }
`

export const Eyebrow = styled.p`
  margin: 0 0 6px;
  color: ${neutral.primaryForeground};
  ${typo.caption.bold}
`

export const PageTitle = styled.h1`
  margin: 0;
  color: ${neutral.strongText};
  ${typo.title1.bold}
`

export const PageDescription = styled.p`
  max-width: 760px;
  margin: 10px 0 0;
  color: ${neutral.muted};
  font-size: 14px;
  line-height: 1.3;
`

export const QuerySummary = styled(PageDescription)`
  max-width: none;
  overflow-wrap: anywhere;
`

export const HeaderActions = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  flex-shrink: 0;
  max-width: 100%;
  padding-bottom: 1px;

  @media (max-width: 720px) {
    width: 100%;
    justify-content: flex-start;
  }
`

export const HeaderButton = styled.button`
  ${workspaceButton('secondary')}
`

export const Notice = styled.p<{ $variant?: 'error' | 'success' }>`
  margin: 0;
  padding: 12px 14px;
  border: 0;
  border-radius: 8px;
  background: ${({ $variant }) =>
    $variant === 'success' ? neutral.successTint : neutral.errorTint};
  color: ${({ $variant }) =>
    $variant === 'success' ? neutral.successText : neutral.errorText};
  ${typo.label.bold}
`

export const Workspace = styled.div`
  min-height: 360px;
  display: grid;
  grid-template-columns: minmax(340px, 0.95fr) minmax(0, 1.35fr);
  gap: 16px;

  @media (max-width: 1080px) {
    grid-template-columns: 1fr;
  }
`

export const Panel = styled.section`
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 0;
  border-radius: ${radius.md};
  background: ${neutral.surfaceLow};
`

export const PanelHeader = styled.header`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  min-height: 58px;
  padding: 12px 16px;
  border-bottom: 1px solid ${neutral.border};
`

export const PanelTitle = styled.h2`
  margin: 0;
  color: ${neutral.strongText};
  ${typo.body.bold}
`

export const PanelDescription = styled.p`
  margin: 4px 0 0;
  color: ${neutral.muted};
  font-size: 12px;
  line-height: 1.3;
`

export const PanelCount = styled.span`
  flex-shrink: 0;
  color: ${neutral.primaryForeground};
  ${typo.label.bold}
`

export const ScrollArea = styled.div`
  min-height: 0;
  flex: 1;
  overflow-y: auto;
  padding: 12px 14px;
`

export const CompareBody = styled.div`
  min-height: 0;
  flex: 1;
  overflow-y: auto;
  padding: 16px;
`

export const DetailNotice = styled.div`
  display: flex;
  gap: 10px;
  padding: 12px;
  border: 0;
  border-radius: 8px;
  background: ${neutral.warningTint};
  color: ${neutral.warningText};
  font-size: 12px;
  line-height: 1.3;

  strong {
    display: block;
    margin-bottom: 2px;
    font-weight: 700;
  }
`

export const PlaceCardTitle = styled.h3`
  min-width: 0;
  margin: 4px 0 0;
  color: ${neutral.strongText};
  ${typo.body.bold}
  overflow-wrap: anywhere;
  white-space: normal;
`

export const MetaRow = styled.div`
  display: grid;
  grid-template-columns: 76px minmax(0, 1fr);
  gap: 8px;
  align-items: start;

  dt {
    color: ${neutral.softText};
    ${typo.caption.bold}
  }

  dd {
    min-width: 0;
    margin: 0;
    color: ${neutral.text};
    font-size: 12px;
    line-height: 1.3;
    overflow-wrap: anywhere;
    white-space: normal;
  }
`

export const PrimaryButton = styled.button`
  ${workspaceButton('primary')}
  flex-shrink: 0;
`

export const SecondaryButton = styled.button`
  ${workspaceButton('secondary')}
`

export const EmptyState = styled.div`
  display: flex;
  min-height: 128px;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 8px;
  padding: 24px;
  color: ${neutral.muted};
  text-align: center;

  strong {
    color: ${neutral.strongText};
    font-size: 14px;
  }

  p {
    margin: 0;
    font-size: 12px;
    line-height: 1.3;
  }
`

export const EmptyStateCard = styled(EmptyState)`
  min-height: 220px;
  border: 0;
  border-radius: ${radius.md};
  background: ${neutral.surfaceLow};
`

export const ModalOverlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: ${neutral.overlay};
  backdrop-filter: blur(3px);
`

export const Modal = styled.section`
  width: min(540px, 100%);
  max-height: min(760px, 92vh);
  display: flex;
  overflow: hidden;
  flex-direction: column;
  border: 1px solid ${neutral.border};
  border-radius: 8px;
  background: ${neutral.surface};
  box-shadow: 0 24px 70px ${neutral.strongShadow};
`

export const ModalHeader = styled.header`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 18px;
  border-bottom: 1px solid ${neutral.border};
`

export const ModalTitle = styled.h2`
  margin: 0;
  color: ${neutral.strongText};
  ${typo.headline2.bold}
`

export const ModalCloseButton = styled.button`
  ${workspaceButton('icon', 'compact')}
`

export const ModalBody = styled.div`
  overflow-y: auto;
  padding: 18px;
`

export const ModalWarning = styled.div`
  display: flex;
  gap: 10px;
  padding: 13px;
  border: 1px solid ${neutral.warning};
  border-radius: 8px;
  background: ${neutral.warningTint};
  color: ${neutral.warningText};
  font-size: 12px;
  line-height: 1.3;
`

export const ModalSummaryItem = styled.div`
  min-width: 0;
  padding: 12px;
  border: 0;
  border-radius: 8px;
  background: ${neutral.surfaceLow};

  dt {
    color: ${neutral.muted};
    ${typo.caption.bold}
  }

  dd {
    min-width: 0;
    margin: 4px 0 0;
    color: ${neutral.strongText};
    ${typo.label.bold}
    overflow-wrap: anywhere;
    white-space: normal;
  }
`

export const ModalFooter = styled.footer`
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 18px;
  border-top: 1px solid ${neutral.border};
  background: ${neutral.surfaceLow};
`
