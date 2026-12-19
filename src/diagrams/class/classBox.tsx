/**
 * A class drawn on a canvas: a coloured bar for what kind of type it is, its name, its fields, its methods.
 * The box itself (its border, fill and corners) is the shape's outline and style, drawn like any other shape.
 */
import { boxSize, isMethod, CLS, type ClassBox, type Member } from '../../domain/cls';
import type { Box, Shape } from '../../core/model';
import type { Renderer } from '../freeform/renderers';
import { KIND_COLOR } from './model';

/** The shape's properties, read as the class they describe. */
export const classOf = (shape: Shape): ClassBox => {
  const p = shape.properties ?? {};
  return { name: shape.label ?? shape.id, kind: (p.kind as ClassBox['kind']) ?? 'class', ...(typeof p.stereo === 'string' && p.stereo && { stereo: p.stereo }), fields: (p.fields as Member[]) ?? [], methods: (p.methods as Member[]) ?? [] };
};

function MemberRow({ m, constant, x, y }: { m: Member; constant: boolean; x: number; y: number }) {
  if (constant) return <text className="cl-mem" x={x} y={y}>{m.name}</text>;
  return (
    <text className={'cl-mem' + (m.static ? ' static' : '') + (m.abstract ? ' abstract' : '')} x={x} y={y}>
      {m.vis && <><tspan className="cl-vis">{m.vis}</tspan>{' '}</>}
      {isMethod(m) ? <>{m.name}(<tspan className="cl-params">{m.params}</tspan>)</> : m.name}
      {m.type && <tspan className="cl-type">: {m.type}</tspan>}
    </text>
  );
}

function draw(shape: Shape, box: Box) {
  const c = classOf(shape), s = boxSize(c), { x, y, width: w } = box;
  const stereo = c.stereo ? `«${c.stereo}»` : c.kind === 'class' ? '' : `«${c.kind}»`;
  const nameY = y + 10 + (stereo ? CLS.stereoH : 0) + 15;
  const fieldsY = y + s.headH, methodsY = fieldsY + s.fieldsH;
  const showMethods = !(c.kind === 'enum' || (c.kind === 'record' && !c.methods.length));
  return (
    <g className="cl-in" style={{ '--kc': KIND_COLOR[c.kind] } as React.CSSProperties}>
      {/* the bar follows the box's round top corners (radius 8), one pixel inside its border */}
      <path className="cl-bar" d={`M${x + 1} ${y + 5}a6 6 0 0 1 6 -5h${w - 14}a6 6 0 0 1 6 5z`} />
      {stereo && <text className="cl-stereo" x={x + w / 2} y={y + 19} textAnchor="middle">{stereo}</text>}
      <text className={'cl-name' + (c.kind === 'abstract' ? ' abstract' : '')} x={x + w / 2} y={nameY} textAnchor="middle">{c.name}</text>
      <line className="cl-div" x1={x} x2={x + w} y1={fieldsY} y2={fieldsY} />
      {c.fields.map((f, i) => <MemberRow key={'f' + i} m={f} constant={c.kind === 'enum'} x={x + 10} y={fieldsY + 15 + i * CLS.row} />)}
      {showMethods && <>
        <line className="cl-div" x1={x} x2={x + w} y1={methodsY} y2={methodsY} />
        {c.methods.map((m, i) => <MemberRow key={'m' + i} m={m} constant={false} x={x + 10} y={methodsY + 15 + i * CLS.row} />)}
      </>}
    </g>
  );
}

export const classBox: Renderer = {
  draw,
  size: shape => { const s = boxSize(classOf(shape)); return { width: s.w, height: s.h }; },
  writesLabel: true,
};
