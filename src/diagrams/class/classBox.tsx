/**
 * A class drawn on a canvas: a coloured bar for what kind of type it is, its name, its fields, its methods.
 * The box itself (its border, fill and corners) is the shape's outline and style, drawn like any other shape.
 */
import { boxSize, isMethod, typeRefs, CLS, type ClassBox, type Member } from '../../domain/cls';
import type { Box, Shape } from '../../core/model';
import type { Renderer } from '../freeform/renderers';
import { useEditor } from '../../store/editor';
import { KIND_COLOR } from './model';

/** The shape's properties, read as the class they describe. */
export const classOf = (shape: Shape): ClassBox => {
  const p = shape.properties ?? {};
  return { name: shape.label ?? shape.id, kind: (p.kind as ClassBox['kind']) ?? 'class', ...(typeof p.stereo === 'string' && p.stereo && { stereo: p.stereo }), fields: (p.fields as Member[]) ?? [], methods: (p.methods as Member[]) ?? [] };
};

/** The names of the classes on the open canvas, as one string: it changes only when a class is added, removed or renamed. */
const useClassNames = () => useEditor(s => (s.open.doc as { shapes?: Shape[] }).shapes?.filter(x => x.definition === 'class-box').map(x => x.label).join('\n') ?? '');

function MemberRow({ m, constant, x, y, owner }: { m: Member; constant: boolean; x: number; y: number; owner: string }) {
  const names = useClassNames();
  if (constant) return <text className="cl-mem" x={x} y={y}>{m.name}</text>;
  // a type that is another class on this canvas stands out: it is something you can go and look at
  const known = names.split('\n'), ref = typeRefs(m.type).some(r => r.name !== owner && known.includes(r.name));
  return (
    <text className={'cl-mem' + (m.static ? ' static' : '') + (m.abstract ? ' abstract' : '')} x={x} y={y}>
      {m.vis && <><tspan className="cl-vis">{m.vis}</tspan>{' '}</>}
      {isMethod(m) ? <>{m.name}(<tspan className="cl-params">{m.params}</tspan>)</> : m.name}
      {m.type && <tspan className={'cl-type' + (ref ? ' ref' : '')}>: {m.type}</tspan>}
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
      {/* marked: the canvas screen's text box opens on the name, where it is drawn */}
      <text className={'cl-name' + (c.kind === 'abstract' ? ' abstract' : '')} data-text="label" data-text-required x={x + w / 2} y={nameY} textAnchor="middle">{c.name}</text>
      <line className="cl-div" x1={x} x2={x + w} y1={fieldsY} y2={fieldsY} />
      {c.fields.map((f, i) => <MemberRow key={'f' + i} m={f} constant={c.kind === 'enum'} x={x + 10} y={fieldsY + 15 + i * CLS.row} owner={c.name} />)}
      {showMethods && <>
        <line className="cl-div" x1={x} x2={x + w} y1={methodsY} y2={methodsY} />
        {c.methods.map((m, i) => <MemberRow key={'m' + i} m={m} constant={false} x={x + 10} y={methodsY + 15 + i * CLS.row} owner={c.name} />)}
      </>}
    </g>
  );
}

export const classBox: Renderer = {
  draw,
  size: shape => { const s = boxSize(classOf(shape)); return { width: s.w, height: s.h }; },
  writesLabel: true,
};
