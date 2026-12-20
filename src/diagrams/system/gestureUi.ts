/** What a gesture on the system drawing shows while it lasts, and the component being renamed in place. */
import { create } from 'zustand';

export interface Overlay {
  connect?: { d: string; target: string | null };
}

interface SysUi { overlay: Overlay; renaming: string | null }
export const useSysUi = create<SysUi>(() => ({ overlay: {}, renaming: null }));
export const setOverlay = (overlay: Overlay) => useSysUi.setState({ overlay });
export const setRenaming = (renaming: string | null) => useSysUi.setState({ renaming });
