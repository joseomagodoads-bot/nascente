import { useId } from "react";
import type { BorealReaction } from "./boreal";
import "./boreal-prompt.css";

interface PromptProps {
  reaction: BorealReaction;
  touch: boolean;
  onPress: () => void;
}

function Harpoon() {
  return <g transform="rotate(36) scale(1.08)">
    <path fill="#f4ffff" d="M-2 -6H2V27L0 32L-2 27Z" />
    <path fill="currentColor" d="M0 -6H2V27L0 32Z" />
    <path fill="#fff" d="M0 -33L13 -1L4 -8L7 1L0 -4L-7 1L-4 -8L-13 -1Z" />
    <path fill="currentColor" d="M0 -33L13 -1L4 -8L7 1L0 -4Z" />
    <path fill="#15506e" d="M0 -21L2 -11L0 -8L-2 -11Z" />
    <path stroke="#ffdd98" strokeWidth="2.8" d="M-5 3H5M-4 7H4M-3 17L3 15M-3 22L3 20" />
  </g>;
}

function Whirlpool() {
  return <>
    <path fill="currentColor" d="M-29 -10Q-10 -22 15 -15Q-10 -17 -22 -8Q-17 -4 -7 -4Q-26 -3 -29 -10M28 -10Q34 1 -14 5Q16 10 26 -1Q20 15 -10 11Q-23 9 -24 3Q-21 0 -5 -1Q21 -3 28 -10M19 12Q-14 24 8 29Q-14 30 -11 16Q6 18 19 12" />
    <path fill="white" d="M0 -32L13 -13L3 -17V-6L-3 -5V-17L-13 -13Z" />
  </>;
}

/** The timer and the marker use combat time, including any pause or slowdown. */
export function BorealPrompt({ reaction, touch, onPress }: PromptProps) {
  const jewel = useId();
  const { kind, stage, progress } = reaction;
  const ready = stage === "ready";
  const harpoon = kind === "harpoon";
  const sweet = ready && progress >= .6 && progress <= .88;
  const label = ready ? (harpoon ? "Fincar arpão" : "Romper vórtice")
    : stage === "perfect" ? "Perfeito!" : stage === "miss" ? "Tempo esgotado"
    : harpoon ? "Arpão fincado" : "Vórtice rompido";

  return <button type="button" className="nv-boreal-prompt" data-kind={kind} data-stage={stage}
    data-touch={touch} data-sweet={sweet} aria-label={label} aria-keyshortcuts={ready ? "J" : undefined}
    aria-disabled={!ready}
    onPointerDown={e => {
      e.stopPropagation();
      if (e.button !== 0 || !ready) return;
      e.preventDefault();
      // A second finger still works while the movement pad holds the first.
      onPress();
    }}
    onClick={e => {
      e.stopPropagation();
      if (ready && e.detail === 0) onPress();
    }}
    onContextMenu={e => e.preventDefault()}>
    <svg viewBox="-60 -60 120 120" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id={jewel} cx=".42" cy=".36" r=".65">
          <stop stopColor="currentColor" stopOpacity=".32" />
          <stop offset=".76" stopColor="#041323" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".56" />
        </radialGradient>
      </defs>
      <g className="nv-boreal-shards" fill="currentColor">
        {[0, 90, 180, 270].map(i => <g key={i} transform={`rotate(${i})`}>
          <path d="M0 -65L5 -52L0 -48L-5 -52Z" />
          <path d="M0 -64V-49L-5 -52Z" fill="white" />
          <path d="M-10 -51L-16 -59L-14 -50ZM7 -52L17 -63L13 -50Z" opacity=".72" />
        </g>)}
      </g>
      <circle r="51" fill="#031221" stroke="#bfedff" strokeWidth="1.2" />
      <circle r="38" fill={`url(#${jewel})`} stroke="currentColor" />
      <circle r="40.5" stroke="#92efff" pathLength="100" strokeDasharray=".36 1.64" />
      {ready && <>
        <circle r="46" stroke="#2c4656" strokeWidth="6" />
        <circle r="46" stroke="currentColor" strokeWidth="5" pathLength="100"
          transform={`rotate(${360 * progress - 90})`} strokeDasharray={`${100 * (1 - progress)} 100`} />
        <circle r="46" stroke="#ffbd56" strokeWidth="8" pathLength="100"
          transform="rotate(126)" strokeDasharray="28 100" />
        <g transform={`rotate(${360 * progress})`}>
          <path fill="white" stroke="#112231" strokeWidth="1.6" d="M0 -34L-6 -46L0 -57L6 -46Z" />
        </g>
      </>}
      <g className="nv-boreal-glyph">
        {stage === "miss" ? <path d="M-14 -14L14 14M14 -14L-14 14" stroke="currentColor" strokeWidth="6" />
          : ready ? (harpoon ? <Harpoon /> : <Whirlpool />)
          : <path d="M-21 0L-5 11L23 -17L-5 22Z" fill="#fff" />}
      </g>
    </svg>
    <span aria-live="assertive" aria-atomic="true">
      {ready && (!touch ? <kbd>J</kbd> : <svg viewBox="0 0 24 24" width="18" height="18" fill="none"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 10A6 6 0 1 1 15 6M8 16V8a2 2 0 0 1 4 0v4l5 1q4 1 3 5l-1 4H9l-6-6q0-4 5 0Z" />
      </svg>)}
      {label}
    </span>
  </button>;
}
