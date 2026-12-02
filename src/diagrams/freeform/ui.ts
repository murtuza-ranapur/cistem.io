/** The free-form editor's own interface state: which shape's label is being typed in place. */
import { create } from 'zustand';

export const useFreeUi = create(() => ({ editing: null as string | null }));
