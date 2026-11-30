import styled, { css, keyframes } from 'styled-components'
import { adminColors as c, radius, semanticColors, typo } from '../../../styles/theme'

const chatAccent = semanticColors.primary.alternative
const chatHighlightBackground = c.primaryTint

const focusRing = css`
  &:focus-visible { outline: 2px solid ${c.infoText}; outline-offset: 2px; }
`
const softArrival = keyframes`
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: none; }
`

export const LauncherHint = styled.span`
  position: absolute;
  right: 0;
  bottom: calc(100% + 8px);
  visibility: hidden;
  opacity: 0;
  padding: 6px 10px;
  border: 1px solid ${c.border};
  border-radius: 8px;
  background: ${c.surface};
  color: ${c.text};
  box-shadow: 0 4px 16px #0002;
  white-space: nowrap;
  pointer-events: none;
  transform: translateY(3px);
  transition: opacity 140ms ease, transform 140ms ease;
  ${typo.label.bold}
  @media (prefers-reduced-motion: reduce) { transition: none; transform: none; }
`

export const Launcher = styled.button`
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  padding: 0;
  border: 1px solid ${c.border};
  border-radius: ${radius.pill};
  background: ${c.surface};
  color: ${c.text};
  box-shadow: 0 4px 16px #0002;
  cursor: pointer;
  @media (hover: hover) {
    &:hover { background: ${c.primaryTint}; }
  }
  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    img { transition: transform 140ms ease; }
    &:hover img { transform: scale(1.08); }
  }
  ${focusRing}
`

export const LauncherAnchor = styled.div`
  position: fixed;
  right: max(24px, env(safe-area-inset-right));
  bottom: max(24px, env(safe-area-inset-bottom));
  z-index: 60;
  ${Launcher}:focus-visible + ${LauncherHint} {
    visibility: visible;
    opacity: 1;
    transform: none;
  }
  @media (hover: hover) {
    ${Launcher}:hover + ${LauncherHint} {
      visibility: visible;
      opacity: 1;
      transform: none;
    }
  }
`

export const Dialog = styled.dialog`
  position: absolute;
  inset: auto 0 calc(100% + 10px) auto;
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  width: min(460px, calc(100vw - max(24px, env(safe-area-inset-right)) - max(12px, env(safe-area-inset-left))));
  height: 640px;
  max-height: calc(100dvh - max(24px, env(safe-area-inset-bottom)) - 58px - max(12px, env(safe-area-inset-top)));
  background: ${c.surface};
  color: ${c.text};
  border: 1px solid ${c.border};
  border-radius: 20px;
  overflow: hidden;
  box-shadow: 0 12px 40px #0003;
  grid-template-rows: auto minmax(0, 1fr) auto;
  &[open] { display: grid; }
  @media (prefers-reduced-motion: no-preference) {
    opacity: 0;
    transform: translateY(8px) scale(0.985);
    transform-origin: bottom right;
    transition: opacity 125ms ease-in, transform 125ms ease-in, display 125ms allow-discrete;
    &[open] {
      opacity: 1;
      transform: none;
      transition: opacity 220ms ease-out, transform 220ms cubic-bezier(0.2, 0.75, 0.25, 1), display 220ms allow-discrete;
      @starting-style { opacity: 0; transform: translateY(8px) scale(0.985); }
    }
  }
`

export const Header = styled.header`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px 6px 16px;
  border-bottom: 1px solid ${c.border};
  white-space: nowrap;
  img { flex: none; }
  h2 { margin: 0; ${typo.headline2.bold} }
`
export const Button = styled.button`
  min-height: 44px;
  padding: 0 10px;
  border: 1px solid ${c.border};
  border-radius: ${radius.pill};
  background: ${c.surface};
  color: ${c.text};
  ${typo.label.medium}
  cursor: pointer;
  @media (hover: hover) {
    &:not(:disabled):hover { background: ${c.primaryTint}; }
  }
  &:disabled { cursor: not-allowed; color: ${c.muted}; background: ${c.surfaceLow}; }
  ${focusRing}
`
export const IconButton = styled(Button)`
  width: 44px;
  padding: 0;
  display: inline-grid;
  place-items: center;
`
export const ChatOptions = styled.div`
  position: relative;
  z-index: 1;
  margin-inline-start: auto;
`
export const MoreButton = styled(IconButton)`
  border: 0;
  border-radius: ${radius.md};
  &[aria-expanded='true'] { background: ${c.surfaceLow}; }
`
export const OptionsPanel = styled.div`
  position: absolute;
  inset: calc(100% + 4px) 0 auto auto;
  min-width: 132px;
  padding: 4px;
  border: 1px solid ${c.border};
  border-radius: 12px;
  background: ${c.surface};
  box-shadow: 0 6px 20px #0002;
  &:not([hidden]) {
    @media (prefers-reduced-motion: no-preference) {
      animation: ${softArrival} 140ms ease-out;
    }
  }
`
export const NewChatButton = styled(Button)`
  display: flex;
  align-items: center;
  width: 100%;
  gap: 8px;
  border: 0;
  border-radius: ${radius.md};
  white-space: nowrap;
  svg { width: 16px; height: 16px; }
`

