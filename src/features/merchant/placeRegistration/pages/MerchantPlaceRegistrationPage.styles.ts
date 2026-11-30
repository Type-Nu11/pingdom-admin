import styled, { css } from 'styled-components'
import NaverMap from '../../../../components/map/NaverMap'
import { typo, typography, adminColors } from '../../../../styles/theme'

const colors = adminColors

export const Layout = styled.div`
  display: flex;
  flex-direction: column;
  gap: 20px;
`

export const ScreenActions = styled.nav`
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 20px;

  button { width: auto; margin: 0; }
  button:disabled { cursor: default; opacity: 0.55; }
`

const surfacePanel = css`
  min-width: 0;
  padding: 26px 28px;
  border: 1px solid ${colors.border};
  border-radius: 8px;
  background: ${colors.surface};

  @media (max-width: 640px) { padding: 22px 20px; }
`

export const HistoryPanel = styled.section`
  ${surfacePanel}
`

export const RegistrationPanel = styled.section`
  ${surfacePanel}
`

export const PanelHeading = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 18px;

  @media (max-width: 640px) {
    flex-wrap: wrap;
    > div:first-child { flex: 1 1 100%; min-width: 0; }
  }
`

export const PanelTitle = styled.h2`
  margin: 0;
  color: ${colors.strongText};
  ${typo.headline2.bold}
`

export const PanelDescription = styled.p`
  margin: 6px 0 0;
  color: ${colors.muted};
  font-size: ${typography.label.regular.fontSize}px;
  line-height: 1.5;
`

export const HistoryTabs = styled.div`
  flex: 0 0 auto;
  display: inline-flex;
  gap: 4px;
  padding: 4px;
  border-radius: 8px;
  background: ${colors.surfaceLow};
`

export const HistoryTab = styled.button<{ $active: boolean }>`
  min-height: 30px;
  padding: 0 10px;
  border: 0;
  border-radius: 6px;
  background: ${({ $active }) => ($active ? colors.surface : 'transparent')};
  box-shadow: ${({ $active }) => ($active ? `0 1px 3px ${colors.shadow}` : 'none')};
  color: ${({ $active }) => ($active ? colors.text : colors.muted)};
  font: inherit;
  ${typo.caption.bold}
  cursor: pointer;

  &:hover:not(:disabled) { color: ${colors.primaryForeground}; }
  &:focus-visible { outline: 2px solid ${colors.primary}; outline-offset: 2px; }
`

export const ApplicationList = styled.div`
  display: flex;
  flex-direction: column;
  border-top: 1px solid ${colors.borderSoft};
  max-height: min(520px, 60vh);
  overflow-y: auto;
  scrollbar-gutter: stable;
`

export const ApplicationItem = styled.button<{ $selected: boolean }>`
  width: 100%;
  box-sizing: border-box;
  min-width: 0;
  display: block;
  padding: 16px 12px;
  border: 0;
  border-bottom: 1px solid ${colors.borderSoft};
  border-left: 3px solid transparent;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;

  ${({ $selected }) => $selected && css`
    border-left-color: ${colors.primary};
    background: ${colors.primaryTint};
  `}

  &:hover { background: ${({ $selected }) => ($selected ? colors.primaryTint : colors.surfaceLow)}; }
  &:focus-visible { outline: 2px solid ${colors.primary}; outline-offset: 2px; }
`

export const ApplicationTop = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
`

export const ApplicationName = styled.strong`
  min-width: 0;
  overflow: hidden;
  color: ${colors.text};
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
`

export const ApplicationMeta = styled.span`
  display: block;
  margin-top: 6px;
  overflow: hidden;
  color: ${colors.muted};
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
`

export const StatusBadge = styled.span<{ $tone: 'draft' | 'pending' | 'active' | 'danger' | 'neutral' }>`
  min-height: 24px;
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  padding: 0 8px;
  border: 0;
  border-radius: 6px;
  ${typo.caption.bold}

  ${({ $tone }) => $tone === 'active'
    ? css`background: ${colors.successTint}; color: ${colors.successText};`
    : $tone === 'pending'
      ? css`background: ${colors.warningTint}; color: ${colors.warningText};`
      : $tone === 'danger'
        ? css`background: ${colors.primaryTint}; color: ${colors.primaryForeground};`
        : $tone === 'draft'
          ? css`background: ${colors.draftTint}; color: ${colors.draftText};`
          : css`background: ${colors.surfaceLow}; color: ${colors.muted};`}
`

