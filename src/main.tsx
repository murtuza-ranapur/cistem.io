import './style.css';
import './notes/notes.css';
import './ui/projects.css';
// the shell's own pieces, one stylesheet beside each component (the order is the order they win in)
import './ui/tokens.css';
import './ui/Logo.css';
import './ui/App.css';
import './ui/Shell.css';
import './ui/Header.css';
import './ui/Menu.css';
import './ui/BottomBar.css';
import './ui/Sheet.css';
import './ui/Drawer.css';
// the sketch look's fonts, served as files of their own (a bundled stylesheet would carry them inline, for everyone)
document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/fonts/fonts.css' }));
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { Home } from './home/Home';
import { useRoute, enterIfAuto, markReady } from './home/route';
import { signedIn } from './store/cloud';
import { bootWorkspace, bootAccount } from './store/projects';
import { startPolling } from './store/cloud';
import { startPersisting } from './store/persist';
import { listenForClipboard } from './store/clipboard';
import { listenForKeys } from './ui/keyboard';
import { initTooltips } from './lib/tooltip';
import { toast } from './store/ui';

// the address the page was opened with: restoring tabs rewrites the URL before the account is checked
const openedWith = location.href;

/** The editor is always there; the home page covers it until someone goes in. */
function Root() {
  const home = useRoute(s => s.view === 'home');
  return <><App />{home && <Home />}</>;
}
createRoot(document.getElementById('root')!).render(<Root />);
listenForKeys();
listenForClipboard();
initTooltips();
if (new URL(openedWith).searchParams.get('login') === 'failed') toast('GitHub sign-in didn\'t complete. Try again.', 5000);

(async () => {
  const beenHere = await bootWorkspace();   // the project this device had open, from what this browser keeps
  markReady();
  if (beenHere) enterIfAuto();       // diagrams from before the home page existed: no need to show it
  startPersisting();
  await bootAccount(openedWith);     // the account's projects when signed in (and ?d= / ?p= / ?s=)
  if (signedIn()) enterIfAuto();
  startPolling();
})();
