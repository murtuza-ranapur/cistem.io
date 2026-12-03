/**
 * The few kinds of shape an outline and a label can't describe name a renderer, which draws what's inside the
 * outline. A new one is one entry here. The outline is still drawn (so the shape can be selected and grabbed),
 * and the label still goes where its style puts it.
 */
import type { ReactNode } from 'react';
import type { Box, Shape } from '../../core/model';

export const renderers: Record<string, (shape: Shape, box: Box) => ReactNode> = {
  /** A picture, keeping its proportions inside the box. */
  image: (shape, box) => {
    const src = shape.properties?.src;
    return typeof src === 'string'
      ? <image className="ff-image" href={src} x={box.x} y={box.y} width={box.width} height={box.height} preserveAspectRatio="xMidYMid meet" />
      : <text className="ff-label ff-missing" x={box.x + box.width / 2} y={box.y + box.height / 2} textAnchor="middle">No picture</text>;
  },
};