export const Empty = styled.p`
  margin: 0;
  padding: 12px 0 4px;
  color: ${colors.muted};
  font-size: ${typography.label.regular.fontSize}px;
  line-height: 1.55;
`

export const NewApplicationButton = styled.button`
  width: 100%;
  min-height: 42px;
  margin-top: 18px;
  border: 1px solid ${colors.primary};
  border-radius: 6px;
  background: ${colors.surface};
  color: ${colors.primaryForeground};
  font: inherit;
  ${typo.label.bold}
  cursor: pointer;

  &:hover { background: ${colors.primaryTint}; }
  &:focus-visible { outline: 2px solid ${colors.primary}; outline-offset: 2px; }
`

export const Section = styled.fieldset`
  display: grid;
  /* 최소 240px을 확보하되, gap 16px을 포함해 두 열까지만 배치합니다. */
  grid-template-columns: repeat(auto-fit, minmax(min(100%, max(240px, calc(50% - 8px))), 1fr));
  gap: 16px;
  min-width: 0;
  margin: 0;
  padding: 20px 0;
  border: 0;
  border-top: 1px solid ${colors.borderSoft};

  &:first-of-type { padding-top: 0; border-top: 0; }

  @media (max-width: 620px) { grid-template-columns: 1fr; }
`

export const SectionLegend = styled.legend`
  grid-column: 1 / -1;
  width: 100%;
  margin: 0 0 14px;
  padding: 0;
  color: ${colors.text};
  ${typo.body.bold}
`

export const SectionHint = styled.p`
  grid-column: 1 / -1;
  margin: -7px 0 14px;
  color: ${colors.muted};
  ${typo.caption.regular}
  line-height: 1.5;
`

export const CategoryDropdown = styled.div`
  position: relative;
  width: 100%;
  z-index: 4;
`

export const CategoryTrigger = styled.button`
  width: 100%;
  height: 42px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 12px;
  border: 1px solid ${colors.border};
  border-radius: 6px;
  background: ${colors.surface};
  color: ${colors.text};
  font: inherit;
  font-size: 14px;
  text-align: left;
  cursor: pointer;

  > span:last-child {
    color: ${colors.muted};
    font-family: 'Material Symbols Outlined';
    font-size: 20px;
    font-variation-settings: 'FILL' 0, 'wght' 500, 'GRAD' 0, 'opsz' 20;
  }

  &[aria-expanded='true'] { border-color: ${colors.primary}; box-shadow: 0 0 0 3px ${colors.primaryTint}; }
  &:hover:not(:disabled) { border-color: ${colors.primarySoft}; }
  &:focus-visible { outline: 2px solid ${colors.primary}; outline-offset: 2px; }
  &:disabled { cursor: not-allowed; background: ${colors.surfaceLow}; color: ${colors.softText}; }
`

export const CategoryMenu = styled.div`
  position: absolute;
  z-index: 12;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  max-height: 242px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px;
  overflow-y: auto;
  padding: 6px;
  border: 1px solid ${colors.border};
  border-radius: 8px;
  background: ${colors.surface};
  box-shadow: 0 14px 30px ${colors.shadow};
`

export const CategoryOption = styled.button<{ $selected: boolean }>`
  min-height: 36px;
  padding: 0 10px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: ${({ $selected }) => ($selected ? colors.primaryTint : 'transparent')};
  color: ${({ $selected }) => ($selected ? colors.primaryForeground : colors.text)};
  font: inherit;
  font-size: ${typography.label.regular.fontSize}px;
  font-weight: ${({ $selected }) => ($selected ? typography.label.bold.fontWeight : typography.label.medium.fontWeight)};
  text-align: left;
  cursor: pointer;

  &:hover,
  &:focus-visible { outline: 0; background: ${colors.primaryTint}; color: ${colors.primaryForeground}; }
`

export const PlaceSearchField = styled.div<{ $wide?: boolean }>`
  position: relative;
  z-index: 5;
  grid-column: 1 / -1;
  min-width: 0;
`

export const PlaceSearchLabel = styled.label`
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
`

