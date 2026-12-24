/**
 * The picture a kind of component is known by, in the palette and in the band of its card: the product's own
 * logo where there is one (logos/index.ts), a two-tone drawing for a kind that is not a product, and the old
 * line icon for a product whose logo has not been added yet.
 *
 * It draws an <svg> (or an <image> for a logo), so it works in the palette's HTML and inside a card's SVG alike.
 * A drawing takes its colours from --kc, the kind's colour: .t1 is its palest tone, .t3 the colour itself.
 */
import type { ReactNode } from 'react';
import { typeDef, type Kind } from '../../domain/model';
import { LOGOS } from './logos';

const DRAWN: Record<string, ReactNode> = {
  // a window and a phone
  entry: <><rect className="t1" x="2" y="4" width="15" height="11" rx="2" /><path className="t3" d="M2 6a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v1.5H2Z" /><rect className="t3" x="13.5" y="9" width="8.5" height="12" rx="2" /><rect className="t1" x="15" y="11" width="5.5" height="7" rx=".8" /></>,
  // one in, three out
  lb: <><path className="ln" d="M9 11l8-5M9.5 12h7M9 13l8 5" /><circle className="t3" cx="6" cy="12" r="3.6" /><circle className="t2" cx="19" cy="5" r="2.6" /><circle className="t2" cx="19" cy="12" r="2.6" /><circle className="t2" cx="19" cy="19" r="2.6" /></>,
  // a gate with an arrow through it
  apigw: <><rect className="t1" x="3" y="6" width="18" height="12" rx="3" /><path className="t3" d="M7 11h6.5V8.5L18 12l-4.5 3.5V13H7Z" /></>,
  // a globe
  cdn: <><circle className="t1" cx="12" cy="12" r="9" /><path className="t3" d="M12 3c2.7 2.5 4 5.5 4 9s-1.3 6.5-4 9c-2.7-2.5-4-5.5-4-9s1.3-6.5 4-9Z" /><rect className="t2" x="3" y="11" width="18" height="2" rx="1" /></>,
  // a cube
  service: <><polygon className="t1" points="12,2.5 20.2,7.2 12,12 3.8,7.2" /><polygon className="t2" points="3.8,7.2 12,12 12,21.5 3.8,16.8" /><polygon className="t3" points="12,12 20.2,7.2 20.2,16.8 12,21.5" /></>,
  // a box with a header, and something in it
  environment: <><rect className="t1" x="3" y="4" width="18" height="16" rx="3" /><path className="t3" d="M3 7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v2H3Z" /><rect className="t2" x="7" y="12" width="10" height="5" rx="1.2" /></>,
};

interface Props { kind: Kind | 'environment'; x?: number; y?: number; size?: number }

export function KindArt({ kind, x, y, size = 24 }: Props) {
  const logo = LOGOS[kind];
  if (logo) return <image className="art-logo" href={logo} x={x} y={y} width={size} height={size} preserveAspectRatio="xMidYMid meet" />;
  const drawn = DRAWN[kind];
  if (drawn) return <svg className="art" viewBox="0 0 24 24" x={x} y={y} width={size} height={size} aria-hidden="true">{drawn}</svg>;
  return <use href={'#' + typeDef(kind as Kind).icon} className="glyph" x={x} y={y} width={size} height={size} />;
}

/** The same, on its own in HTML (the palette): a logo is an <img>, anything else an <svg>. */
export function KindArtIcon({ kind, size = 20 }: { kind: Kind | 'environment'; size?: number }) {
  const logo = LOGOS[kind];
  if (logo) return <img className="art-logo" src={logo} width={size} height={size} alt="" />;
  if (DRAWN[kind]) return <KindArt kind={kind} size={size} />;
  return <svg className="art-line" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><use href={'#' + typeDef(kind as Kind).icon} /></svg>;
}
