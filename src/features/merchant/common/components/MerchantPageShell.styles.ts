import styled from 'styled-components'
import { typo, adminColors } from '../../../../styles/theme'
import { containedWorkspace, workspaceSpacing } from '../../../../shared/ui/workspaceControls.styles'

export const Page = styled.main`
  min-height: calc(100vh - 64px);
  padding: 0;
  background: transparent;
`

export const Content = styled.div`
  ${containedWorkspace(1100)}
`

export const Header = styled.section`
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 32px;
  margin-bottom: ${workspaceSpacing.stack}px;

  @media (max-width: 640px) {
    align-items: flex-start;
    flex-direction: column;
    gap: 12px;
    margin-bottom: ${workspaceSpacing.stack}px;
  }
`

export const Eyebrow = styled.p`
  margin: 0 0 8px;
  color: ${adminColors.primaryForeground};
  ${typo.label.bold}
`

export const Title = styled.h1`
  margin: 0 0 6px;
  color: ${adminColors.strongText};
  ${typo.title1.bold}
`

export const Description = styled.p`
  margin: 0;
  color: ${adminColors.muted};
  ${typo.body.regular}
`
