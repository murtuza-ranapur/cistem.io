/**
 * The few kinds of shape an outline and a label can't describe name a renderer, which draws what's inside the
 * outline. A new one is one entry here. The outline is still drawn (so the shape can be selected and grabbed).
 */
import type { ReactNode } from 'react';
import type { Box, ConnectorShape, Point, Shape, Size } from '../../core/model';
import type { Run, Sides } from './route';
import { classBox } from '../class/classBox';
import { componentCard } from '../system/Card';
import { environmentFrame } from '../system/Environment';
import { callLine } from '../system/Connection';

export interface Renderer {
  /** What is drawn inside the outline. */
  draw(shape: Shape, box: Box): ReactNode;
  /** How much room that takes. Without it the shape is as big as its label needs. */
  size?(shape: Shape): Size;
  /** It writes the shape's label itself (a class's name in its header), so the usual label is left out. */
  writesLabel?: boolean;
  /**
   * It paints the shape's body itself (a component's card): the outline is not painted, only kept, unseen, to be
   * pressed and measured by.
   */
  paintsBody?: boolean;
}

/** What a line's renderer is given: the line as the screen has routed it. */
export interface DrawnLine {
  /** The points it passes through, how it runs between them, and the side of its shape each end is on. */
  points: Point[]; run: Run; sides?: Sides;
  /** Its path, the point halfway along it, and how long it is. */
  d: string; middle: Point; length: number;
}
/**
 * A kind of line that is not drawn like any line (a system's call: red when what it calls is overloaded, dashed
 * where it crosses an environment) names a renderer too. The screen still says where the line runs.
 */
export interface LineRenderer { draw(line: ConnectorShape, drawn: DrawnLine): ReactNode }

export const renderers: Record<string, Renderer> = {
  /** A picture, keeping its proportions inside the box. */
  image: {
    draw: (shape, box) => {
      const src = shape.properties?.src;
      return typeof src === 'string'
        ? <image className="ff-image" href={src} x={box.x} y={box.y} width={box.width} height={box.height} preserveAspectRatio="xMidYMid meet" />
        : <text className="ff-label ff-missing" x={box.x + box.width / 2} y={box.y + box.height / 2} textAnchor="middle">No picture</text>;
    },
  },
  /** A class: its name, then its fields, then its methods. */
  class: classBox,
  /** A component of a system: its card. */
  component: componentCard,
  /** An environment of a system: its frame. */
  environment: environmentFrame,
};

export const lineRenderers: Record<string, LineRenderer> = {
  /** One component calling another, on a system canvas. */
  call: callLine,
};
