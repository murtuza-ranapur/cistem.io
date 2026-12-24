/**
 * The shell on a wide screen: the bar, the tabs and the details panel float over the canvas (Shell.css).
 * This tells the viewport how much of the canvas they cover, so fitting and "the middle" keep clear of them.
 * (A narrow screen does the same for its own floating pieces, in BottomBar.tsx.)
 */
import { useEffect } from 'react';
import { setChrome, setRightInset } from '../store/viewport';

/** Kept clear beside the panel, and under the tabs: there, enough bare canvas to start a selection box above the diagram. */
const GAP = 12, UNDER_TABS = 40;
const floats = (el: Element) => getComputedStyle(el).position === 'absolute';

export function useShellInsets(narrow: boolean) {
  useEffect(() => {
    if (narrow) return;
    const stage = document.getElementById('stage'), tabs = document.getElementById('tabs'), panel = document.getElementById('inspector');
    if (!stage || !tabs) return;
    const set = () => {
      const s = stage.getBoundingClientRect();
      const p = panel && floats(panel) ? panel.getBoundingClientRect() : null;
      setChrome(floats(tabs) ? Math.max(0, tabs.getBoundingClientRect().bottom - s.top + UNDER_TABS) : 0, 0);
      setRightInset(p && p.width > 1 ? s.right - p.left + GAP : 0);
    };
    set();
    const watch = new ResizeObserver(set);
    for (const el of [stage, tabs, panel]) if (el) watch.observe(el);
    return () => { watch.disconnect(); setChrome(0, 0); setRightInset(0); };
  }, [narrow]);
}
