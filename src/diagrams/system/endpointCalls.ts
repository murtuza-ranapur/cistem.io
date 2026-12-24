/** What an expanded service's card shows beside each endpoint: which the selected connection calls, and the rps each receives. */
import { edgeCalls, qty, type Doc } from '../../domain/model';
import type { Results } from '../../domain/engine';

/** For an expanded service: the endpoints the selected connection calls, and (load view) each endpoint's rps. */
export interface EndpointCalls { hot: number[]; rps: number[] | null }

/**
 * For each expanded service: the endpoints the selected connection calls (highlighted), and with the load view
 * on, the rps each endpoint receives from all its callers (a connection's rps split by its per-endpoint calls).
 */
function worked(doc: Doc, results: Results, selectedEdge: string | null, load: boolean): Record<string, EndpointCalls> {
  const out: Record<string, EndpointCalls> = {};
  for (const n of doc.nodes) {
    if (doc.detail?.[n.id] !== 'expanded' || !n.endpoints?.length) continue;
    const sel = selectedEdge ? doc.edges.find(e => e.id === selectedEdge && e.to === n.id) : undefined;
    let rps: number[] | null = null;
    if (load) {
      rps = n.endpoints.map(() => 0);
      for (const e of doc.edges) {
        if (e.to !== n.id || !e.endpoints?.length) continue;
        const total = edgeCalls(e), carried = results.edges[e.id] || 0;
        if (total > 0) for (const x of e.endpoints) if (x.i < rps.length) rps[x.i] += carried * qty(x.calls) / total;
      }
    }
    out[n.id] = { hot: sel?.endpoints?.map(x => x.i) ?? [], rps };
  }
  return out;
}

let last: { doc: Doc; results: Results; selectedEdge: string | null; load: boolean; made: Record<string, EndpointCalls> } | undefined;
/** Worked out once for a diagram, a selection and the load view: every card asks for the same. */
export function endpointCalls(doc: Doc, results: Results, selectedEdge: string | null, load: boolean): Record<string, EndpointCalls> {
  if (!last || last.doc !== doc || last.results !== results || last.selectedEdge !== selectedEdge || last.load !== load) last = { doc, results, selectedEdge, load, made: worked(doc, results, selectedEdge, load) };
  return last.made;
}
