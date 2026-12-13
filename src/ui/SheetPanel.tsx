/**
 * A sheet: a panel that comes up from the bottom of a narrow screen. Drag it by its top to make it taller, shorter,
 * or to put it away. Built on Base UI's drawer, which does the dragging, the focus and the screen-reader side.
 *
 *   - `rests`: the heights it can rest at, as fractions of the screen (0.45: a little under half). Without them it
 *     is as tall as what is in it.
 *   - `modal`: it dims what is behind it, and a tap there closes it (choosing something to add). Without it the
 *     canvas behind stays in use (the details of what is selected), and the view keeps the selection clear of it.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Drawer } from '@base-ui/react/drawer';
import { revealSelection } from '../store/commands';
import { getSurface, setBottomInset } from '../store/viewport';

export interface SheetProps {
  /** The id of the panel itself, for the rest of the app and the tests. */
  id?: string;
  label: string;
  open: boolean;
  onClose(): void;
  rests?: number[];
  modal?: boolean;
  /** Buttons for its head, before the close button. */
  actions?: ReactNode;
  children: ReactNode;
}

export default function SheetPanel({ id, label, open, onClose, rests, modal = false, actions, children }: SheetProps) {
  const [rest, setRest] = useState<Drawer.Root.SnapPoint | null>(rests?.[0] ?? null);
  useEffect(() => { if (open) setRest(rests?.[0] ?? null); }, [open]);    // eslint-disable-line react-hooks/exhaustive-deps
  // a sheet the canvas is still used behind: once it has settled, tell the view how much of the canvas it covers
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (modal || !open) return;
    const settled = setTimeout(() => {
      const canvas = getSurface()?.getBoundingClientRect(), top = panel.current?.getBoundingClientRect().top;
      if (canvas && top !== undefined) { setBottomInset(canvas.bottom - top); revealSelection(); }
    }, 320);
    return () => { clearTimeout(settled); setBottomInset(0); };
  }, [modal, open, rest]);
  return (
    <Drawer.Root open={open} onOpenChange={now => { if (!now) onClose(); }} modal={modal} disablePointerDismissal={!modal}
      snapPoints={rests} snapPoint={rest} onSnapPointChange={setRest} snapToSequentialPoints>
      <Drawer.Portal>
        {modal && <Drawer.Backdrop className="sheet-back" />}
        <Drawer.Viewport className={'sheet-view' + (modal ? ' modal' : '')}>
          <Drawer.Popup id={id} ref={panel} className={'sheet' + (rests ? ' rests' : '')} aria-label={label}>
            <div className="sheet-head">
              <span className="sheet-grab" aria-hidden="true" />
              <Drawer.Title className="sheet-title">{label}</Drawer.Title>
              {actions}{actions && <span className="sheet-rule" aria-hidden="true" />}
              <Drawer.Close className="icon sheet-close" aria-label="Close">×</Drawer.Close>
            </div>
            <Drawer.Content className="sheet-body">{children}</Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