export const PlaceSearchPopoverAnchor = styled.div`
  position: relative;
  min-width: 0;
`

export const PlaceSearchInputArea = styled.div<{ $expanded: boolean }>`
  position: relative;
  min-width: 0;
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) 40px;
  align-items: center;
  border: 1px solid ${colors.border};
  border-radius: ${({ $expanded }) => $expanded ? '8px 8px 0 0' : '8px'};
  background: ${colors.surface};
  &:focus-within { border-color: ${colors.primary}; box-shadow: 0 0 0 1px ${colors.primary}; }
  input {
    min-width: 0;
    height: 48px;
    padding: 0;
    border: 0;
    border-radius: 0;
    background: transparent;
    font-size: ${typography.body.regular.fontSize}px;
    &:focus { outline: none; border: 0; box-shadow: none; }
  }
`

export const PlaceSearchClearButton = styled.button`
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: ${colors.muted};
  cursor: pointer;
  span { font-family: 'Material Symbols Outlined'; font-size: 20px; }
  &:hover { background: ${colors.surfaceContainer}; }
  &:focus-visible { outline: 2px solid ${colors.primary}; }
`

export const PlaceSearchButton = styled.button`
  width: 44px;
  height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: ${colors.primaryForeground};
  cursor: pointer;

  span {
    font-family: 'Material Symbols Outlined';
    font-size: 24px;
    font-variation-settings: 'FILL' 0, 'wght' 500, 'GRAD' 0, 'opsz' 20;
  }

  &:hover:not(:disabled) { background: ${colors.primaryTint}; }
  &:disabled { cursor: not-allowed; color: ${colors.softText}; }
  &:focus-visible { outline: 2px solid ${colors.primary}; outline-offset: -3px; }
`

export const PlaceSearchHint = styled.p<{ $error?: boolean; $warning?: boolean }>`
  margin: 8px 0 0;
  color: ${({ $error, $warning }) => $error ? colors.errorText : $warning ? colors.warningText : colors.muted};
  font-size: 12px;
  line-height: 1.45;
`

export const PlaceSearchPopover = styled.div`
  position: absolute;
  z-index: 12;
  top: 100%;
  left: 0;
  right: 0;
  overflow: hidden;
  border: 1px solid ${colors.border};
  border-radius: 0 0 8px 8px;
  background: ${colors.surface};
  box-shadow: 0 8px 18px ${colors.shadow};
`

export const PlaceSearchResults = styled.div`
  max-height: min(420px, 55vh);
  overflow-y: auto;
  overscroll-behavior: contain;
`

export const PlaceSearchEmpty = styled.p<{ $error?: boolean; $warning?: boolean }>`
  margin: 0;
  padding: 18px 14px;
  font-size: ${typography.label.regular.fontSize}px;
  line-height: 1.5;
  color: ${({ $error, $warning }) => $error ? colors.errorText : $warning ? colors.warningText : colors.muted};
`

export const PlaceSearchResult = styled.button<{ $active?: boolean }>`
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 16px 18px;
  border: 0;
  background: ${({ $active }) => $active ? colors.primaryTint : colors.surface};
  color: ${colors.text};
  text-align: left;
  cursor: pointer;

  &:hover { background: ${colors.primaryTint}; }
  &:focus-visible { outline: 2px solid ${colors.primary}; outline-offset: -2px; }

  &:hover strong { color: ${colors.primaryForeground}; }
`

export const PlaceSearchResultIcon = styled.span`
  flex: 0 0 auto;
  color: ${colors.primary};
  font-family: 'Material Symbols Outlined';
  font-size: 21px;
  font-variation-settings: 'FILL' 1;
`

export const PlaceSearchResultContent = styled.div`
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 5px;
  mark { background: transparent; color: ${colors.primaryForeground}; font-weight: ${typography.label.bold.fontWeight}; }
`

export const PlaceSearchResultTop = styled.div`
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;

  strong { min-width: 0; color: ${colors.text}; ${typo.body.medium} overflow-wrap: anywhere; }
`

export const PlaceSearchResultAddress = styled.small`
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  color: ${colors.muted};
  font-size: ${typography.label.regular.fontSize}px;
  line-height: 1.4;
  overflow-wrap: anywhere;

`

