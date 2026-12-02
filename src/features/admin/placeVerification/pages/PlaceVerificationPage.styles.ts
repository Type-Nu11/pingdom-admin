import styled from 'styled-components'

export const PlaceLookupRow = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 16px 24px;
  min-width: 0;
  > div { min-width: 0; }
  > button {
    align-self: start;
    margin-top: 22px;
  }
  @media (max-width: 640px) {
    grid-template-columns: minmax(0, 1fr);
    > button { justify-self: end; margin-top: 0; }
  }
`
