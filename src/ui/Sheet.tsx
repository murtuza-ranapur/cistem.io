/**
 * A sheet: a panel that comes up from the bottom of a narrow screen (see SheetPanel.tsx for what it does).
 *
 * This is the door to it. The sheet and the library under it are only fetched on a narrow screen, so a wide
 * screen, which never shows one, doesn't download them.
 */
import { lazy, Suspense } from 'react';
import { isNarrow } from './narrow';
import type { SheetProps } from './SheetPanel';

const load = () => import('./SheetPanel');
const Panel = lazy(load);
// on a phone the first sheet should come up at once: fetch it as the app starts
if (isNarrow()) void load();

export const Sheet = (props: SheetProps) => <Suspense fallback={null}><Panel {...props} /></Suspense>;