export const SelectedPlaceSummary = styled.div`
  display: grid;
  gap: 8px;
  margin-top: 10px;
  padding: 12px;
  border-left: 3px solid ${colors.primary};
  background: ${colors.primaryTint};
  color: ${colors.text};

  strong { ${typo.caption.bold} }
  span { font-size: ${typography.label.regular.fontSize}px; line-height: 1.45; }
  small { color: ${colors.muted}; font-size: 12px; line-height: 1.4; }
`

export const SelectedPlaceNameField = styled.label`
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: ${colors.text};
  ${typo.caption.bold}
`

export const SelectedPlaceAddress = styled.div`
  display: grid;
  gap: 3px;
`

export const ManualEntryPrompt = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 0 20px;
  color: ${colors.muted};
  font-size: 12px;
  line-height: 1.5;
`

export const ManualEntryHeading = styled.span`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`

export const ManualEntryButton = styled.button`
  min-height: 34px;
  flex: 0 0 auto;
  padding: 0 10px;
  border: 1px solid ${colors.border};
  border-radius: 6px;
  background: ${colors.surface};
  color: ${colors.primaryForeground};
  font: inherit;
  ${typo.caption.bold}
  cursor: pointer;

  &:hover:not(:disabled) { border-color: ${colors.primarySoft}; background: ${colors.primaryTint}; }
  &:disabled { cursor: not-allowed; color: ${colors.softText}; }
  &:focus-visible { outline: 2px solid ${colors.primary}; outline-offset: 2px; }
`

export const ContactField = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
`

export const ContactFieldLabel = styled.label`
  color: ${colors.text};
  ${typo.label.bold}
`

export const SameContactCheck = styled.label`
  width: fit-content;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: ${colors.muted};
  ${typo.caption.medium}
  cursor: pointer;

  input {
    width: 16px;
    height: 16px;
    margin: 0;
    accent-color: ${colors.primary};
  }

  input:disabled { cursor: not-allowed; }
`

export const TagList = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
`

export const TagButton = styled.button<{ $selected: boolean }>`
  min-height: 34px;
  padding: 0 10px;
  border: 1px solid ${({ $selected }) => ($selected ? 'transparent' : colors.border)};
  border-radius: 6px;
  background: ${({ $selected }) => ($selected ? colors.primaryTint : colors.surface)};
  color: ${({ $selected }) => ($selected ? colors.primaryForeground : colors.muted)};
  font: inherit;
  ${typo.caption.bold}
  cursor: pointer;

  &:focus-visible { outline: 2px solid ${colors.primary}; outline-offset: 2px; }
  &:disabled { cursor: not-allowed; opacity: 0.55; }
`

export const LocationMap = styled(NaverMap)<{ $active: boolean }>`
  height: 100%;
  min-height: 0;
`

export const MapViewport = styled.div<{ $active: boolean }>`
  position: relative;
  /* Bound SDK control layers without hiding attribution inside the map. */
  isolation: isolate;
  contain: paint;
  height: ${({ $active }) => ($active ? 'clamp(360px, 46vh, 440px)' : '220px')};
  overflow: hidden;
  border-radius: 7px;
  transition: height 180ms ease;

  ${LocationMap} { min-height: 0; }
`

export const MapIdleOverlay = styled.div`
  position: absolute;
  inset: 0;
  z-index: 2;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 8px;
  background: rgba(255, 255, 255, 0.72);
  color: ${colors.muted};
  pointer-events: auto;

  span {
    width: 34px;
    height: 34px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 1px solid ${colors.border};
    border-radius: 6px;
    background: ${colors.surface};
    color: ${colors.primaryForeground};
    font-family: 'Material Symbols Outlined';
    font-size: 19px;
    font-variation-settings: 'FILL' 0, 'wght' 500, 'GRAD' 0, 'opsz' 20;
  }

  strong { ${typo.caption.bold} }
`

export const CoordinateText = styled.p`
  margin: 10px 0 0;
  color: ${colors.muted};
  font-size: 12px;
  line-height: 1.5;
`

export const RegistrationForm = styled.form`
  display: flex;
  flex-direction: column;
  gap: 18px;
`

export const FormWorkspace = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(320px, 360px);
  align-items: start;
  gap: 28px;

  @media (max-width: 980px) {
    grid-template-columns: 1fr;
  }
`

