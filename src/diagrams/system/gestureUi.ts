/** What a gesture on the system drawing shows while it lasts, and the component being renamed in place. */
import { create } from 'zustand';
import type { Point } from '../../store/viewport';

export interface Overlay {
  /** dragged node ids, and where they started (frames fit those positions until the drop) */
  dragging?: { ids: Set<string>; pinned: Record<string, Point> };
  targetFrame?: string | null;
  connect?: { d: string; target: string | null };
  marquee?: { x: number; y: number; w: number; h: number };
  /** a press held still: it is about to become a selection box */
  hold?: Point;
}

interface SysUi { overlay: Overlay; renaming: string | null }
export const useSysUi = create<SysUi>(() => ({ overlay: {}, renaming: null }));
export const setOverlay = (overlay: Overlay) => useSysUi.setState({ overlay });
export const setRenaming = (renaming: string | null) => useSysUi.setState({ renaming });
