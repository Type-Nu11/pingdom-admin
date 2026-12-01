import styled, { css } from 'styled-components'
import { typo, adminColors, radius } from '../../../../styles/theme'
import { EmptyStateCard } from '../../../../shared/ui/admin/AdminReviewWorkspace.styles'

const neutral = adminColors

export const GroupList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`

export const GroupButton = styled.button<{ $selected?: boolean }>`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 13px;
  border: 0;
  border-radius: ${radius.md};
  background: ${({ $selected }) =>
    $selected ? neutral.primaryTint : neutral.surfaceLow};
  color: ${neutral.text};
  text-align: left;
  cursor: pointer;
  transition:
    background 160ms ease,
    box-shadow 160ms ease;

  &:hover {
    background: ${neutral.primaryTint};
  }

  &:focus-visible {
    outline: 2px solid ${neutral.primary};
    outline-offset: 2px;
  }

  ${({ $selected }) =>
    $selected &&
    css`
      box-shadow: 0 0 0 2px ${neutral.primary};
    `}
`

export const GroupTopLine = styled.span`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`

export const GroupLabel = styled.strong`
  color: ${neutral.strongText};
  ${typo.label.bold}
`

export const GroupCount = styled.span`
  color: ${neutral.primaryForeground};
  ${typo.caption.bold}
  white-space: nowrap;
`

export const GroupReasons = styled.span`
  overflow: hidden;
  color: ${neutral.muted};
  font-size: 12px;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
`

export const ComparisonGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-top: 14px;

  @media (max-width: 720px) {
    grid-template-columns: 1fr;
  }
`

export const PlaceCard = styled.article<{ $variant: 'target' | 'source' }>`
  min-width: 0;
  padding: 14px;
  border: 0;
  border-radius: 8px;
  background: ${({ $variant }) =>
    $variant === 'target' ? neutral.primaryTint : neutral.surfaceLow};
`

export const PlaceCardHeader = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
`

export const PlaceCardLabel = styled.p`
  margin: 0;
  color: ${neutral.muted};
  ${typo.caption.bold}
`

export const StatusTag = styled.span<{ $variant?: 'target' | 'source' | 'warning' }>`
  flex-shrink: 0;
  padding: 4px 7px;
  border: 1px solid
    ${({ $variant }) =>
      $variant === 'target'
        ? neutral.primarySoft
        : $variant === 'warning'
          ? 'transparent'
          : neutral.borderDark};
  border-radius: ${radius.pill};
  background: ${({ $variant }) =>
    $variant === 'target'
      ? neutral.surface
      : $variant === 'warning'
        ? neutral.warningTint
        : neutral.surface};
  color: ${({ $variant }) =>
    $variant === 'target'
      ? neutral.primaryForeground
      : $variant === 'warning'
        ? neutral.warningText
        : neutral.muted};
  ${typo.caption.bold}
  white-space: nowrap;
`

export const MetaList = styled.dl`
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
`

export const CandidateSection = styled.section`
  margin-top: 18px;
`

export const SectionTitle = styled.h3`
  margin: 0 0 9px;
  color: ${neutral.strongText};
  ${typo.label.bold}
`

export const CandidateList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`

export const CandidateButton = styled.button<{ $selected?: boolean }>`
  width: 100%;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
  padding: 11px 12px;
  border: 0;
  border-radius: ${radius.md};
  background: ${({ $selected }) =>
    $selected ? neutral.primaryTint : neutral.surfaceLow};
  color: ${neutral.text};
  text-align: left;
  cursor: pointer;

  &:hover {
    background: ${neutral.primaryTint};
  }

  ${({ $selected }) =>
    $selected &&
    css`
      box-shadow: 0 0 0 2px ${neutral.primary};
    `}
`

export const CandidateName = styled.span`
  display: block;
  overflow: hidden;
  color: ${neutral.strongText};
  ${typo.label.bold}
  text-overflow: ellipsis;
  white-space: nowrap;
`

export const CandidateMeta = styled.span`
  display: block;
  overflow: hidden;
  margin-top: 3px;
  color: ${neutral.muted};
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
`

export const CandidateDistance = styled.span`
  color: ${neutral.muted};
  ${typo.caption.bold}
  white-space: nowrap;
`

export const ActionBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid ${neutral.border};

  @media (max-width: 620px) {
    align-items: stretch;
    flex-direction: column;
  }
`

export const ActionHint = styled.p`
  margin: 0;
  color: ${neutral.muted};
  font-size: 12px;
  line-height: 1.3;
`

export const EmptyStateActions = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
`

export const SelectionPrompt = styled(EmptyStateCard)`
  min-height: 280px;
`

export const HistoryPanel = styled.section`
  border: 0;
  border-radius: ${radius.md};
  background: ${neutral.surfaceLow};
`

export const HistoryList = styled.div`
  display: flex;
  flex-direction: column;
  padding: 0 16px 16px;
`

export const HistoryItem = styled.article`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 16px;
  align-items: center;
  padding: 14px 0;
  border-top: 1px solid ${neutral.borderSoft};

  @media (max-width: 720px) {
    grid-template-columns: 1fr;
  }
`

export const HistoryTitle = styled.strong`
  display: block;
  color: ${neutral.strongText};
  ${typo.label.bold}
`

export const HistoryMeta = styled.p`
  margin: 5px 0 0;
  color: ${neutral.muted};
  font-size: 12px;
  line-height: 1.3;
`

export const HistoryActions = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
`

export const ModalSummary = styled.dl`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin: 16px 0 0;

  @media (max-width: 520px) {
    grid-template-columns: 1fr;
  }
`