export const FormSections = styled.div`
  min-width: 0;
`

export const MapPanel = styled.aside<{ $active: boolean }>`
  position: ${({ $active }) => ($active ? 'sticky' : 'static')};
  top: 84px;
  min-width: 0;
  padding: 18px;
  border: 1px solid ${colors.border};
  border-radius: 8px;
  background: ${({ $active }) => ($active ? colors.surface : colors.surfaceLow)};
  transition: background 180ms ease;

  @media (max-width: 980px) {
    position: static;
    order: -1;
  }

  @media (max-width: 640px) {
    padding: 14px;
  }
`

export const MapHeading = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 14px;
`

export const MapTitle = styled.h3`
  margin: 0;
  color: ${colors.strongText};
  ${typo.body.bold}
`

export const MapDescription = styled.p`
  margin: 5px 0 0;
  color: ${colors.muted};
  font-size: 12px;
  line-height: 1.45;
`

export const MapStatus = styled.span<{ $hasLocation: boolean }>`
  min-height: 24px;
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  padding: 0 8px;
  border: 0;
  border-radius: 6px;
  background: ${({ $hasLocation }) => ($hasLocation ? colors.successTint : colors.primaryTint)};
  color: ${({ $hasLocation }) => ($hasLocation ? colors.successText : colors.primaryForeground)};
  ${typo.caption.bold}
`

export const CoordinateDetails = styled.details`
  margin-top: 14px;
  border-top: 1px solid ${colors.borderSoft};

  summary {
    padding: 13px 0 0;
    color: ${colors.muted};
    ${typo.caption.bold}
    cursor: pointer;
  }
`

export const CoordinateFields = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  padding-top: 12px;
`

export const ScheduleList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`

export const ScheduleRow = styled.div`
  display: grid;
  grid-template-columns: 38px minmax(168px, 1fr) auto;
  align-items: center;
  gap: 12px;
  min-height: 60px;
  padding: 8px 10px;
  border: 1px solid ${colors.border};
  border-radius: 7px;
  background: ${colors.surface};

  @media (max-width: 700px) {
    grid-template-columns: 38px minmax(0, 1fr);
    gap: 10px;
    padding: 10px;

    > :last-child { grid-column: 2 / -1; }
  }

  @media (max-width: 400px) {
    > :last-child { grid-column: 1 / -1; }
  }
`

export const DayName = styled.strong`
  color: ${colors.text};
  ${typo.label.medium}
`

export const DayStatus = styled.div`
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
`

export const DayStatusButton = styled.button<{ $selected: boolean }>`
  min-height: 32px;
  padding: 0 8px;
  border: 1px solid ${({ $selected }) => ($selected ? 'transparent' : colors.border)};
  border-radius: 6px;
  background: ${({ $selected }) => ($selected ? colors.primaryTint : colors.surface)};
  color: ${({ $selected }) => ($selected ? colors.primaryForeground : colors.muted)};
  font: inherit;
  ${typo.caption.bold}
  cursor: pointer;

  &:disabled { cursor: not-allowed; opacity: 0.55; }
`

export const ScheduleTimeControls = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  justify-self: end;
  color: ${colors.muted};
  ${typo.caption.bold}

  @media (max-width: 700px) {
    justify-self: start;
  }

  @media (max-width: 400px) {
    width: 100%;
    > div { flex: 1; min-width: 0; }
  }
`

export const ReadonlyBlock = styled.div`
  margin-bottom: 18px;
  padding: 14px;
  border-left: 3px solid ${colors.primary};
  background: ${colors.primaryTint};
  color: ${colors.text};
  font-size: ${typography.label.regular.fontSize}px;
  line-height: 1.55;

  strong { color: ${colors.primaryForeground}; }
`

export const AttachmentNotice = styled.div`
  grid-column: 1 / -1;
  width: min(100%, 440px);
  box-sizing: border-box;
  padding: 16px;
  border: 1px solid ${colors.borderSoft};
  border-radius: 6px;
  background: ${colors.surfaceLow};
  color: ${colors.muted};
  font-size: 12px;
  line-height: 1.5;
`

