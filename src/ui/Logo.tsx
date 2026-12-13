/**
 * The cistem.dev mark: three arcs, a rising moon, and two peaks that make an M.
 *
 * It is drawn here, not loaded as a picture, so its colours can follow the theme: plum and coral on a light
 * surface, one shade of white on a dark one (Logo.css). The same drawing is in public/logo.svg for use elsewhere.
 *
 *   - `bold`: for small sizes (a header, a chip). The arcs are thin lines; drawn small they fade, so they thicken.
 *   - `onDark`: it sits on a surface that is always dark (the home page), whatever the theme.
 */
import { useId } from 'react';

/** The inner radius of each arc: as drawn, and bolder for small sizes. */
const ARCS = { drawn: [147, 127, 107], bold: [143, 123, 103] };

export function Logo({ bold = false, onDark = false, className = '' }: { bold?: boolean; onDark?: boolean; className?: string }) {
  // every mark on the page needs its own names for its gradients
  const id = useId().replace(/:/g, ''), ref = (name: string) => `url(#${id}${name})`;
  const [a, b, c] = bold ? ARCS.bold : ARCS.drawn;
  return (
    <svg className={`logo-mark${onDark ? ' on-dark' : ''} ${className}`} viewBox="96 104 320 296" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={id + 'arcs'} x1="96" y1="104" x2="416" y2="320" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="#3B0B3E" /><stop offset="45%" stopColor="#8B2486" /><stop offset="100%" stopColor="#BA63DE" /></linearGradient>
        <linearGradient id={id + 'moon'} x1="175" y1="305" x2="325" y2="180" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="#F79489" /><stop offset="50%" stopColor="#D95B96" /><stop offset="100%" stopColor="#9B4DBA" /></linearGradient>
        <linearGradient id={id + 'dark'} x1="98" y1="400" x2="220" y2="265" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="#38083B" /><stop offset="100%" stopColor="#5E1463" /></linearGradient>
        <linearGradient id={id + 'light'} x1="200" y1="265" x2="395" y2="400" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="#6E1973" /><stop offset="100%" stopColor="#872285" /></linearGradient>
        <linearGradient id={id + 'mid'} x1="250" y1="340" x2="310" y2="280" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="#4A0D4E" /><stop offset="100%" stopColor="#69176E" /></linearGradient>
        {/* the gap between the moon and the peaks: cut out of the moon, so whatever is behind shows through */}
        <mask id={id + 'cut'}><rect x="0" y="0" width="512" height="512" fill="white" /><path d="M 98 400 L 200 265 L 263 348 L 311 285 L 398 400 Z" fill="black" stroke="black" strokeWidth="24" strokeLinejoin="miter" strokeMiterlimit="10" /></mask>
      </defs>
      <g className="lm-arcs" fill={ref('arcs')}>
        <path d={`M 134.1 344.2 A 152 152 0 1 1 377.9 344.2 A ${a} ${a} 0 1 0 134.1 344.2 Z`} />
        <path d={`M 150.2 332.2 A 132 132 0 1 1 361.8 332.2 A ${b} ${b} 0 1 0 150.2 332.2 Z`} />
        <path d={`M 166.2 320.1 A 112 112 0 1 1 345.8 320.1 A ${c} ${c} 0 1 0 166.2 320.1 Z`} />
      </g>
      <circle className="lm-moon" cx="256" cy="260" r="82" fill={ref('moon')} mask={ref('cut')} />
      <polygon className="lm-mid" points="311,285 311,346 286,379 263,348" fill={ref('mid')} />
      <polygon className="lm-lit" points="311,285 398,400 344,400 311,346" fill={ref('light')} />
      <polygon className="lm-crease" points="263,348 273,335 304,376 293,388" fill="#320636" opacity="0.45" />
      <polygon className="lm-shade" points="200,265 200,326 144,400 98,400" fill={ref('dark')} />
      <polygon className="lm-lit" points="200,265 302,400 256,400 200,326" fill={ref('light')} />
    </svg>
  );
}