export const Transcript = styled.div`
  overflow: auto;
  padding: 20px 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  overscroll-behavior: contain;
`
export const MessageBubble = styled.div<{ $sender: 'user' | 'assistant' }>`
  align-self: ${({ $sender }) => $sender === 'user' ? 'flex-end' : 'flex-start'};
  max-width: 88%;
  padding: 10px 12px;
  border-radius: 16px;
  background: ${({ $sender }) => $sender === 'user' ? chatHighlightBackground : c.surfaceLow};
  color: ${({ $sender }) => $sender === 'user' ? c.strongText : 'inherit'};
  ${typo.label.regular}
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  p { margin: 0; }
  @media (prefers-reduced-motion: no-preference) {
    animation: ${softArrival} 180ms ease-out;
  }
`
export const ReplyBody = styled.div`
  > * + * { margin-block-start: 8px; }
  > :first-child { margin-block-start: 0; }
  > p + p { margin-block-start: 8px; }
  h3 { margin-block-end: 0; font-size: inherit; font-weight: 700; }
  ul, ol { margin-block-end: 0; padding-inline-start: 1.35em; }
  li + li { margin-block-start: 3px; }
  blockquote {
    margin-inline: 0;
    margin-block-end: 0;
    border-inline-start: 2px solid ${c.border};
    padding-inline-start: 8px;
    color: ${c.muted};
  }
  code {
    background: ${c.surfaceContainer};
    border-radius: 4px;
    padding-inline: 3px;
    font-size: 0.95em;
  }
`
export const Facts = styled.dl`
  margin: 10px 0 0;
  padding: 10px 12px;
  border: 1px solid ${c.borderSoft};
  border-radius: 12px;
  background: ${c.surfaceLow};
  div { display: flex; justify-content: space-between; gap: 10px; }
  div + div { margin-top: 6px; }
  dd { margin: 0; text-align: right; ${typo.body.bold} }
`
export const StarterSuggestions = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  button { border-color: transparent; background: ${c.surfaceLow}; }
`
export const PlaceChoices = styled.div`
  display: grid;
  gap: 8px;
  margin-top: 10px;
  button { text-align: start; padding: 8px 10px; border-radius: 12px; }
  small { display: block; color: ${c.muted}; ${typo.caption.regular} }
  @media (hover: hover) {
    button:not(:disabled):hover {
      background: ${chatHighlightBackground};
      color: ${c.strongText};
      small { color: inherit; }
    }
  }
`
const bounce = keyframes`
  0%, 65%, 100% { transform: translateY(0); }
  30% { transform: translateY(-3px); }
`
export const TypingDots = styled.span`
  display: inline-flex;
  gap: 4px;
  span {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: ${chatAccent};
    animation: ${bounce} 950ms ease infinite;
  }
  span:nth-child(2) { animation-delay: 110ms; }
  span:nth-child(3) { animation-delay: 220ms; }
  @media (prefers-reduced-motion: reduce) { span { animation: none; } }
`
export const Pending = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 24px;
  color: ${c.muted};
  ${typo.label.regular}
  @media (prefers-reduced-motion: no-preference) {
    animation: ${softArrival} 180ms ease-out;
  }
`
export const Hints = styled.p`
  display: grid;
  place-items: center;
  min-block-size: 28px;
  margin: 0;
  padding: 4px 8px;
  color: ${c.muted};
  text-align: center;
  ${typo.caption.regular}
`
export const ErrorText = styled.p`margin: 0; color: ${c.errorText}; ${typo.caption.regular}`
export const InputLabel = styled.label`
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  border: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`
export const Form = styled.form`
  padding: 10px 12px 12px;
  border-top: 1px solid ${c.border};
  display: grid;
  gap: 6px;
`
export const Composer = styled.div`
  --chat-control-size: 44px;
  --chat-line-height: 1.5em;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: 6px;
  padding: 4px;
  border: 1px solid transparent;
  border-radius: 24px;
  background: ${c.surfaceLow};
  &:focus-within { background: ${c.surfaceContainer}; }
  textarea {
    width: 100%;
    box-sizing: border-box;
    padding: calc((var(--chat-control-size) - var(--chat-line-height)) / 2) 8px;
    border: 0;
    outline: 0;
    background: transparent;
    color: ${c.text};
    ${typo.body.regular}
    line-height: var(--chat-line-height);
    resize: none;
    field-sizing: content;
    min-block-size: var(--chat-control-size);
    max-block-size: 110px;
  }
`
export const SendButton = styled(IconButton)`
  block-size: var(--chat-control-size);
  border-color: transparent;
  background: ${chatAccent};
  color: ${c.primaryText};
  @media (hover: hover) {
    &:not(:disabled):hover { background: color-mix(in srgb, ${chatAccent} 80%, ${c.primary}); }
  }
`