export const FormActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 4px;
`

export const SecondaryButton = styled.button`
  min-height: 42px;
  padding: 0 13px;
  border: 1px solid ${colors.border};
  border-radius: 6px;
  background: ${colors.surface};
  color: ${colors.muted};
  font: inherit;
  ${typo.label.bold}
  cursor: pointer;

  &:hover:not(:disabled) { border-color: ${colors.primarySoft}; color: ${colors.primaryForeground}; background: ${colors.primaryTint}; }
  &:disabled { cursor: wait; opacity: 0.65; }
  &:focus-visible { outline: 2px solid ${colors.primary}; outline-offset: 2px; }
`

export const AttachmentHeading = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 10px;

  > span {
    flex: 0 0 auto;
    color: ${colors.primaryForeground};
    font-family: 'Material Symbols Outlined';
    font-size: 20px;
    line-height: 1;
  }

  strong {
    display: block;
    color: ${colors.text};
    font-size: 14px;
  }

  p { margin: 4px 0 0; }
`

export const AttachmentPending = styled.p`
  margin: 12px 0 0;
  padding: 10px 12px;
  border-radius: 5px;
  background: ${colors.surface};
  color: ${colors.muted};
`

export const AttachmentUploader = styled.div`
  display: grid;
  grid-template-columns: 112px minmax(0, 1fr) auto;
  align-items: stretch;
  gap: 8px;
  margin-top: 14px;

  > ${SecondaryButton} { min-height: 50px; }

  @media (max-width: 400px) {
    grid-template-columns: minmax(0, 1fr) auto;

    > :first-child { grid-column: 1 / -1; }
  }
`

export const AttachmentUploadHint = styled.p`
  grid-column: 1 / -1;
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
  color: ${colors.muted};
`

export const FilePicker = styled.label<{ $hasFile: boolean; $disabled: boolean }>`
  position: relative;
  min-width: 0;
  height: 50px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 7px 11px;
  border: 1px dashed ${({ $hasFile }) => ($hasFile ? colors.primary : colors.border)};
  border-radius: 6px;
  background: ${({ $hasFile }) => ($hasFile ? colors.primaryTint : colors.surface)};
  color: ${colors.text};
  cursor: ${({ $disabled }) => ($disabled ? 'wait' : 'pointer')};

  input {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    clip-path: inset(50%);
    white-space: nowrap;
  }

  > span {
    flex: 0 0 auto;
    color: ${colors.primaryForeground};
    font-family: 'Material Symbols Outlined';
    font-size: 19px;
  }

  div { min-width: 0; }
  strong { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: ${colors.text}; font-size: 12px; }

  &:hover { border-color: ${colors.primary}; background: ${colors.primaryTint}; }
  &:focus-within { outline: 2px solid ${colors.primary}; outline-offset: 2px; }
`

export const AttachmentList = styled.ul`
  display: grid;
  gap: 8px;
  margin: 14px 0 0;
  padding: 0;
  list-style: none;

  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 12px;
    border: 1px solid ${colors.borderSoft};
    border-radius: 6px;
    background: ${colors.surface};

    @media (max-width: 640px) {
      align-items: flex-start;
      flex-direction: column;
    }
  }
`

export const AttachmentFileInfo = styled.div`
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 9px;

  > span {
    flex: 0 0 auto;
    color: ${colors.primaryForeground};
    font-family: 'Material Symbols Outlined';
    font-size: 19px;
  }

  div { min-width: 0; }
  strong, small { display: block; overflow-wrap: anywhere; white-space: normal; }
  strong { color: ${colors.text}; font-size: 12px; }
  small { margin-top: 2px; color: ${colors.muted}; font-size: ${typography.caption.regular.fontSize}px; }
`

export const AttachmentActions = styled.div`
  flex: 0 0 auto;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px;

  ${SecondaryButton} { min-height: 32px; padding: 0 9px; font-size: 12px; }

  @media (max-width: 640px) { justify-content: flex-start; }
`

export const AttachmentEmpty = styled.p`
  margin: 14px 0 0;
  padding: 11px 12px;
  border-radius: 6px;
  background: ${colors.surface};
  color: ${colors.muted};
`

export const DangerButton = styled(SecondaryButton)`
  border-color: ${colors.primarySoft};
  color: ${colors.errorText};
  &:hover:not(:disabled) { border-color: ${colors.error}; color: ${colors.errorText}; background: ${colors.errorTint}; }
`
