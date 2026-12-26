/**
 * The bare view: one diagram and nothing else, fitted to the window.
 *
 * It is what a view link opens (`/app?v=<token>`, from the connector's get_view_link tool), so that an assistant
 * can open the link in a browser and take a picture of the diagram alone. The app is the same app: the header,
 * tabs, palette and panels are hidden by `:root[data-bare]` in style.css, and nothing can be changed.
 *
 * When the diagram is drawn and fitted, the page says so with `data-view-ready` on <html>: whoever takes the
 * picture waits for that.
 */
import { api } from '../lib/api';
import { fitView } from '../store/commands';
import { showView } from '../store/tabs';
import { useWholeCanvas, whenDrawn } from '../store/viewport';
import type { DiagramKind } from '../domain/document';

const page = () => document.documentElement;

/** The view link's token in an address, if it is one. */
export function viewTokenIn(href: string): string | null {
  return new URL(href).searchParams.get('v');
}

function themeIn(href: string): 'light' | 'dark' | null {
  const asked = new URL(href).searchParams.get('theme');
  return asked === 'light' || asked === 'dark' ? asked : null;
}

function kindOf(kind: string): DiagramKind {
  return kind === 'sequence' || kind === 'class' || kind === 'freeform' ? kind : 'system';
}

/** Opens what a view link shows, bare. False when the link no longer works: the page says so instead. */
export async function openBareView(href: string): Promise<boolean> {
  const token = viewTokenIn(href);
  if (!token) return false;

  page().setAttribute('data-bare', '');
  useWholeCanvas();
  const theme = themeIn(href);
  if (theme) page().setAttribute('data-theme', theme);

  try {
    const diagram = await api.viewed(token);
    await showView(diagram.title, [{ id: diagram.id, title: diagram.title, kind: kindOf(diagram.kind), updatedAt: diagram.updatedAt, file: diagram.document }]);
  } catch {
    sayEnded();
    return true;
  }
  whenDrawn(fitThenSayReady);
  return true;
}

function fitThenSayReady(): void {
  fitView(false);
  // one more frame, so the fitted view is on the page before a picture is taken
  requestAnimationFrame(() => page().setAttribute('data-view-ready', ''));
}

/** A link that has ended shows that, in words a person or an assistant can act on. */
function sayEnded(): void {
  page().setAttribute('data-view-ended', '');
  const message = document.createElement('p');
  message.id = 'viewEnded';
  message.textContent = 'This view link has ended. Ask for a new one.';
  document.body.append(message);
}
