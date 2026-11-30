import styled from 'styled-components'
import { typo, adminColors } from '../../../../styles/theme'
import { workspaceButton } from '../../../../shared/ui/workspaceControls.styles'

const colors = adminColors

export const Warning = styled.p`
  display: flex;
  align-items: flex-start;
  gap: 9px;
  margin: 0;
  padding: 13px 14px;
  border-radius: 8px;
  background: ${colors.errorTint};
  color: ${colors.errorText};
  ${typo.label.medium}
  line-height: 1.55;

  span { flex: 0 0 auto; margin-top: 1px; font-family: 'Material Symbols Outlined'; font-size: 19px; }
`

export const CancelButton = styled.button`
  ${workspaceButton('secondary')}
`

export const ConfirmButton = styled.button`
  ${workspaceButton('danger')}
`
