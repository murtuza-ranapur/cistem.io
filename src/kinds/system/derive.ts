/**
 * What a system canvas works out and never stores: the load on every component, where it saturates, and how long
 * a request takes. The sums are the load engine's (src/domain/engine.ts); this file only reads the canvas for it.
 *
 * It asks the kind what each shape is there (a component, a call, an environment, a link), never the shape's own
 * id. So a shape given an adapter in the kind takes part with no change here.
 */
import { isLine, shapeById, type Canvas, type ConnectorShape, type Shape } from '../../core/model';
import { adapterFor, type CanvasKind } from '../../core/kind';
import { propertyValue, type Catalogue } from '../../core/properties';
import { carry, type Carried, type Carrier } from '../../domain/engine';
import { crossingLatency, edgeCalls, type Doc, type EdgeEndpoint } from '../../domain/model';
import { system, systemCatalogue, type SystemBehaviour } from './index';

/** The numbers the load engine reads, when the shape's kind has them. */
const NUMBERS = ['rps', 'maxRps', 'instances', 'rpsPerInstance', 'maxOps', 'hitRatio', 'maxQps', 'replicas', 'readShare', 'maxThroughput', 'msgPerPartition', 'partitions', 'retentionHours', 'latency'] as const;

export function derive(canvas: Canvas, kind: CanvasKind<SystemBehaviour> = system, catalogue: Catalogue = systemCatalogue): Carried {
  const how = (s: Shape): SystemBehaviour | undefined => adapterFor(kind, s.definition)?.behaviour;
  const value = (s: Shape, name: string) => propertyValue(s, catalogue.definitions[s.definition], name);
  const has = (s: Shape, name: string) => !!catalogue.definitions[s.definition]?.properties.some(p => p.name === name);
  const is = (s: Shape, what: string) => { const b = how(s); return !!b && what in b; };

  /** The environment a shape is in: the nearest thing around it that bounds. A plain frame in between doesn't count. */
  const environmentOf = (s: Shape): string | null => {
    for (let p = s.parent && shapeById(canvas, s.parent), guard = 0; p && guard < 32; p = p.parent && shapeById(canvas, p.parent), guard++) if (is(p, 'bounds')) return p.id;
    return null;
  };
  const attached = (l: ConnectorShape) => l.start && l.end ? { from: l.start.shape, to: l.end.shape } : null;

  const nodes: Carrier[] = [];
  for (const s of canvas.shapes) {
    const b = how(s);
    if (isLine(s) || !b || !('carries' in b)) continue;
    const numbers = Object.fromEntries(NUMBERS.filter(n => has(s, n)).map(n => [n, value(s, n)]));
    nodes.push({ id: s.id, behaviour: b.carries, container: environmentOf(s), ...numbers });
  }
  const lines = canvas.shapes.filter(isLine);
  const edges = lines.filter(l => is(l, 'calls')).flatMap(l => {
    const ends = attached(l);
    return ends ? [{ id: l.id, ...ends, calls: edgeCalls({ calls: value(l, 'calls'), endpoints: value(l, 'endpoints') as EdgeEndpoint[] | undefined }) }] : [];
  });
  // what crossing between environments costs is the old model's rule, given just what it reads
  const boundaries = {
    containers: canvas.shapes.filter(s => !isLine(s) && is(s, 'bounds')).map(s => ({ id: s.id, parent: environmentOf(s) })),
    links: lines.filter(l => is(l, 'joins')).flatMap(l => { const ends = attached(l); return ends ? [{ id: l.id, ...ends, latencyMs: value(l, 'latencyMs') }] : []; }),
  } as unknown as Doc;
  return carry({ nodes, edges, crossing: (a, b) => crossingLatency(boundaries, a, b) });
}
