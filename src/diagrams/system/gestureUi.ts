/** The component being renamed in place on the system drawing. */
import { create } from 'zustand';

interface SysUi { renaming: string | null }
export const useSysUi = create<SysUi>(() => ({ renaming: null }));
export const setRenaming = (renaming: string | null) => useSysUi.setState({ renaming });
