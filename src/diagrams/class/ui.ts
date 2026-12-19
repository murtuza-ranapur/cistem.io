/** The class screen's own interface state: which panel tab is open, and Code-tab text that does not parse yet. */
import { create } from 'zustand';

interface ClsUi {
  panelTab: 'item' | 'code';
  /** Code-tab text that doesn't parse (the drawing keeps the last valid version). */
  draft: string | null;
}

export const useClsUi = create<ClsUi>(() => ({ panelTab: 'item', draft: null }));
export const clsUi = () => useClsUi.getState();
